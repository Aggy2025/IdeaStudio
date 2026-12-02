import type { LangCode } from './sumobotBlocks';

export interface PythonToBlocksResult {
  workspaceState: Record<string, unknown>;
  convertedCount: number;
  warnings: string[];
}

interface PyLine {
  indent: number;
  text: string;
  lineNo: number;
}

type BlockNode = Record<string, unknown>;

let idCounter = 1;
function nextId(prefix = 'blk'): string {
  return `${prefix}_${idCounter++}`;
}

const STANDARD_HELPER_DEFS = new Set([
  'arreglo_a_entero',
  'leer_sensores',
  'line_status',
  'on_white',
  'forward',
  'backward',
  'left',
  'right',
  'spin_left',
  'spin_right',
  'stop',
  '_show_char',
  '_scroll_text',
  '_to_number',
  '_color_distance',
  '_color_name',
  '_calibrar_drift',
  '_straight_move',
  '_girar_grados',
]);

export function convertPythonToBlocklyState(
  source: string,
  lang: LangCode = 'es',
): PythonToBlocksResult {
  idCounter = 1;
  const warnings: string[] = [];
  const variables = new Map<string, string>(); // name -> id

  const ensureVar = (name: string): { id: string; name: string } => {
    let id = variables.get(name);
    if (!id) {
      id = `var_${name}`;
      variables.set(name, id);
    }
    return { id, name };
  };

  const lines = preprocessLines(source);
  let idx = 0;

  const parseStmtBlock = (minIndent: number): BlockNode[] => {
    const nodes: BlockNode[] = [];

    while (idx < lines.length) {
      const cur = lines[idx];
      if (cur.indent < minIndent) break;

      const text = cur.text;

      // Skip standard imports & boilerplate setup & generated constants
      if (
        text.startsWith('import ') ||
        text.startsWith('from ') ||
        text === 'pass' ||
        /^_FONT5X5\s*=/.test(text) ||
        /^RAD_A_GRADOS\s*=/.test(text) ||
        isStandardHardwareSetup(text)
      ) {
        idx++;
        continue;
      }

      // Pattern draw: _pat = [[...], ...] followed by for _r in range(5):
      const patMatch = text.match(/^_pat\s*=\s*(\[.+\])$/);
      if (patMatch) {
        try {
          const parsedPat = JSON.parse(patMatch[1]);
          if (Array.isArray(parsedPat) && parsedPat.length === 5) {
            nodes.push({
              type: 'explorer_matrix_draw',
              id: nextId('exp_draw'),
              fields: { PATTERN: JSON.stringify(parsedPat) },
            });
            idx++;
            // Skip trailing generated `for _r in range(5):` loop if present
            if (idx < lines.length && /^for\s+_r\s+in\s+range\(5\)\s*:$/.test(lines[idx].text)) {
              const loopIndent = lines[idx].indent;
              idx++;
              while (idx < lines.length && lines[idx].indent > loopIndent) {
                idx++;
              }
            }
            continue;
          }
        } catch {
          // fall through
        }
      }

      // Function definitions
      if (text.startsWith('def ') && text.endsWith(':')) {
        const m = text.match(/^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:$/);
        idx++;
        const nextIndent = idx < lines.length ? lines[idx].indent : cur.indent + 4;
        const bodyNodes = nextIndent > cur.indent ? parseStmtBlock(nextIndent) : [];
        if (m && !STANDARD_HELPER_DEFS.has(m[1])) {
          const procBlock: BlockNode = {
            type: 'procedures_defnoreturn',
            id: nextId('proc'),
            fields: { NAME: m[1] },
          };
          const chained = chainBlocks(bodyNodes);
          if (chained) {
            procBlock.inputs = { STACK: { block: chained } };
          }
          nodes.push(procBlock);
        }
        continue;
      }

      // while True: -> ib_forever
      if (/^while\s+True\s*:$/.test(text)) {
        idx++;
        const nextIndent = idx < lines.length ? lines[idx].indent : cur.indent + 4;
        const bodyNodes = nextIndent > cur.indent ? parseStmtBlock(nextIndent) : [];
        const blk: BlockNode = {
          type: 'ib_forever',
          id: nextId('forever'),
        };
        const chained = chainBlocks(bodyNodes);
        if (chained) {
          blk.inputs = { DO: { block: chained } };
        }
        nodes.push(blk);
        continue;
      }

      // while <cond>: -> controls_whileUntil
      if (text.startsWith('while ') && text.endsWith(':')) {
        const condStr = text.slice(6, -1).trim();
        idx++;
        const nextIndent = idx < lines.length ? lines[idx].indent : cur.indent + 4;
        const bodyNodes = nextIndent > cur.indent ? parseStmtBlock(nextIndent) : [];
        const inputs: Record<string, unknown> = {
          BOOL: { block: parseExprNode(condStr, ensureVar) },
        };
        const chained = chainBlocks(bodyNodes);
        if (chained) {
          inputs.DO = { block: chained };
        }
        nodes.push({
          type: 'controls_whileUntil',
          id: nextId('while'),
          fields: { MODE: 'WHILE' },
          inputs,
        });
        continue;
      }

      // for i in range(N): -> controls_repeat_ext
      if (text.startsWith('for ') && text.endsWith(':')) {
        const rangeMatch = text.match(
          /^for\s+[A-Za-z_]\w*\s+in\s+range\(([^)]+)\)\s*:$/,
        );
        idx++;
        const nextIndent = idx < lines.length ? lines[idx].indent : cur.indent + 4;
        const bodyNodes = nextIndent > cur.indent ? parseStmtBlock(nextIndent) : [];
        const timesExpr = rangeMatch
          ? rangeMatch[1].split(',').pop()!.trim()
          : '10';
        const inputs: Record<string, unknown> = {
          TIMES: { block: parseExprNode(timesExpr, ensureVar) },
        };
        const chained = chainBlocks(bodyNodes);
        if (chained) {
          inputs.DO = { block: chained };
        }
        nodes.push({
          type: 'controls_repeat_ext',
          id: nextId('repeat'),
          inputs,
        });
        continue;
      }

      // if / elif / else -> controls_if
      if (text.startsWith('if ') && text.endsWith(':')) {
        const baseIndent = cur.indent;
        const cond0 = text.slice(3, -1).trim();
        idx++;
        const ni0 = idx < lines.length ? lines[idx].indent : baseIndent + 4;
        const do0 = ni0 > baseIndent ? parseStmtBlock(ni0) : [];

        const elseIfBranches: Array<{ cond: string; body: BlockNode[] }> = [];
        let elseBody: BlockNode[] | null = null;

        while (idx < lines.length && lines[idx].indent === baseIndent) {
          const nextText = lines[idx].text;
          if (nextText.startsWith('elif ') && nextText.endsWith(':')) {
            const c = nextText.slice(5, -1).trim();
            idx++;
            const ni = idx < lines.length ? lines[idx].indent : baseIndent + 4;
            const body = ni > baseIndent ? parseStmtBlock(ni) : [];
            elseIfBranches.push({ cond: c, body });
          } else if (nextText === 'else:') {
            idx++;
            const ni = idx < lines.length ? lines[idx].indent : baseIndent + 4;
            elseBody = ni > baseIndent ? parseStmtBlock(ni) : [];
            break;
          } else {
            break;
          }
        }

        const inputs: Record<string, unknown> = {
          IF0: { block: parseExprNode(cond0, ensureVar) },
        };
        const c0 = chainBlocks(do0);
        if (c0) inputs.DO0 = { block: c0 };

        elseIfBranches.forEach((br, bIdx) => {
          const n = bIdx + 1;
          inputs[`IF${n}`] = { block: parseExprNode(br.cond, ensureVar) };
          const cb = chainBlocks(br.body);
          if (cb) inputs[`DO${n}`] = { block: cb };
        });

        if (elseBody) {
          const ce = chainBlocks(elseBody);
          if (ce) inputs.ELSE = { block: ce };
        }

        const ifBlock: BlockNode = {
          type: 'controls_if',
          id: nextId('if'),
          inputs,
        };
        if (elseIfBranches.length > 0 || elseBody !== null) {
          ifBlock.extraState = {
            ...(elseIfBranches.length > 0
              ? { elseIfCount: elseIfBranches.length }
              : {}),
            ...(elseBody !== null ? { hasElse: true } : {}),
          };
        }
        nodes.push(ifBlock);
        continue;
      }

      // Smart pair recognition: consecutive ib.motor_1.throttle & ib.motor_2.throttle
      const m1Match = text.match(/^ib\.motor_1\.throttle\s*=\s*(.+)$/);
      const nextLine = lines[idx + 1];
      const m2Match =
        nextLine && nextLine.indent === cur.indent
          ? nextLine.text.match(/^ib\.motor_2\.throttle\s*=\s*(.+)$/)
          : null;

      if (m1Match && m2Match) {
        const s1 = m1Match[1].trim();
        const s2 = m2Match[1].trim();
        const pairBlock = tryBuildSumoMoveFromPair(s1, s2, ensureVar);
        if (pairBlock) {
          nodes.push(pairBlock);
          idx += 2;
          continue;
        }
      }

      // Single statement conversion
      const converted = parseSingleStatement(text, ensureVar);
      if (converted.length > 0) {
        nodes.push(...converted);
      } else {
        warnings.push(
          lang === 'es'
            ? `Línea ${cur.lineNo}: "${text}" no tiene bloque equivalente directo.`
            : `Line ${cur.lineNo}: "${text}" has no direct block equivalent.`,
        );
      }
      idx++;
    }

    return nodes;
  };

  const hasIdeaSense =
    /from\s+ideasense\s+import\s+IdeaSense|IdeaSense\s*\(\)/.test(source);
  const hasSumoV2 =
    /from\s+sumobot\w*\s+import\s+SumoBotV2|SumoBotV2\s*\(/.test(source);

  const topNodes = parseStmtBlock(0);

  // Separate top-level procedure defs & main stacks so Blockly positions them cleanly
  const topBlocks: BlockNode[] = [];
  const mainStatements: BlockNode[] = [];

  if (hasIdeaSense) {
    mainStatements.push({ type: 'explorer_setup', id: nextId('exp_setup') });
  }
  if (hasSumoV2) {
    mainStatements.push({ type: 'sumov2_setup', id: nextId('sv2_setup') });
  }

  for (const node of topNodes) {
    if (node.type === 'procedures_defnoreturn') {
      topBlocks.push(node);
    } else {
      mainStatements.push(node);
    }
  }

  let yOffset = 32;
  const isTerminalBlock = (t: string) => t === 'ib_forever' || t === 'controls_forever';
  const mainSegments: BlockNode[][] = [];
  let currentSeg: BlockNode[] = [];
  for (const stmt of mainStatements) {
    currentSeg.push(stmt);
    if (isTerminalBlock(String(stmt.type))) {
      mainSegments.push(currentSeg);
      currentSeg = [];
    }
  }
  if (currentSeg.length > 0) mainSegments.push(currentSeg);

  const rootChains: BlockNode[] = [];
  mainSegments.forEach((seg, segIdx) => {
    const chain = chainBlocks(seg);
    if (chain) {
      chain.x = 32;
      chain.y = yOffset + segIdx * 240;
      rootChains.push(chain);
    }
  });
  topBlocks.unshift(...rootChains);
  const rootChain = rootChains[0] ?? null;
  if (rootChain) {
    yOffset += rootChains.length * 220;
  }

  topBlocks.forEach((blk, bIdx) => {
    if (bIdx < rootChains.length) return;
    blk.x = 380;
    blk.y = 32 + (bIdx - rootChains.length) * 180;
  });

  const convertedCount = countAllBlocks(topBlocks);

  const workspaceState: Record<string, unknown> = {
    blocks: {
      languageVersion: 0,
      blocks: topBlocks,
    },
    ...(variables.size > 0
      ? {
          variables: Array.from(variables.entries()).map(([name, id]) => ({
            name,
            id,
          })),
        }
      : {}),
  };

  return {
    workspaceState,
    convertedCount,
    warnings,
  };
}

