import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WebSerialCircuitPythonClient,
  getSafeSerialSignals,
  type SerialPortLike,
} from './webSerialClient';

function createMockCircuitPythonPort(options?: {
  usbVendorId?: number;
  startState?: 'running' | 'press_any_key' | 'normal_repl';
  readOnly?: boolean;
}) {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let controllerRef: ReadableStreamDefaultController<Uint8Array> | null = null;
  let state: 'running' | 'press_any_key' | 'normal_repl' | 'raw_repl' =
    options?.startState ?? 'running';
  let rawBuffer = '';
  let lineBuffer = '';
  const writeChunks: string[] = [];

  const pushResponse = (resp: string) => {
    controllerRef?.enqueue(encoder.encode(resp));
  };

  const handleRawCommand = (script: string) => {
    if (script.includes('_walk("/")')) {
      pushResponse(
        'OK[["code.py", 120], ["boot_out.txt", 84], ["lib/ideaboard.py", 1500]]\r\n\x04\x04>',
      );
    } else if (script.includes('open("/code.py"')) {
      if (script.includes('"readOnly"') && options?.readOnly) {
        pushResponse(
          'OK{"saved": false, "readOnly": true, "error": "[Errno 30] Read-only filesystem"}\r\n\x04\x04>',
        );
      } else {
        pushResponse('OK"print(\\"Hola desde IdeaBoard\\")"\r\n\x04\x04>');
      }
    } else if (script.includes('print("Vivo")')) {
      pushResponse('OKVivo\r\ndist=18.5\r\n\x04\x04>');
    } else if (script.includes('print("Ejecucion en vivo")')) {
      pushResponse('OKEjecucion en vivo\r\n');
    } else {
      pushResponse('OKdone\r\n\x04\x04>');
    }
  };

  const readable = new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller;
    },
  });

  const writable = new WritableStream<Uint8Array>({
    write(chunk) {
      const text = decoder.decode(chunk);
      writeChunks.push(text);
      for (const ch of text) {
        if (state === 'raw_repl') {
          if (ch === '\x02') {
            state = 'normal_repl';
            rawBuffer = '';
            pushResponse('\r\nAdafruit CircuitPython 9.2.1\r\n>>> ');
          } else if (ch === '\x01') {
            rawBuffer = '';
            pushResponse('raw REPL; CTRL-B to exit\r\n>');
          } else if (ch === '\x03') {
            rawBuffer = '';
          } else if (ch === '\x04') {
            const script = rawBuffer;
            rawBuffer = '';
            handleRawCommand(script);
          } else {
            rawBuffer += ch;
          }
          continue;
        }

        if (state === 'running') {
          if (ch === '\x03') {
            state = 'press_any_key';
            pushResponse(
              '\r\nTraceback (most recent call last):\r\n  File "code.py", line 1\r\nKeyboardInterrupt:\r\nCode done running.\r\n\r\nPress any key to enter the REPL. Use CTRL-D to reload.\r\n',
            );
          }
          continue;
        }

        if (state === 'press_any_key') {
          state = 'normal_repl';
          pushResponse('\x1b]0;🐍 | REPL | CircuitPython 9.2.1\x07\r\n>>> ');
          continue;
        }

        // normal_repl
        if (ch === '\x01') {
          state = 'raw_repl';
          rawBuffer = '';
          lineBuffer = '';
          pushResponse('raw REPL; CTRL-B to exit\r\n>');
        } else if (ch === '\x04') {
          state = 'running';
          lineBuffer = '';
          pushResponse('soft reboot\r\nAuto-reload is on.\r\n');
        } else if (ch === '\x03') {
          lineBuffer = '';
          pushResponse('\r\nKeyboardInterrupt\r\n>>> ');
        } else if (ch === '\r' || ch === '\n') {
          const cmd = lineBuffer.trim();
          lineBuffer = '';
          if (cmd === 'print(2+2)') {
            pushResponse(`${cmd}\r\n4\r\n>>> `);
          } else if (cmd) {
            pushResponse(`${cmd}\r\n>>> `);
          } else {
            pushResponse('\r\n>>> ');
          }
        } else {
          lineBuffer += ch;
        }
      }
    },
  });

  let openedBaud = 0;
  let lastSignals: { dataTerminalReady?: boolean; requestToSend?: boolean } | null = null;

  const port: SerialPortLike = {
    readable,
    writable,
    getInfo: options?.usbVendorId !== undefined ? () => ({ usbVendorId: options.usbVendorId }) : undefined,
    async open(openOpts) {
      openedBaud = openOpts.baudRate;
    },
    async close() {
      try {
        controllerRef?.close();
      } catch {
        // ignore
      }
    },
    async setSignals(signals) {
      lastSignals = signals;
    },
  };

  return {
    port,
    getState: () => state,
    getOpenedBaud: () => openedBaud,
    getLastSignals: () => lastSignals,
    getWriteChunks: () => writeChunks,
  };
}

