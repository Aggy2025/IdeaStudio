import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Code2, RefreshCw, Copy, Check, X, Blocks } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { getCopy, type WorkspaceFile } from '../core/workspace/presets';

interface PythonCodeEditorProps {
  files: WorkspaceFile[];
  activeFileId: string;
  onSelectFile: (id: string) => void;
  onCloseFile: (id: string) => void;
  onChangeContent: (id: string, content: string) => void;
  onSaveFile: () => void;
  onRunCode: () => void;
  isSplitMode: boolean;
  codeManuallyEdited: boolean;
  onResyncFromBlocks: () => void;
  onConvertToBlocks: () => void;
  autoSyncToBlocks: boolean;
  onToggleAutoSyncToBlocks: () => void;
  activeDebugLine?: number | null;
  lang: LangCode;
}

const SNIPPETS = [
  {
    label: '+ IdeaBoard',
    code: '\nfrom ideaboard import IdeaBoard\nib = IdeaBoard()\n',
  },
  {
    label: '+ HCSR04',
    code: '\nfrom hcsr04 import HCSR04\nsonar = HCSR04(board.IO25, board.IO26)\ndist = sonar.dist_cm()\n',
  },
  {
    label: '+ Sensores IR',
    code: '\nsen1 = ib.AnalogIn(board.IO36)\nsen2 = ib.AnalogIn(board.IO39)\nsen3 = ib.AnalogIn(board.IO34)\nsen4 = ib.AnalogIn(board.IO35)\n',
  },
];