function preprocessLines(source: string): PyLine[] {
  const raw = source.split(/\r?\n/);
  const joined: Array<{ text: string; lineNo: number }> = [];
  let depth = 0;
  let buf = '';
  let bufLineNo = 1;

  raw.forEach((line, idx) => {
    const stripped = stripComment(line).replace(/\s+$/, '');
    if (!stripped.trim() && depth === 0) return;
    if (depth > 0) {
      buf += ' ' + stripped.trim();
    } else {
      buf = stripped;
      bufLineNo = idx + 1;
    }
    for (let i = 0; i < stripped.length; i++) {
      const ch = stripped[i];
      if (ch === '{' || ch === '[' || ch === '(') depth++;
      else if (ch === '}' || ch === ']' || ch === ')') depth = Math.max(0, depth - 1);
    }
    if (depth === 0 && buf.trim()) {
      joined.push({ text: buf, lineNo: bufLineNo });
      buf = '';
    }
  });
  if (buf.trim()) joined.push({ text: buf, lineNo: bufLineNo });

  const result: PyLine[] = [];
  joined.forEach(({ text, lineNo }) => {
    const stripped = text.replace(/\s+$/, '');
    if (!stripped.trim()) return;
    const indent =
      stripped.match(/^(\s*)/)?.[1].replace(/\t/g, '    ').length ?? 0;
    const normalized = stripped
      .trim()
      .replace(/\btime\.sleep\b/g, 'sleep')
      .replace(/\brandom\.randint\b/g, 'randint');
    result.push({ indent, text: normalized, lineNo });
  });
  return result;
}

