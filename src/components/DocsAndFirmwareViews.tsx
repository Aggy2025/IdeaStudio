import React, { useEffect, useMemo, useState } from 'react';
import { Search, ArrowUpRight, Copy, Check, BookOpen, Code2, Github, Bot, ExternalLink } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { SUMOBOT_DOCS, getCopy } from '../core/workspace/presets';

interface DocumentsViewProps {
  lang: LangCode;
  onOpenSnippetInEditor: (code: string, title: string) => void;
  requestedDocId?: string | null;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  lang,
  onOpenSnippetInEditor,
  requestedDocId,
}) => {
  const t = getCopy(lang);
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState(requestedDocId || SUMOBOT_DOCS[0].id);
  const [copiedSnippetIdx, setCopiedSnippetIdx] = useState<number | null>(null);

  useEffect(() => {
    if (requestedDocId) {
      setQuery('');
      setActiveId(requestedDocId);
    }
  }, [requestedDocId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SUMOBOT_DOCS;
    return SUMOBOT_DOCS.filter((doc) => {
      const text = [
        doc.titleEs,
        doc.titleEn,
        doc.subtitleEs,
        doc.subtitleEn,
        ...doc.sections.flatMap((s) => [s.headingEs, s.headingEn, s.bodyEs, s.bodyEn]),
      ]
        .join(' ')
        .toLowerCase();
      return text.includes(q);
    });
  }, [query]);

  const activeDoc =
    filtered.find((d) => d.id === activeId) ?? filtered[0] ?? SUMOBOT_DOCS[0];

  const handleCopyCode = (code: string, idx: number) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedSnippetIdx(idx);
    setTimeout(() => {
      setCopiedSnippetIdx((prev) => (prev === idx ? null : prev));
    }, 2000);
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0 bg-slate-50 dark:bg-slate-950">
      {/* Chapter List Sidebar */}
      <aside className="w-full md:w-80 max-h-64 md:max-h-none shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-4 overflow-y-auto">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sky-600" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {lang === 'es' ? 'Manual Técnico' : 'Technical Manual'}
            </h2>
          </div>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300 font-mono">
            {SUMOBOT_DOCS.length} {lang === 'es' ? 'capítulos' : 'chapters'}
          </span>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchDocs}
            aria-label={t.searchDocs}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <nav className="space-y-1">
          {filtered.map((doc, idx) => {
            const isSelected = doc.id === activeDoc.id;
            const numberBadge = String(idx + 1).padStart(2, '0');
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setActiveId(doc.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-xs transition-colors flex items-start gap-2.5 ${
                  isSelected
                    ? 'bg-sky-50 text-sky-900 font-semibold dark:bg-sky-950/60 dark:text-sky-200 shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className={`shrink-0 font-mono text-[11px] px-1.5 py-0.5 rounded ${
                    isSelected
                      ? 'bg-sky-200/70 text-sky-900 dark:bg-sky-800 dark:text-sky-100'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {numberBadge}
                </span>
                <span className="line-clamp-2 leading-relaxed">
                  {(lang === 'es' ? doc.titleEs : doc.titleEn).replace(/^\d+\.\s*/, '')}
                </span>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
              {lang === 'es'
                ? 'No se encontraron capítulos coincidentes.'
                : 'No matching chapters found.'}
            </div>
          )}
        </nav>

        {/* Official Resources Card */}
        <div className="mt-auto pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
            {lang === 'es' ? 'Recursos Oficiales' : 'Official Resources'}
          </div>
          <a
            href="https://github.com/Universidad-Cenfotec/Sumobot"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors group"
          >
            <span className="flex items-center gap-2">
              <Github className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-900 dark:group-hover:text-white shrink-0" />
              <span>{lang === 'es' ? 'GitHub Sumobot CENFOTEC' : 'CENFOTEC Sumobot GitHub'}</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </a>
          <a
            href="https://chatgpt.com/g/g-6863f71f27b8819192a51ed05df367b0-asistente-de-programacion-sumobot-cenfotec"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors group"
          >
            <span className="flex items-center gap-2">
              <Bot className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>{lang === 'es' ? 'Asistente ChatGPT Sumobot' : 'Sumobot ChatGPT Assistant'}</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </a>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 md:p-8">
        <div className="max-w-3xl mx-auto space-y-8">
          {/* Header */}
          <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
            <div className="flex items-center gap-2 mb-2 text-sky-600 dark:text-sky-400 text-xs font-semibold tracking-wide uppercase">
              <Code2 className="w-4 h-4" />
              <span>
                {lang === 'es'
                  ? 'Guía Oficial IdeaStudio & CENFOTEC'
                  : 'IdeaStudio & CENFOTEC Official Guide'}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              {lang === 'es' ? activeDoc.titleEs : activeDoc.titleEn}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              {lang === 'es' ? activeDoc.subtitleEs : activeDoc.subtitleEn}
            </p>
          </div>

          {/* Sections */}
          {activeDoc.sections.map((sec, idx) => (
            <section key={idx} className="space-y-3.5">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span className="w-1.5 h-4 bg-sky-600 rounded-full inline-block" />
                <span>{lang === 'es' ? sec.headingEs : sec.headingEn}</span>
              </h2>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {lang === 'es' ? sec.bodyEs : sec.bodyEn}
              </p>

              {/* Table */}
              {sec.table && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          {(lang === 'es' ? sec.table.headersEs : sec.table.headersEn).map(
                            (h) => (
                              <th key={h} className="px-4 py-3 font-semibold whitespace-nowrap">
                                {h}
                              </th>
                            ),
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {sec.table.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-4 py-2.5 ${
                                  cIdx === 1
                                    ? 'font-mono text-sky-700 dark:text-sky-300 font-medium'
                                    : 'text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Code Snippet */}
              {sec.code && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950 shadow-md">
                  <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-mono text-slate-400">CircuitPython / Python 3</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(sec.code!, idx)}
                        className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                        title={lang === 'es' ? 'Copiar código' : 'Copy code'}
                      >
                        {copiedSnippetIdx === idx ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400">
                              {lang === 'es' ? 'Copiado' : 'Copied'}
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>{lang === 'es' ? 'Copiar' : 'Copy'}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onOpenSnippetInEditor(
                            sec.code!,
                            lang === 'es' ? 'ejemplo_doc.py' : 'doc_snippet.py',
                          )
                        }
                        className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-sky-600 text-white hover:bg-sky-500 transition-colors shadow-xs"
                      >
                        <span>{t.openInEditor}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <pre className="p-4 text-xs font-mono text-slate-100 overflow-x-auto leading-relaxed">
                    {sec.code}
                  </pre>
                </div>
              )}
            </section>
          ))}
        </div>
      </main>
    </div>
  );
};