export const PythonCodeEditor: React.FC<PythonCodeEditorProps> = ({
  files,
  activeFileId,
  onSelectFile,
  onCloseFile,
  onChangeContent,
  onSaveFile,
  onRunCode,
  isSplitMode,
  codeManuallyEdited,
  onResyncFromBlocks,
  onConvertToBlocks,
  autoSyncToBlocks,
  onToggleAutoSyncToBlocks,
  activeDebugLine = null,
  lang,
}) => {
  const t = getCopy(lang);
  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];
  const [previewMarkdown, setPreviewMarkdown] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editorScrollTop, setEditorScrollTop] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const lineCount = useMemo(() => {
    if (!activeFile) return 1;
    return Math.max(1, activeFile.content.split('\n').length);
  }, [activeFile]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el || !activeDebugLine || activeDebugLine < 1) return;
    const lineTop = 12 + (activeDebugLine - 1) * 24;
    const lineBottom = lineTop + 24;
    if (lineTop < el.scrollTop + 24 || lineBottom > el.scrollTop + el.clientHeight - 24) {
      const targetScroll = Math.max(0, lineTop - el.clientHeight / 2 + 12);
      el.scrollTop = targetScroll;
      if (gutterRef.current) gutterRef.current.scrollTop = targetScroll;
      setEditorScrollTop(targetScroll);
    }
  }, [activeDebugLine]);

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors in headless mode
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onSaveFile();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') {
      e.preventDefault();
      onRunCode();
      return;
    }
    if (e.key === 'Tab' && activeFile) {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated =
        activeFile.content.slice(0, start) +
        '    ' +
        activeFile.content.slice(end);
      onChangeContent(activeFile.id, updated);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    }
  };

  const handleInsertSnippet = (snippet: string) => {
    if (!activeFile) return;
    const el = textareaRef.current;
    if (!el) {
      onChangeContent(activeFile.id, activeFile.content + snippet);
      return;
    }
    const pos = el.selectionStart ?? activeFile.content.length;
    const updated =
      activeFile.content.slice(0, pos) +
      snippet +
      activeFile.content.slice(pos);
    onChangeContent(activeFile.id, updated);
  };

  if (!activeFile) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        {lang === 'es'
          ? 'Selecciona o crea un archivo para editar.'
          : 'Select or create a file to begin editing.'}
      </div>
    );
  }

  const isMarkdown = activeFile.language === 'markdown';

  return (
    <div className="flex flex-col h-full min-h-0 bg-white dark:bg-slate-950">
      {/* File Tabs + Context Actions */}
      <div className="h-10 shrink-0 flex items-center justify-between gap-2 px-2 border-b border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-1 overflow-x-auto min-w-0">
          {files.map((file) => {
            const isActive = file.id === activeFile.id;
            return (
              <div
                key={file.id}
                className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium shrink-0 transition-colors ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200 dark:bg-slate-950 dark:text-slate-100 dark:border-slate-800'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-xs shrink-0 ${
                    file.origin === 'device' ? 'bg-sky-500' : 'bg-emerald-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => onSelectFile(file.id)}
                  className="whitespace-nowrap focus-visible:outline-none"
                >
                  {file.name}
                  {file.dirty ? ' •' : ''}
                </button>
                {files.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Close ${file.name}`}
                    onClick={() => onCloseFile(file.id)}
                    className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isMarkdown && (
            <button
              type="button"
              onClick={() => setPreviewMarkdown((v) => !v)}
              className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded text-slate-700 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {previewMarkdown ? <Code2 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{previewMarkdown ? 'Raw' : 'Preview'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy code"
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'OK' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Block Conversion + Quick CircuitPython Snippet Bar */}
      {!isMarkdown && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-2.5 py-1.5 border-b border-slate-200/80 bg-slate-50/70 dark:border-slate-800/80 dark:bg-slate-900/50">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={onConvertToBlocks}
              title={t.convertToBlocks}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Blocks className="w-3.5 h-3.5" />
              <span>{t.convertToBlocks}</span>
            </button>

            <button
              type="button"
              aria-pressed={autoSyncToBlocks}
              onClick={onToggleAutoSyncToBlocks}
              className={`px-2 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                autoSyncToBlocks
                  ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-200 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {t.autoToBlocks}
            </button>

            {isSplitMode && codeManuallyEdited && !autoSyncToBlocks && (
              <button
                type="button"
                onClick={onResyncFromBlocks}
                title={t.syncFromBlocks}
                className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-300"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{t.syncFromBlocks}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              Snippets:
            </span>
            {SNIPPETS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => handleInsertSnippet(s.code)}
                className="px-2 py-0.5 text-[11px] font-mono font-medium rounded bg-slate-200/70 text-slate-700 hover:bg-sky-100 hover:text-sky-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-sky-900/50 dark:hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Editor Body or Markdown Preview */}
      {isMarkdown && previewMarkdown ? (
        <div className="flex-1 overflow-auto p-6 prose prose-slate dark:prose-invert max-w-none text-sm leading-relaxed">
          {activeFile.content.split('\n').map((line, i) => {
            if (line.startsWith('# ')) {
              return (
                <h1 key={i} className="text-xl font-bold mb-3 text-slate-900 dark:text-slate-100">
                  {line.slice(2)}
                </h1>
              );
            }
            if (line.startsWith('## ')) {
              return (
                <h2 key={i} className="text-base font-semibold mt-5 mb-2 text-slate-800 dark:text-slate-200">
                  {line.slice(3)}
                </h2>
              );
            }
            if (line.startsWith('- ')) {
              return (
                <li key={i} className="ml-4 text-slate-700 dark:text-slate-300">
                  {line.slice(2)}
                </li>
              );
            }
            return (
              <p key={i} className="my-1 text-slate-700 dark:text-slate-300">
                {line || '\u00A0'}
              </p>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 flex min-h-0 overflow-hidden relative">
          {/* Line Numbers Gutter */}
          <div
            ref={gutterRef}
            aria-hidden="true"
            className="w-11 shrink-0 select-none overflow-hidden py-3 pr-1.5 text-right font-mono text-xs leading-6 text-slate-400 bg-slate-50 border-r border-slate-200 dark:bg-slate-900/60 dark:border-slate-800 dark:text-slate-500"
          >
            {Array.from({ length: lineCount }, (_, idx) => {
              const lineNum = idx + 1;
              const isDebugActive = activeDebugLine === lineNum;
              return (
                <div
                  key={idx}
                  data-testid={isDebugActive ? 'active-debug-gutter-line' : undefined}
                  className={
                    isDebugActive
                      ? 'bg-amber-400/25 text-amber-700 dark:bg-amber-500/25 dark:text-amber-300 font-bold rounded-l-sm px-1 -mr-1.5 border-r-2 border-amber-500'
                      : ''
                  }
                >
                  {isDebugActive ? `▶${lineNum}` : lineNum}
                </div>
              );
            })}
          </div>

          <div className="relative flex-1 min-w-0 h-full overflow-hidden">
            {activeDebugLine !== null &&
              activeDebugLine >= 1 &&
              activeDebugLine <= lineCount && (
                <div
                  aria-hidden="true"
                  data-testid="active-debug-line-highlight"
                  className="pointer-events-none absolute left-0 right-0 h-6 bg-amber-400/15 dark:bg-amber-500/15 border-l-2 border-amber-500 z-0"
                  style={{
                    transform: `translateY(${12 + (activeDebugLine - 1) * 24 - editorScrollTop}px)`,
                  }}
                />
              )}

            <textarea
              ref={textareaRef}
              aria-label={`Code editor for ${activeFile.name}`}
              wrap="off"
              value={activeFile.content}
              onChange={(e) => onChangeContent(activeFile.id, e.target.value)}
              onKeyDown={handleKeyDown}
              onScroll={(e) => {
                const top = e.currentTarget.scrollTop;
                setEditorScrollTop(top);
                if (gutterRef.current) {
                  gutterRef.current.scrollTop = top;
                }
              }}
              spellCheck={false}
              className="relative z-10 w-full h-full resize-none whitespace-pre bg-transparent py-3 px-4 font-mono text-[13px] leading-6 text-slate-900 dark:text-slate-100 focus:outline-none overflow-auto"
            />
          </div>
        </div>
      )}
    </div>
  );
};