test('getSafeSerialSignals safely configures UART bridges vs native USB-CDC and unknown VIDs', () => {
  assert.deepEqual(getSafeSerialSignals({ usbVendorId: 0x10c4 }), {
    dataTerminalReady: false,
    requestToSend: false,
  });
  assert.deepEqual(getSafeSerialSignals({ usbVendorId: 0x1a86 }), {
    dataTerminalReady: false,
    requestToSend: false,
  });
  assert.deepEqual(getSafeSerialSignals({ usbVendorId: 0x303a }), {
    dataTerminalReady: true,
    requestToSend: true,
  });
  assert.deepEqual(getSafeSerialSignals({ usbVendorId: 0x239a }), {
    dataTerminalReady: true,
    requestToSend: true,
  });
  assert.deepEqual(getSafeSerialSignals({ usbVendorId: 0x2e8a }), {
    dataTerminalReady: true,
    requestToSend: true,
  });
  assert.deepEqual(getSafeSerialSignals({}), {
    dataTerminalReady: true,
    requestToSend: true,
  });
  assert.deepEqual(getSafeSerialSignals(undefined), {
    dataTerminalReady: true,
    requestToSend: true,
  });
});

test('WebSerialCircuitPythonClient enters Raw REPL through Press-any-key, lists files, reads file, and streams live prints', async () => {
  const mock = createMockCircuitPythonPort({
    usbVendorId: 0x10c4,
    startState: 'running',
  });

  const originalNavigator = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      serial: {
        requestPort: async () => mock.port,
      },
    },
  });

  try {
    const client = new WebSerialCircuitPythonClient();
    const consoleLines: string[] = [];
    client.onLine = (l) => consoleLines.push(l);

    await client.connect(true);
    assert.equal(mock.getOpenedBaud(), 115200);

    const listed = await client.listBoardFiles();
    assert.deepEqual(listed, [
      { path: 'code.py', size: 120 },
      { path: 'boot_out.txt', size: 84 },
      { path: 'lib/ideaboard.py', size: 1500 },
    ]);
    assert.equal(consoleLines.length, 0);

    const fileRes = await client.readBoardFile('code.py');
    assert.equal(fileRes.isBinary, false);
    assert.equal(fileRes.content, 'print("Hola desde IdeaBoard")');

    await client.runCodeInRepl('print("Vivo")\nprint("dist=18.5")');
    await new Promise((r) => setTimeout(r, 80));

    assert.ok(consoleLines.includes('Vivo'));
    assert.ok(consoleLines.includes('dist=18.5'));
    assert.ok(!consoleLines.some((l) => l.startsWith('OK')));

    await client.disconnect();
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator,
    });
  }
});

test('WebSerialCircuitPythonClient falls back to live Raw REPL run when CIRCUITPY is read-only and supports interactive sendReplCommand', async () => {
  const mock = createMockCircuitPythonPort({
    startState: 'running',
    readOnly: true,
  });

  const originalNavigator = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      serial: {
        requestPort: async () => mock.port,
      },
    },
  });

  try {
    const client = new WebSerialCircuitPythonClient();
    const lines: string[] = [];
    client.onLine = (l) => lines.push(l);

    await client.connect(true);

    await client.uploadAndRunCodePy('print("Ejecucion en vivo")', 'code.py');
    await new Promise((r) => setTimeout(r, 80));
    assert.ok(lines.includes('Ejecucion en vivo'));

    // Now board is in raw_repl state; sending an interactive REPL command must exit to >>> and evaluate
    await client.sendReplCommand('print(2+2)');
    await new Promise((r) => setTimeout(r, 150));

    assert.equal(mock.getState(), 'normal_repl');
    assert.ok(lines.includes('4'));

    // Chunks longer than 256 bytes are split cleanly
    const longScript = `x = "${'a'.repeat(600)}"`;
    const beforeLen = mock.getWriteChunks().length;
    await client.writeChunked(longScript, 256, 1);
    const addedChunks = mock.getWriteChunks().slice(beforeLen);
    assert.equal(addedChunks.length, 3);

    await client.disconnect();
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator,
    });
  }
});

