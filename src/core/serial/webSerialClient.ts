// Web Serial client for CircuitPython IdeaBoard (ESP32 / ESP32-S2 / ESP32-S3 / RP2040)

import {
  matchNormalReplPrompt,
  matchPressAnyKeyPrompt,
  matchRawReplPrompt,
  stripAnsiSequences,
} from '../sensors/sumobotSensorsProtocol';

export interface SerialPortLike {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  setSignals?(signals: {
    dataTerminalReady?: boolean;
    requestToSend?: boolean;
    break?: boolean;
  }): Promise<void>;
  getInfo?(): { usbVendorId?: number; usbProductId?: number };
}

// Classic USB-UART bridges (CP210x 0x10C4, CH340/CH9102/CH343 0x1A86, FTDI 0x0403, Prolific 0x067B)
// use an ESP32 auto-reset transistor circuit where DTR=true + RTS=false holds EN LOW (in reset);
// keeping both false releases EN and IO0 cleanly without interfering with UART RX/TX.
// Native USB-CDC boards (ESP32-S2/S3, Adafruit, RP2040, pid.codes, or unknown VID) require
// DTR=true so CircuitPython enables supervisor.runtime.serial_connected, with RTS=true so
// USB-JTAG reset is not triggered.
const UART_BRIDGE_VENDORS = new Set([0x10c4, 0x1a86, 0x0403, 0x067b]);

export function getSafeSerialSignals(info?: {
  usbVendorId?: number;
  usbProductId?: number;
}): { dataTerminalReady: boolean; requestToSend: boolean } {
  if (info?.usbVendorId && UART_BRIDGE_VENDORS.has(info.usbVendorId)) {
    return { dataTerminalReady: false, requestToSend: false };
  }
  return { dataTerminalReady: true, requestToSend: true };
}

export interface BoardFileEntry {
  path: string;
  size: number;
}

export interface BoardFileReadResult {
  content: string;
  isBinary: boolean;
}

export interface BoardWriteResult {
  saved: boolean;
  readOnly: boolean;
  error?: string;
}

interface NavigatorWithSerial extends Navigator {
  serial?: {
    requestPort(options?: {
      filters?: Array<{ usbVendorId?: number }>;
    }): Promise<SerialPortLike>;
  };
}

interface RawCaptureState {
  buffer: string;
  timerId: ReturnType<typeof setTimeout>;
  resolve: (stdout: string) => void;
  reject: (err: Error) => void;
}

export class WebSerialCircuitPythonClient {
  private port: SerialPortLike | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private reading = false;
  private lineBuffer = '';
  private rxWaitBuffer = '';
  private rxByteCount = 0;
  private inNormalRepl = false;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private decoder = new TextDecoder();
  private encoder = new TextEncoder();

  private opQueue: Promise<void> = Promise.resolve();
  private suppressStream = false;
  private runningRawExecution = false;
  private expectRawOk = false;
  private rawCapture: RawCaptureState | null = null;

  public onLine: ((line: string) => void) | null = null;
  public onStatusChange: ((connected: boolean, label: string) => void) | null = null;
  public onReplStateChange: ((inRepl: boolean) => void) | null = null;

