export interface StrippedCodeWithBlockMap {
  code: string;
  lineToBlockId: Record<number, string>;
}

const BLOCK_MARKER_RE = /^\s*#@blk:['"]?([^'"\s]+)['"]?\s*$/;

export function stripBlockMarkersAndBuildLineMap(
  markedCode: string,
): StrippedCodeWithBlockMap {
  const rawLines = markedCode.split('\n');
  const cleanLines: string[] = [];
  const lineToBlockId: Record<number, string> = {};
  let activeBlockId: string | null = null;

  for (const raw of rawLines) {
    const match = raw.match(BLOCK_MARKER_RE);
    if (match) {
      activeBlockId = match[1];
      continue;
    }
    cleanLines.push(raw);
    if (raw.trim().length === 0) {
      activeBlockId = null;
      continue;
    }
    if (activeBlockId) {
      lineToBlockId[cleanLines.length] = activeBlockId;
    }
  }

  const trimmed = cleanLines.join('\n').trim();
  if (!trimmed) {
    return {
      code: '# Arrastra bloques o escribe código CircuitPython aquí\nfrom ideaboard import IdeaBoard\n\nib = IdeaBoard()\n',
      lineToBlockId: {},
    };
  }

  // Account for any leading blank lines trimmed from the start of cleanLines
  let leadingRemoved = 0;
  for (const line of cleanLines) {
    if (line.trim().length === 0) leadingRemoved++;
    else break;
  }

  if (leadingRemoved === 0) {
    return {
      code: `${trimmed}\n`,
      lineToBlockId,
    };
  }

  const adjustedMap: Record<number, string> = {};
  for (const [k, blockId] of Object.entries(lineToBlockId)) {
    const newLine = Number(k) - leadingRemoved;
    if (newLine >= 1) {
      adjustedMap[newLine] = blockId;
    }
  }

  return {
    code: `${trimmed}\n`,
    lineToBlockId: adjustedMap,
  };
}
