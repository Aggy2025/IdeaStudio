export interface PlotChannelValue {
  label: string;
  value: number;
}

export interface ParsedTelemetryLine {
  channels: PlotChannelValue[];
  raw: string;
}

const KEY_VAL_REGEX = /([A-Za-z_][A-Za-z0-9_]*)\s*[:=]\s*(-?\d+(?:\.\d+)?)/g;
const NUM_TOKEN_REGEX = /^-?\d+(?:\.\d+)?$/;

/**
 * Parses a single serial/console line into numeric channels for the real-time plotter.
 * Supports:
 *  - Named pairs: "dist: 24.5, ir1: 3100" or "m1=0.8 m2=-0.8"
 *  - Tuples / CSV numbers: "(1200, 45000, 44000, 2100)" or "12.4, 15.8"
 *  - Single scalar: "34.2"
 */
export function parsePlotterLine(line: string): ParsedTelemetryLine | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // Ignore pure CircuitPython traceback/repl prompt lines
  if (
    trimmed.startsWith('>>>') ||
    trimmed.startsWith('...') ||
    trimmed.startsWith('Traceback') ||
    trimmed.startsWith('File "')
  ) {
    return null;
  }

  // Strip optional [DASH] or [PLOT] prefix
  const cleaned = trimmed.replace(/^\[(DASH|PLOT|TEL)\]\s*/i, '');

  // 1. Try named key:value or key=value pairs
  const named: PlotChannelValue[] = [];
  let match: RegExpExecArray | null;
  KEY_VAL_REGEX.lastIndex = 0;
  while ((match = KEY_VAL_REGEX.exec(cleaned)) !== null) {
    const val = Number(match[2]);
    if (Number.isFinite(val)) {
      named.push({ label: match[1], value: val });
    }
  }
  if (named.length > 0) {
    return { channels: named, raw: trimmed };
  }

  // 2. Try tuple / CSV / space-separated numeric list
  const stripped = cleaned.replace(/^[\(\[\{]\s*/, '').replace(/\s*[\)\]\}]$/, '');
  const parts = stripped
    .split(/[\s,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length > 0 && parts.every((p) => NUM_TOKEN_REGEX.test(p))) {
    const channels = parts.map((p, idx) => ({
      label: `ch${idx + 1}`,
      value: Number(p),
    }));
    return { channels, raw: trimmed };
  }

  return null;
}

export function formatCsvExport(
  rows: Array<{ timestampMs: number; channels: Record<string, number> }>,
): string {
  const keys = Array.from(
    rows.reduce((acc, row) => {
      Object.keys(row.channels).forEach((k) => acc.add(k));
      return acc;
    }, new Set<string>()),
  );

  if (keys.length === 0) {
    return 'timestamp_ms\n';
  }

  const header = ['timestamp_ms', ...keys].join(',');
  const lines = rows.map((row) => {
    const values = keys.map((k) => {
      const v = row.channels[k];
      return v === undefined ? '' : String(v);
    });
    return [String(row.timestampMs), ...values].join(',');
  });

  return [header, ...lines].join('\n');
}