  public static isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'serial' in navigator;
  }

  public isConnected(): boolean {
    return this.port !== null && this.reading;
  }

  public isInNormalRepl(): boolean {
    return this.inNormalRepl;
  }

  private setInNormalRepl(next: boolean): void {
    if (this.inNormalRepl !== next) {
      this.inNormalRepl = next;
      this.onReplStateChange?.(next);
    }
  }

  public async connect(showAllPorts = true): Promise<boolean> {
    const nav = navigator as NavigatorWithSerial;
    if (!nav.serial) {
      throw new Error(
        'Web Serial API is not supported in this browser. Use Chrome or Edge over HTTPS/localhost.',
      );
    }

    const filters = showAllPorts
      ? []
      : [
          { usbVendorId: 0x303a }, // Espressif ESP32-S2/S3/C3
          { usbVendorId: 0x10c4 }, // CP210x
          { usbVendorId: 0x1a86 }, // CH340 / CH9102
          { usbVendorId: 0x239a }, // Adafruit / CircuitPython
          { usbVendorId: 0x0403 }, // FTDI
        ];

    const port = await nav.serial.requestPort(
      filters.length > 0 ? { filters } : undefined,
    );
    await port.open({ baudRate: 115200 });

    this.port = port;
    this.reading = true;
    this.lineBuffer = '';
    this.rxWaitBuffer = '';
    this.rxByteCount = 0;
    this.suppressStream = false;
    this.runningRawExecution = false;
    this.expectRawOk = false;
    this.setInNormalRepl(false);

    if (port.writable) {
      this.writer = port.writable.getWriter();
    }

    this.onStatusChange?.(true, 'IdeaBoard USB');
    void this.readLoop();
    await delay(120);
    await this.writeRaw('\r\n').catch(() => {});
    return true;
  }

  public async disconnect(): Promise<void> {
    this.reading = false;
    this.suppressStream = false;
    this.runningRawExecution = false;
    this.expectRawOk = false;
    this.setInNormalRepl(false);
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.rawCapture) {
      clearTimeout(this.rawCapture.timerId);
      this.rawCapture.reject(new Error('Device disconnected'));
      this.rawCapture = null;
    }
    try {
      await this.reader?.cancel();
    } catch {
      // ignore
    }
    try {
      this.reader?.releaseLock();
    } catch {
      // ignore
    }
    try {
      this.writer?.releaseLock();
    } catch {
      // ignore
    }
    try {
      await this.port?.close();
    } catch {
      // ignore
    }
    this.reader = null;
    this.writer = null;
    this.port = null;
    this.onStatusChange?.(false, 'Disconnected');
  }

  public async writeRaw(text: string): Promise<void> {
    if (!this.writer) {
      throw new Error('Device not connected');
    }
    await this.writer.write(this.encoder.encode(text));
  }

  public async writeChunked(
    text: string,
    chunkSize = 256,
    delayMs = 8,
  ): Promise<void> {
    if (!this.writer) {
      throw new Error('Device not connected');
    }
    const bytes = this.encoder.encode(text.replace(/\r\n/g, '\n'));
    for (let i = 0; i < bytes.length; i += chunkSize) {
      await this.writer.write(bytes.slice(i, i + chunkSize));
      if (i + chunkSize < bytes.length) {
        await delay(delayMs);
      }
    }
  }

  private async waitForRx(
    predicate: (buf: string) => boolean,
    timeoutMs: number,
  ): Promise<boolean> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (!this.reading || !this.port) return false;
      if (predicate(this.rxWaitBuffer)) return true;
      await delay(25);
    }
    return predicate(this.rxWaitBuffer);
  }

  private async enterNormalReplLocked(): Promise<boolean> {
    if (!this.port || !this.writer) return false;
    this.runningRawExecution = false;
    this.expectRawOk = false;
    this.suppressStream = false;

    for (let attempt = 0; attempt < 2; attempt++) {
      if (!this.reading || !this.port || !this.writer) return false;
      this.rxWaitBuffer = '';
      await this.writeRaw('\r\x03\x03\x02');

      const sawInitial = await this.waitForRx(
        (buf) => matchNormalReplPrompt(buf) || matchPressAnyKeyPrompt(buf),
        550,
      );

      if (matchNormalReplPrompt(this.rxWaitBuffer)) {
        this.setInNormalRepl(true);
        return true;
      }

      if (sawInitial && matchPressAnyKeyPrompt(this.rxWaitBuffer)) {
        this.rxWaitBuffer = '';
        await this.writeRaw('\r');
        if (await this.waitForRx(matchNormalReplPrompt, 700)) {
          this.setInNormalRepl(true);
          return true;
        }
      } else {
        await this.writeRaw('\r');
        const sawAfterCr = await this.waitForRx(
          (buf) => matchNormalReplPrompt(buf) || matchPressAnyKeyPrompt(buf),
          550,
        );
        if (matchNormalReplPrompt(this.rxWaitBuffer)) {
          this.setInNormalRepl(true);
          return true;
        }
        if (sawAfterCr && matchPressAnyKeyPrompt(this.rxWaitBuffer)) {
          this.rxWaitBuffer = '';
          await this.writeRaw('\r');
          if (await this.waitForRx(matchNormalReplPrompt, 650)) {
            this.setInNormalRepl(true);
            return true;
          }
        }
      }
      await delay(80);
    }

    return matchNormalReplPrompt(this.rxWaitBuffer);
  }

  private async enterRawReplLocked(): Promise<boolean> {
    if (!this.port || !this.writer) return false;
    this.setInNormalRepl(false);

    for (let intento = 0; intento < 3; intento++) {
      if (!this.reading || !this.port || !this.writer) return false;
      this.rxWaitBuffer = '';
      await this.writeRaw('\r\x03\x03');
      await delay(250);
      if (!this.reading || !this.port) return false;
      await this.writeRaw('\r');

      const t0 = Date.now();
      while (Date.now() - t0 < 1200) {
        if (!this.reading || !this.port) return false;
        if (
          matchNormalReplPrompt(this.rxWaitBuffer) ||
          matchRawReplPrompt(this.rxWaitBuffer) ||
          matchPressAnyKeyPrompt(this.rxWaitBuffer)
        ) {
          break;
        }
        await delay(30);
      }

      if (matchPressAnyKeyPrompt(this.rxWaitBuffer)) {
        this.rxWaitBuffer = '';
        await this.writeRaw('\r');
        await delay(200);
      }

      this.rxWaitBuffer = '';
      await this.writeRaw('\x01');

      const t1 = Date.now();
      while (Date.now() - t1 < 1500) {
        if (!this.reading || !this.port) return false;
        if (matchRawReplPrompt(this.rxWaitBuffer)) {
          return true;
        }
        await delay(30);
      }
    }
    return false;
  }

  public async enterNormalRepl(): Promise<boolean> {
    return this.enqueueOp(async () => {
      if (!this.port || !this.writer) {
        throw new Error('Device not connected');
      }
      return this.enterNormalReplLocked();
    });
  }

  public async sendInterrupt(): Promise<void> {
    return this.enqueueOp(async () => {
      if (!this.port || !this.writer) {
        throw new Error('Device not connected');
      }
      await this.enterNormalReplLocked();
    });
  }

  public async sendReplCommand(cmd: string): Promise<void> {
    return this.enqueueOp(async () => {
      if (!this.port || !this.writer) {
        throw new Error('Device not connected');
      }
      if (!this.inNormalRepl) {
        const entered = await this.enterNormalReplLocked();
        if (!entered) {
          throw new Error(
            this.rxByteCount === 0
              ? 'La placa no respondió al REPL por USB (0 bytes recibidos). Verifica CircuitPython o reconecta el USB.'
              : 'La placa no entró al prompt >>> del REPL. Pulsa Ctrl+D (Reiniciar) o reconecta el USB.',
          );
        }
      }
      this.suppressStream = false;
      this.runningRawExecution = false;
      this.expectRawOk = false;
      await this.writeRaw(`${cmd}\r`);
    });
  }

  public async softReboot(): Promise<void> {
    return this.enqueueOp(async () => {
      if (!this.port || !this.writer) {
        throw new Error('Device not connected');
      }
      this.runningRawExecution = false;
      this.expectRawOk = false;
      this.suppressStream = true;
      this.setInNormalRepl(false);
      await this.writeRaw('\x03\x02'); // Ensure normal REPL before Ctrl+D
      await delay(60);
      this.lineBuffer = '';
      this.rxWaitBuffer = '';
      this.suppressStream = false;
      this.setInNormalRepl(false);
      await this.writeRaw('\x04'); // Ctrl+D soft reboot
    });
  }

  private enqueueOp<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.opQueue.then(fn, fn);
    this.opQueue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  public execRawRepl(pythonCode: string, timeoutMs = 4500): Promise<string> {
    return this.enqueueOp(async () => {
      if (!this.port || !this.writer) {
        throw new Error('Device not connected');
      }

      this.suppressStream = true;
      this.runningRawExecution = false;
      this.expectRawOk = false;
      this.lineBuffer = '';
      this.setInNormalRepl(false);

      try {
        const entered = await this.enterRawReplLocked();
        if (!entered) {
          await this.writeRaw('\x02').catch(() => undefined);
          throw new Error(
            this.rxByteCount === 0
              ? 'La placa no respondió al REPL por USB (0 bytes recibidos). Revisa que tenga CircuitPython y reconecta el cable.'
              : 'No se pudo entrar al Raw REPL de la placa. Prueba Reiniciar (Ctrl+D) o reconectar el USB.',
          );
        }

        const stdout = await new Promise<string>((resolve, reject) => {
          const timerId = setTimeout(() => {
            if (this.rawCapture) {
              this.rawCapture = null;
              void this.writeRaw('\x03\x02').catch(() => undefined);
              reject(new Error('Raw REPL timeout waiting for board response'));
            }
          }, timeoutMs);

          this.rawCapture = {
            buffer: '',
            timerId,
            resolve,
            reject,
          };

          void this.writeChunked(`${pythonCode}\x04`).catch((err) => {
            clearTimeout(timerId);
            this.rawCapture = null;
            reject(err instanceof Error ? err : new Error(String(err)));
          });
        });

        return stdout;
      } finally {
        this.suppressStream = false;
      }
    });
  }

  public async listBoardFiles(): Promise<BoardFileEntry[]> {
    const py = [
      'import os, json',
      'def _walk(p, depth=0):',
      '    out = []',
      '    if depth > 2:',
      '        return out',
      '    try:',
      '        names = os.listdir(p)',
      '    except OSError:',
      '        return out',
      '    for n in names:',
      '        if n.startswith(".") or n == "System Volume Information":',
      '            continue',
      '        fp = ("" if p == "/" else p) + "/" + n',
      '        try:',
      '            st = os.stat(fp)',
      '            if (st[0] & 0x4000) != 0:',
      '                out.extend(_walk(fp, depth + 1))',
      '            else:',
      '                out.append([fp.lstrip("/"), st[6]])',
      '        except OSError:',
      '            pass',
      '    return out',
      'print(json.dumps(_walk("/")))',
    ].join('\n');

    const raw = await this.execRawRepl(py, 5000);
    const trimmed = raw.trim();
    const jsonLine = trimmed.split(/\r?\n/).reverse().find((l) => l.trim().startsWith('['));
    if (!jsonLine) return [];
    try {
      const parsed = JSON.parse(jsonLine) as Array<[string, number]>;
      return parsed
        .filter((item) => Array.isArray(item) && typeof item[0] === 'string')
        .map(([path, size]) => ({ path, size: Number(size ?? 0) }));
    } catch {
      return [];
    }
  }

  public async readBoardFile(path: string): Promise<BoardFileReadResult> {
    const normalized = '/' + path.replace(/^\/+/, '');
    const py = [
      'import json',
      `with open(${JSON.stringify(normalized)}, "rb") as _f:`,
      '    _raw = _f.read()',
      'try:',
      '    print(json.dumps(_raw.decode("utf-8")))',
      'except Exception:',
      '    print("__BINARY__")',
    ].join('\n');

    const raw = await this.execRawRepl(py, 6000);
    const trimmed = raw.trim();
    if (trimmed === '__BINARY__') {
      return { content: `# Archivo binario (${path})`, isBinary: true };
    }
    try {
      const content = JSON.parse(trimmed);
      if (typeof content === 'string') {
        return { content, isBinary: false };
      }
    } catch {
      // fallback to raw text if not valid JSON
    }
    return { content: raw, isBinary: false };
  }

  public async writeBoardFile(
    path: string,
    content: string,
  ): Promise<BoardWriteResult> {
    const normalized = '/' + path.replace(/^\/+/, '');
    const py = [
      'import json',
      'try:',
      `    with open(${JSON.stringify(normalized)}, "w") as _f:`,
      `        _f.write(${JSON.stringify(content)})`,
      '    print(json.dumps({"saved": True, "readOnly": False}))',
      'except OSError as _e:',
      '    _ro = ("30" in str(_e)) or ("Read-only" in str(_e))',
      '    print(json.dumps({"saved": False, "readOnly": _ro, "error": str(_e)}))',
    ].join('\n');

    const raw = await this.execRawRepl(py, 5000);
    const trimmed = raw.trim();
    const jsonLine = trimmed.split(/\r?\n/).reverse().find((l) => l.trim().startsWith('{'));
    if (jsonLine) {
      try {
        return JSON.parse(jsonLine) as BoardWriteResult;
      } catch {
        // ignore parse failure
      }
    }
    return { saved: false, readOnly: false, error: trimmed || 'Write failed' };
  }

  public async runCodeInRepl(code: string): Promise<void> {
    return this.enqueueOp(async () => {
      if (!this.port || !this.writer) {
        throw new Error('Device not connected');
      }
      this.suppressStream = true;
      this.setInNormalRepl(false);
      const entered = await this.enterRawReplLocked();
      if (!entered) {
        this.suppressStream = false;
        await this.writeRaw('\x02').catch(() => undefined);
        throw new Error(
          this.rxByteCount === 0
            ? 'La placa no respondió al REPL por USB (0 bytes recibidos).'
            : 'No se pudo entrar al Raw REPL para ejecutar el código.',
        );
      }
      this.lineBuffer = '';
      this.suppressStream = false;
      this.runningRawExecution = true;
      this.expectRawOk = true;
      await this.writeChunked(`${code}\x04`);
    });
  }

  public async uploadAndRunCodePy(code: string, filename = 'code.py'): Promise<void> {
    const res = await this.writeBoardFile(filename, code);
    if (res.saved) {
      await this.softReboot();
      return;
    }
    // CIRCUITPY is mounted read-only over USB MSC: run live in Raw REPL so prints stream immediately
    await this.runCodeInRepl(code);
  }

  private cleanSerialLine(raw: string): string {
    return stripAnsiSequences(raw).replace(/\x04>?/g, '');
  }

  private emitTextChunk(chunk: string): void {
    let text = chunk;

    if (this.runningRawExecution && this.expectRawOk) {
      this.lineBuffer += text;
      const okIdx = this.lineBuffer.indexOf('OK');
      if (okIdx !== -1) {
        this.lineBuffer = this.lineBuffer.slice(okIdx + 2);
        this.expectRawOk = false;
      } else if (this.lineBuffer.length < 256) {
        // Wait for Raw REPL "raw REPL; CTRL-B to exit\r\n>OK" prefix
        return;
      } else {
        this.expectRawOk = false;
      }
      text = '';
    }

    if (text) {
      this.lineBuffer += text;
    }

    if (this.runningRawExecution && this.lineBuffer.includes('\x04>')) {
      this.runningRawExecution = false;
    }

    const lines = this.lineBuffer.split(/\r?\n/);
    this.lineBuffer = lines.pop() ?? '';
    for (const line of lines) {
      const cleaned = this.cleanSerialLine(line);
      if (cleaned.length > 0) {
        this.onLine?.(cleaned);
      }
    }

    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.lineBuffer.length > 0) {
      this.flushTimer = setTimeout(() => {
        if (this.lineBuffer.length > 0 && !this.suppressStream) {
          const cleaned = this.cleanSerialLine(this.lineBuffer);
          this.lineBuffer = '';
          if (cleaned.length > 0 && cleaned !== 'OK') {
            this.onLine?.(cleaned);
          }
        }
      }, 120);
    }
  }

  private async readLoop(): Promise<void> {
    if (!this.port?.readable) return;
    this.reader = this.port.readable.getReader();
    try {
      while (this.reading) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (!value) continue;

        this.rxByteCount += value.byteLength;
        const chunk = this.decoder.decode(value, { stream: true });
        this.rxWaitBuffer += chunk;
        if (this.rxWaitBuffer.length > 4096) {
          this.rxWaitBuffer = this.rxWaitBuffer.slice(-2048);
        }

        if (this.rawCapture) {
          this.rawCapture.buffer += chunk;
          const okMatch = this.rawCapture.buffer.match(
            /OK([\s\S]*?)\x04([\s\S]*?)\x04>/,
          );
          if (okMatch) {
            const cap = this.rawCapture;
            this.rawCapture = null;
            clearTimeout(cap.timerId);
            const stdout = okMatch[1];
            const stderr = okMatch[2].trim();
            if (stderr) {
              cap.reject(new Error(stderr));
            } else {
              cap.resolve(stdout);
            }
            continue;
          }
          const compileErrMatch = this.rawCapture.buffer.match(
            /^[\s\r\n>]*\x04([\s\S]*?)\x04>/,
          );
          if (compileErrMatch) {
            const cap = this.rawCapture;
            this.rawCapture = null;
            clearTimeout(cap.timerId);
            cap.reject(new Error(compileErrMatch[1].trim() || 'Raw REPL error'));
          }
          continue;
        }

        if (!this.suppressStream && !this.runningRawExecution) {
          if (matchNormalReplPrompt(this.rxWaitBuffer)) {
            this.setInNormalRepl(true);
          } else if (matchPressAnyKeyPrompt(this.rxWaitBuffer)) {
            this.setInNormalRepl(false);
          }
        }

        if (this.suppressStream) {
          continue;
        }

        this.emitTextChunk(chunk);
      }
    } catch {
      // disconnected
    } finally {
      if (this.reading) {
        await this.disconnect();
      }
    }
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