function stripComment(line: string): string {
  let inQuote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === inQuote && line[i - 1] !== '\\') inQuote = null;
    } else {
      if (ch === '"' || ch === "'") inQuote = ch;
      else if (ch === '#') return line.slice(0, i);
    }
  }
  return line;
}

function isStandardHardwareSetup(text: string): boolean {
  return (
    /^ib\s*=\s*IdeaBoard\(\)$/.test(text) ||
    /^[A-Za-z_]\w*\s*=\s*IdeaSense\(\)$/.test(text) ||
    /^[A-Za-z_]\w*\s*=\s*SumoBotV2\(.*\)$/.test(text) ||
    /^sonar\s*=\s*HCSR04\(/.test(text) ||
    /^sen[1-4]\s*=\s*ib\.AnalogIn\(/.test(text) ||
    /^infrarrojos\s*=\s*\[/.test(text) ||
    /^boot_btn\s*=\s*ib\.DigitalIn\(/.test(text)
  );
}

function chainBlocks(nodes: BlockNode[]): BlockNode | null {
  if (nodes.length === 0) return null;
  for (let i = 0; i < nodes.length - 1; i++) {
    nodes[i].next = { block: nodes[i + 1] };
  }
  return nodes[0];
}

function countAllBlocks(blocks: BlockNode[]): number {
  let count = 0;
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    const rec = node as Record<string, unknown>;
    if (typeof rec.type === 'string') count++;
    if (rec.next && typeof rec.next === 'object') {
      walk((rec.next as Record<string, unknown>).block);
    }
    if (rec.inputs && typeof rec.inputs === 'object') {
      Object.values(rec.inputs as Record<string, unknown>).forEach((inp) => {
        if (inp && typeof inp === 'object') {
          const inpObj = inp as Record<string, unknown>;
          if (inpObj.block) walk(inpObj.block);
          else if (inpObj.shadow) walk(inpObj.shadow);
        }
      });
    }
  };
  blocks.forEach(walk);
  return count;
}

function unwrapNegated(expr: string): string | null {
  const t = expr.trim();
  if (t.startsWith('-(') && t.endsWith(')')) {
    return t.slice(2, -1).trim();
  }
  if (t.startsWith('-') && !t.includes(' ')) {
    return t.slice(1).trim();
  }
  return null;
}

function tryBuildSumoMoveFromPair(
  s1: string,
  s2: string,
  ensureVar: (name: string) => { id: string; name: string },
): BlockNode | null {
  if (s1 === '0' && s2 === '0') {
    return { type: 'sumo_stop', id: nextId('stop') };
  }
  if (s1 === s2) {
    const neg = unwrapNegated(s1);
    if (neg) {
      return {
        type: 'sumo_move',
        id: nextId('move'),
        fields: { DIR: 'backward' },
        inputs: { SPEED: { block: parseExprNode(neg, ensureVar) } },
      };
    }
    return {
      type: 'sumo_move',
      id: nextId('move'),
      fields: { DIR: 'forward' },
      inputs: { SPEED: { block: parseExprNode(s1, ensureVar) } },
    };
  }
  const neg1 = unwrapNegated(s1);
  if (neg1 && neg1 === s2) {
    return {
      type: 'sumo_move',
      id: nextId('move'),
      fields: { DIR: 'left' },
      inputs: { SPEED: { block: parseExprNode(s2, ensureVar) } },
    };
  }
  const neg2 = unwrapNegated(s2);
  if (neg2 && neg2 === s1) {
    return {
      type: 'sumo_move',
      id: nextId('move'),
      fields: { DIR: 'right' },
      inputs: { SPEED: { block: parseExprNode(s1, ensureVar) } },
    };
  }
  return null;
}

function parseSingleStatement(
  text: string,
  ensureVar: (name: string) => { id: string; name: string },
): BlockNode[] {
  // sleep(t)
  const sleepMatch = text.match(/^sleep\((.+)\)$/);
  if (sleepMatch) {
    return [
      {
        type: 'ib_sleep',
        id: nextId('sleep'),
        inputs: {
          SECONDS: { block: parseExprNode(sleepMatch[1], ensureVar) },
        },
      },
    ];
  }

  // CENFOTEC helper calls: forward(t, speed), backward(t, speed), spin_left(t, speed), left(t, speed), right(t, speed), stop()
  const helperMove = text.match(
    /^(forward|backward|left|right|spin_left|spin_right)\(([^,]+),\s*([^)]+)\)$/,
  );
  if (helperMove) {
    const fn = helperMove[1];
    const dir =
      fn === 'spin_left' ? 'left' : fn === 'spin_right' ? 'right' : fn;
    return [
      {
        type: 'sumo_move',
        id: nextId('move'),
        fields: { DIR: dir },
        inputs: {
          SPEED: { block: parseExprNode(helperMove[3].trim(), ensureVar) },
        },
      },
      {
        type: 'ib_sleep',
        id: nextId('sleep'),
        inputs: {
          SECONDS: { block: parseExprNode(helperMove[2].trim(), ensureVar) },
        },
      },
    ];
  }
  if (/^stop\(\)$/.test(text)) {
    return [{ type: 'sumo_stop', id: nextId('stop') }];
  }

  // ib.motor_1.throttle = x / ib.motor_2.throttle = x
  const motorMatch = text.match(/^ib\.motor_(1|2)\.throttle\s*=\s*(.+)$/);
  if (motorMatch) {
    return [
      {
        type: 'ib_motor_set',
        id: nextId('motor'),
        fields: { MOTOR: motorMatch[1] },
        inputs: {
          SPEED: { block: parseExprNode(motorMatch[2], ensureVar) },
        },
      },
    ];
  }

  // ib.pixel = (r, g, b)
  const pixelMatch = text.match(/^ib\.pixel\s*=\s*\((.+)\)$/);
  if (pixelMatch) {
    const parts = splitTopLevelArgs(pixelMatch[1]);
    if (parts.length === 3) {
      return [
        {
          type: 'ib_pixel_rgb',
          id: nextId('pixel'),
          inputs: {
            R: { block: parseExprNode(parts[0], ensureVar) },
            G: { block: parseExprNode(parts[1], ensureVar) },
            B: { block: parseExprNode(parts[2], ensureVar) },
          },
        },
      ];
    }
  }

  // ib.arcoiris = hue
  const rainbowMatch = text.match(/^ib\.arcoiris\s*=\s*(.+)$/);
  if (rainbowMatch) {
    return [
      {
        type: 'ib_pixel_rainbow',
        id: nextId('rainbow'),
        inputs: {
          HUE: { block: parseExprNode(rainbowMatch[1], ensureVar) },
        },
      },
    ];
  }

  // ib.servo_1.angle = deg
  const servoMatch = text.match(/^ib\.servo_1\.angle\s*=\s*(.+)$/);
  if (servoMatch) {
    return [
      {
        type: 'ib_servo_angle',
        id: nextId('servo'),
        inputs: {
          ANGLE: { block: parseExprNode(servoMatch[1], ensureVar) },
        },
      },
    ];
  }

  // IdeaSense Explorer statements
  const showCharMatch = text.match(/^_show_char\(\s*[^,]+,\s*(.+)\)$/);
  if (showCharMatch) {
    return [
      {
        type: 'explorer_show_char',
        id: nextId('exp_char'),
        inputs: { CHAR: { block: parseExprNode(showCharMatch[1], ensureVar) } },
      },
    ];
  }

  const scrollTextMatch = text.match(/^_scroll_text\(\s*[^,]+,\s*(.+)\)$/);
  if (scrollTextMatch) {
    const args = splitTopLevelArgs(scrollTextMatch[1]);
    if (args.length >= 2) {
      return [
        {
          type: 'explorer_scroll_text',
          id: nextId('exp_scroll'),
          inputs: {
            TEXT: { block: parseExprNode(args[0], ensureVar) },
            SPEED: { block: parseExprNode(args[1], ensureVar) },
          },
        },
      ];
    }
  }

  const matrixFillMatch = text.match(/^[A-Za-z_]\w*\.matrix\.fill\((.+)\)$/);
  if (matrixFillMatch) {
    const val = Number(matrixFillMatch[1].trim()) ? '1' : '0';
    return [
      {
        type: 'explorer_matrix_fill',
        id: nextId('exp_fill'),
        fields: { VALUE: val },
      },
    ];
  }

  const matrixBrightMatch = text.match(/^[A-Za-z_]\w*\.(?:matrix\.brightness\((.+)\)|matrix_brightness\s*=\s*(.+))$/);
  if (matrixBrightMatch) {
    const brightExpr = matrixBrightMatch[1] ?? matrixBrightMatch[2];
    return [
      {
        type: 'explorer_matrix_brightness',
        id: nextId('exp_bright'),
        inputs: { BRIGHTNESS: { block: parseExprNode(brightExpr, ensureVar) } },
      },
    ];
  }

  const matrixSetMatch = text.match(/^[A-Za-z_]\w*\.matrix\[([^\]]+)\]\s*=\s*(.+)$/);
  if (matrixSetMatch) {
    const coords = splitTopLevelArgs(matrixSetMatch[1]);
    if (coords.length === 2) {
      const stateVal = matrixSetMatch[2].trim() === '0' ? '0' : '1';
      return [
        {
          type: 'explorer_matrix_set',
          id: nextId('exp_set'),
          fields: { STATE: stateVal },
          inputs: {
            X: { block: parseExprNode(coords[0], ensureVar) },
            Y: { block: parseExprNode(coords[1], ensureVar) },
          },
        },
      ];
    }
  }

  // SumoBot v2 statements: sumo.led = (r, g, b)
  const sumoV2LedMatch = text.match(/^(?:sumo|sumov2)\.led\s*=\s*\((.+)\)$/);
  if (sumoV2LedMatch) {
    const parts = splitTopLevelArgs(sumoV2LedMatch[1]);
    if (parts.length === 3) {
      return [
        {
          type: 'sumov2_led',
          id: nextId('sv2_led'),
          inputs: {
            R: { block: parseExprNode(parts[0], ensureVar) },
            G: { block: parseExprNode(parts[1], ensureVar) },
            B: { block: parseExprNode(parts[2], ensureVar) },
          },
        },
      ];
    }
  }

  // ib.brightness = x
  const brightMatch = text.match(/^ib\.brightness\s*=\s*(.+)$/);
  if (brightMatch) {
    return [
      {
        type: 'ib_brightness',
        id: nextId('bright'),
        inputs: {
          BRIGHTNESS: { block: parseExprNode(brightMatch[1], ensureVar) },
        },
      },
    ];
  }

  // print(f"[DASH] label={expr}") or print(f"[DASH] {'label'}={expr}")
  const dashMatch = text.match(
    /^print\(\s*f(["'])\[DASH\]\s*([^=]+)=\{([^}]+)\}\1\s*\)$/,
  );
  if (dashMatch) {
    let rawLabel = dashMatch[2].trim();
    const braced = rawLabel.match(/^\{(["'])(.+)\1\}$/);
    if (braced) rawLabel = braced[2];
    return [
      {
        type: 'dashboard_send_metric',
        id: nextId('dash'),
        inputs: {
          LABEL: {
            block: { type: 'text', id: nextId('txt'), fields: { TEXT: rawLabel } },
          },
          VALUE: { block: parseExprNode(dashMatch[3].trim(), ensureVar) },
        },
      },
    ];
  }

  // Generic print(expr)
  const printMatch = text.match(/^print\((.+)\)$/);
  if (printMatch) {
    return [
      {
        type: 'text_print',
        id: nextId('print'),
        inputs: {
          TEXT: { block: parseExprNode(printMatch[1], ensureVar) },
        },
      },
    ];
  }

  // Simple variable assignment: name = expr
  const assignMatch = text.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
  if (assignMatch) {
    const v = ensureVar(assignMatch[1]);
    return [
      {
        type: 'variables_set',
        id: nextId('set'),
        fields: { VAR: { id: v.id, name: v.name } },
        inputs: {
          VALUE: { block: parseExprNode(assignMatch[2], ensureVar) },
        },
      },
    ];
  }

  return [];
}

function parseExprNode(
  raw: string,
  ensureVar: (name: string) => { id: string; name: string },
): BlockNode {
  const expr = stripOuterParens(raw.trim());

  // Boolean literals
  if (expr === 'True' || expr === 'False') {
    return {
      type: 'logic_boolean',
      id: nextId('bool'),
      fields: { BOOL: expr === 'True' ? 'TRUE' : 'FALSE' },
    };
  }

  // Numeric literals
  if (/^-?\d+(?:\.\d+)?$/.test(expr)) {
    return {
      type: 'math_number',
      id: nextId('num'),
      fields: { NUM: Number(expr) },
    };
  }

  // String literals
  const strMatch = expr.match(/^(["'])(.*)\1$/);
  if (strMatch) {
    return {
      type: 'text',
      id: nextId('txt'),
      fields: { TEXT: strMatch[2] },
    };
  }

  // f-strings -> text block preserving expression text cleanly
  if (/^f(["']).*\1$/.test(expr)) {
    return {
      type: 'text',
      id: nextId('txt'),
      fields: { TEXT: expr.slice(2, -1) },
    };
  }

  // IdeaSense Explorer expressions
  if (/^[A-Za-z_]\w*\.temp$/.test(expr)) {
    return { type: 'explorer_temp', id: nextId('exp_temp') };
  }
  if (/^[A-Za-z_]\w*\.humid$/.test(expr)) {
    return { type: 'explorer_humid', id: nextId('exp_hum') };
  }
  if (/^[A-Za-z_]\w*\.light$/.test(expr)) {
    return { type: 'explorer_light', id: nextId('exp_light') };
  }
  const expAccelMatch = expr.match(/^[A-Za-z_]\w*\.accel\[([0-2])\]$/);
  if (expAccelMatch) {
    return {
      type: 'explorer_accel',
      id: nextId('exp_acc'),
      fields: { AXIS: expAccelMatch[1] },
    };
  }
  const expGyroMatch = expr.match(/^[A-Za-z_]\w*\.gyro\[([0-2])\]$/);
  if (expGyroMatch) {
    return {
      type: 'explorer_gyro',
      id: nextId('exp_gyr'),
      fields: { AXIS: expGyroMatch[1] },
    };
  }
  const expBtnMatch = expr.match(/^[A-Za-z_]\w*\.(pressed|released|held)\[([0-2])\]$/);
  if (expBtnMatch) {
    return {
      type: 'explorer_button_state',
      id: nextId('exp_btn'),
      fields: { BTN: expBtnMatch[2], STATE: expBtnMatch[1] },
    };
  }

  // SumoBot v2 expressions
  const sv2IrMatch = expr.match(/^(?:sumo|sumov2)\.infrared\[([0-3])\]$/);
  if (sv2IrMatch) {
    return {
      type: 'sumov2_ir_read',
      id: nextId('sv2_ir'),
      fields: { SENSOR: sv2IrMatch[1] },
    };
  }
  if (/^(?:sumo|sumov2)\.detector$/.test(expr)) {
    return { type: 'sumov2_detector', id: nextId('sv2_det') };
  }
  if (/^list\((?:sumo|sumov2)\.color\(\)\)$/.test(expr)) {
    return { type: 'sumov2_measure_color', id: nextId('sv2_col') };
  }
  if (/^(?:sumo|sumov2)\.infrared$/.test(expr)) {
    return { type: 'sumov2_measure_infrared', id: nextId('sv2_irs') };
  }
  const sv2AccelMatch = expr.match(/^(?:sumo|sumov2)\.accel\[([0-2])\]$/);
  if (sv2AccelMatch) {
    return {
      type: 'sumov2_accel_read',
      id: nextId('sv2_acc'),
      fields: { AXIS: sv2AccelMatch[1] },
    };
  }
  const sv2GyroMatch = expr.match(/^(?:sumo|sumov2)\.gyro\[([0-2])\]$/);
  if (sv2GyroMatch) {
    return {
      type: 'sumov2_gyro_read',
      id: nextId('sv2_gyr'),
      fields: { AXIS: sv2GyroMatch[1] },
    };
  }

  // Hardware sensor expressions
  if (expr === 'sonar.dist_cm()') {
    return { type: 'sumo_ultrasonic_cm', id: nextId('sonar') };
  }

  if (expr === 'not boot_btn.value') {
    return { type: 'ib_boot_pressed', id: nextId('boot') };
  }

  const irValMatch = expr.match(/^(sen[1-4])\.value$/);
  if (irValMatch) {
    return {
      type: 'sumo_ir_value',
      id: nextId('irv'),
      fields: { SENSOR: irValMatch[1] },
    };
  }

  const onWhiteMatch = expr.match(
    /^on_white\(\s*infrarrojos\s*,\s*(.+)\)$/,
  );
  if (onWhiteMatch) {
    return {
      type: 'sumo_ir_on_white',
      id: nextId('irw'),
      inputs: {
        THRESHOLD: { block: parseExprNode(onWhiteMatch[1], ensureVar) },
      },
    };
  }

  const lineStatusMatch = expr.match(
    /^line_status\(\s*infrarrojos\s*,\s*(.+)\)$/,
  );
  if (lineStatusMatch) {
    return {
      type: 'sumo_ir_bitmask',
      id: nextId('irm'),
      inputs: {
        THRESHOLD: { block: parseExprNode(lineStatusMatch[1], ensureVar) },
      },
    };
  }

  const randMatch = expr.match(/^randint\(([^,]+),\s*([^)]+)\)$/);
  if (randMatch) {
    return {
      type: 'math_random_int',
      id: nextId('rnd'),
      inputs: {
        FROM: { block: parseExprNode(randMatch[1], ensureVar) },
        TO: { block: parseExprNode(randMatch[2], ensureVar) },
      },
    };
  }

  // Logical OR / AND
  const orSplit = splitTopLevelOp(expr, [' or ']);
  if (orSplit) {
    return {
      type: 'logic_operation',
      id: nextId('or'),
      fields: { OP: 'OR' },
      inputs: {
        A: { block: parseExprNode(orSplit.left, ensureVar) },
        B: { block: parseExprNode(orSplit.right, ensureVar) },
      },
    };
  }

  const andSplit = splitTopLevelOp(expr, [' and ']);
  if (andSplit) {
    return {
      type: 'logic_operation',
      id: nextId('and'),
      fields: { OP: 'AND' },
      inputs: {
        A: { block: parseExprNode(andSplit.left, ensureVar) },
        B: { block: parseExprNode(andSplit.right, ensureVar) },
      },
    };
  }

  // Logical NOT
  if (expr.startsWith('not ')) {
    return {
      type: 'logic_negate',
      id: nextId('not'),
      inputs: {
        BOOL: { block: parseExprNode(expr.slice(4), ensureVar) },
      },
    };
  }

  // Comparisons
  const cmpMap: Record<string, string> = {
    '==': 'EQ',
    '!=': 'NEQ',
    '<=': 'LTE',
    '>=': 'GTE',
    '<': 'LT',
    '>': 'GT',
  };
  const cmpSplit = splitTopLevelOp(expr, ['==', '!=', '<=', '>=', '<', '>']);
  if (cmpSplit) {
    return {
      type: 'logic_compare',
      id: nextId('cmp'),
      fields: { OP: cmpMap[cmpSplit.op] },
      inputs: {
        A: { block: parseExprNode(cmpSplit.left, ensureVar) },
        B: { block: parseExprNode(cmpSplit.right, ensureVar) },
      },
    };
  }

  const absMatch = expr.match(/^abs\((.+)\)$/);
  if (absMatch) {
    return {
      type: 'math_single',
      id: nextId('abs'),
      fields: { OP: 'ABS' },
      inputs: { NUM: { block: parseExprNode(absMatch[1], ensureVar) } },
    };
  }
  const roundMatch = expr.match(/^round\(([^,]+)\)$/);
  if (roundMatch) {
    return {
      type: 'math_round',
      id: nextId('rnd'),
      fields: { OP: 'ROUND' },
      inputs: { NUM: { block: parseExprNode(roundMatch[1], ensureVar) } },
    };
  }
  const intMatch = expr.match(/^int\((.+)\)$/);
  if (intMatch) {
    return {
      type: 'math_round',
      id: nextId('int'),
      fields: { OP: 'ROUNDDOWN' },
      inputs: { NUM: { block: parseExprNode(intMatch[1], ensureVar) } },
    };
  }

  // Unary minus: -speed or -(expr)
  if (expr.startsWith('-') && expr.length > 1 && !/^-\d+(?:\.\d+)?$/.test(expr)) {
    return {
      type: 'math_single',
      id: nextId('neg'),
      fields: { OP: 'NEG' },
      inputs: { NUM: { block: parseExprNode(expr.slice(1), ensureVar) } },
    };
  }

  // Arithmetic + - * /
  const addSplit = splitTopLevelOp(expr, ['+', '-']);
  if (addSplit && addSplit.left.length > 0) {
    return {
      type: 'math_arithmetic',
      id: nextId('math'),
      fields: { OP: addSplit.op === '+' ? 'ADD' : 'MINUS' },
      inputs: {
        A: { block: parseExprNode(addSplit.left, ensureVar) },
        B: { block: parseExprNode(addSplit.right, ensureVar) },
      },
    };
  }

  const mulSplit = splitTopLevelOp(expr, ['*', '/']);
  if (mulSplit) {
    return {
      type: 'math_arithmetic',
      id: nextId('math'),
      fields: { OP: mulSplit.op === '*' ? 'MULTIPLY' : 'DIVIDE' },
      inputs: {
        A: { block: parseExprNode(mulSplit.left, ensureVar) },
        B: { block: parseExprNode(mulSplit.right, ensureVar) },
      },
    };
  }

  // Variable identifier
  if (/^[A-Za-z_]\w*$/.test(expr)) {
    const v = ensureVar(expr);
    return {
      type: 'variables_get',
      id: nextId('var'),
      fields: { VAR: { id: v.id, name: v.name } },
    };
  }

  // Fallback untyped Python expression block (safe for Number, Boolean, String, and untyped inputs)
  return {
    type: 'py_expr',
    id: nextId('pyexpr'),
    fields: { CODE: expr },
  };
}

function stripOuterParens(s: string): string {
  let cur = s;
  while (cur.startsWith('(') && cur.endsWith(')')) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < cur.length; i++) {
      if (cur[i] === '(') depth++;
      else if (cur[i] === ')') depth--;
      if (depth === 0 && i < cur.length - 1) {
        wrapsAll = false;
        break;
      }
    }
    if (!wrapsAll) break;
    cur = cur.slice(1, -1).trim();
  }
  return cur;
}

function splitTopLevelOp(
  expr: string,
  ops: string[],
): { left: string; op: string; right: string } | null {
  let depth = 0;
  let inQuote: string | null = null;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (inQuote) {
      if (ch === inQuote && expr[i - 1] !== '\\') inQuote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      continue;
    }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (depth === 0) {
      for (const op of ops) {
        if (expr.slice(i, i + op.length) === op) {
          // Avoid splitting scientific/negative unary minus at start
          if (op === '-' && i === 0) continue;
          const left = expr.slice(0, i).trim();
          const right = expr.slice(i + op.length).trim();
          if (left && right) {
            return { left, op, right };
          }
        }
      }
    }
  }
  return null;
}

function splitTopLevelArgs(inner: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inQuote: string | null = null;
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (inQuote) {
      if (ch === inQuote && inner[i - 1] !== '\\') inQuote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      continue;
    }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ',' && depth === 0) {
      args.push(inner.slice(start, i).trim());
      start = i + 1;
    }
  }
  const last = inner.slice(start).trim();
  if (last) args.push(last);
  return args;
}
