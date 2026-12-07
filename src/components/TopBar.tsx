import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Bot,
  Brain,
  Camera,
  Check,
  Code2,
  Compass,
  Cpu,
  ExternalLink,
  Gamepad2,
  Github,
  HelpCircle,
  Moon,
  Play,
  Save,
  Search,
  Square,
  Sun,
  Usb,
  X,
} from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import {
  searchResponsiveMenu,
  type AppSection,
} from '../core/navigation/navSearch';
import { BLOCKLY_PRESETS, SUMOBOT_DOCS } from '../core/workspace/presets';

export type { AppSection };

interface TopBarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onSelectPreset?: (presetId: string) => void;
  onSelectDoc?: (docId: string) => void;
  isConnected: boolean;
  onToggleConnect: () => void;
  onSaveFile: () => void;
  onRunCode: () => void;
  onStopCode: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  lang: LangCode;
  onToggleLang: () => void;
  onOpenGuide: () => void;
}

const SECTION_ICONS: Record<AppSection, React.ComponentType<{ className?: string }>> = {
  workspace: Code2,
  sensors: Activity,
  rover: Compass,
  knn: Brain,
  sumoia: Camera,
  sumoweb: Gamepad2,
  docs: BookOpen,
};

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onSelectSection,
  onSelectPreset,
  onSelectDoc,
  isConnected,
  onToggleConnect,
  onSaveFile,
  onRunCode,
  onStopCode,
  darkMode,
  onToggleDarkMode,
  lang,
  onToggleLang,
  onOpenGuide,
}) => {
  const isEs = lang === 'es';
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const searchResults = useMemo(
    () => searchResponsiveMenu(searchQuery, lang, BLOCKLY_PRESETS, SUMOBOT_DOCS),
    [searchQuery, lang],
  );

  const hasAnyResults =
    searchResults.sections.length > 0 ||
    searchResults.presets.length > 0 ||
    searchResults.docs.length > 0;

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMenuOpen((prev) => !prev);
      } else if (e.key === 'Escape' && menuOpen) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(focusTimer);
  }, [menuOpen]);

  const closeMenu = () => {
    setMenuOpen(false);
    setSearchQuery('');
  };

  const handleSelectSectionFromMenu = (section: AppSection) => {
    onSelectSection(section);
    closeMenu();
  };

  const handleSelectPresetFromMenu = (presetId: string) => {
    if (onSelectPreset) {
      onSelectPreset(presetId);
    }
    onSelectSection('workspace');
    closeMenu();
  };

  const handleSelectDocFromMenu = (docId: string) => {
    if (onSelectDoc) {
      onSelectDoc(docId);
    } else {
      onSelectSection('docs');
    }
    closeMenu();
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || !searchQuery.trim()) return;
    e.preventDefault();
    if (searchResults.sections.length > 0) {
      handleSelectSectionFromMenu(searchResults.sections[0].id);
    } else if (searchResults.presets.length > 0) {
      handleSelectPresetFromMenu(searchResults.presets[0].id);
    } else if (searchResults.docs.length > 0) {
      handleSelectDocFromMenu(searchResults.docs[0].id);
    }
  };

  return (
    <>
      <header className="h-16 shrink-0 relative z-[90] border-b border-slate-200/90 dark:border-slate-800 bg-gradient-to-r from-slate-50 via-white to-sky-50/80 dark:from-slate-950 dark:via-slate-900 dark:to-sky-950/35 px-4 sm:px-6 flex items-center justify-between gap-3 overflow-hidden">
        {/* Subtle robotics circuit-trace decorative motif */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 64"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full text-sky-600/[0.07] dark:text-sky-400/[0.09]"
        >
          <path
            d="M0 18 H180 L204 34 H410 L428 18 H680 L706 42 H950 L972 22 H1200"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M80 48 H280 L300 30 H520 L542 48 H820 L842 26 H1120"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <circle cx="204" cy="34" r="3" fill="currentColor" />
          <circle cx="428" cy="18" r="3" fill="currentColor" />
          <circle cx="706" cy="42" r="3" fill="currentColor" />
          <circle cx="972" cy="22" r="3" fill="currentColor" />
          <circle cx="300" cy="30" r="2.5" fill="currentColor" />
          <circle cx="542" cy="48" r="2.5" fill="currentColor" />
          <circle cx="842" cy="26" r="2.5" fill="currentColor" />
        </svg>

        {/* Crisp bottom accent line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-sky-500/80 via-cyan-400/60 to-indigo-500/80"
        />

        <button
          type="button"
          onClick={() => {
            onSelectSection('workspace');
            closeMenu();
          }}
          className="group relative z-10 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 rounded-xl flex items-center gap-2.5 pr-1 py-1 transition-transform active:scale-[0.99]"
        >
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 via-sky-600 to-blue-700 text-white shadow-sm shadow-sky-600/30 ring-1 ring-inset ring-white/25 flex items-center justify-center transition-all group-hover:shadow-md group-hover:shadow-sky-500/35">
            <Cpu className="w-[18px] h-[18px]" />
          </span>
          <span className="text-[18px] leading-none tracking-tight">
            <span className="font-extrabold text-slate-900 dark:text-white">
              Idea
            </span>
            <span className="font-bold bg-gradient-to-r from-sky-600 to-blue-600 dark:from-sky-400 dark:to-cyan-300 bg-clip-text text-transparent">
              Studio
            </span>
          </span>
        </button>

        <button
          type="button"
          data-testid="responsive-menu-btn"
          aria-expanded={menuOpen}
          aria-controls="responsive-nav-search-drawer"
          aria-label={
            isEs
              ? 'Buscar y navegar en IdeaStudio'
              : 'Search and navigate IdeaStudio'
          }
          title={isEs ? 'Buscar (Ctrl+K)' : 'Search (Ctrl+K)'}
          onClick={() => setMenuOpen((prev) => !prev)}
          className={`relative z-10 w-10 h-10 rounded-xl border inline-flex items-center justify-center transition-all duration-150 shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
            menuOpen
              ? 'bg-gradient-to-br from-sky-600 to-blue-700 border-sky-600 text-white shadow-md shadow-sky-600/25 ring-1 ring-inset ring-white/20'
              : 'bg-white/95 border-sky-200/90 text-sky-600 shadow-sm shadow-sky-900/5 hover:border-sky-400 hover:bg-sky-50/90 hover:shadow-md dark:bg-slate-800/95 dark:border-sky-800/70 dark:text-sky-400 dark:hover:border-sky-500/70 dark:hover:bg-slate-800'
          }`}
        >
          {menuOpen ? (
            <X className="w-[18px] h-[18px]" />
          ) : (
            <Search className="w-[18px] h-[18px]" />
          )}
        </button>
      </header>

      {/* Search & Navigation Menu Drawer */}
      {menuOpen && (
        <div
          id="responsive-nav-search-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={
            isEs ? 'Menú de búsqueda y navegación' : 'Navigation and search menu'
          }
          onClick={closeMenu}
          className="fixed inset-x-0 top-16 bottom-0 z-[100] bg-slate-950/45 backdrop-blur-[1px] flex flex-col"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-xl max-h-full overflow-y-auto"
          >
            <div className="max-w-3xl mx-auto p-4 space-y-4">
              {/* Search Box */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  role="searchbox"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={
                    isEs
                      ? 'Buscar módulo, sensor, ejemplo o guía…'
                      : 'Search module, sensor, example, or guide…'
                  }
                  aria-label={
                    isEs ? 'Buscar en IdeaStudio' : 'Search IdeaStudio'
                  }
                  className="w-full pl-10 pr-9 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label={isEs ? 'Limpiar búsqueda' : 'Clear search'}
                    className="absolute right-2.5 top-2.5 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Matching Sections */}
              {searchResults.sections.length > 0 && (
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {isEs ? 'Ventanas y herramientas' : 'Sections & tools'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {searchResults.sections.map((sec) => {
                      const Icon = SECTION_ICONS[sec.id];
                      const active = activeSection === sec.id;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => handleSelectSectionFromMenu(sec.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors flex items-start gap-3 ${
                            active
                              ? 'border-sky-300 bg-sky-50/90 text-sky-950 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-100'
                              : 'border-slate-200/80 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/80'
                          }`}
                        >
                          <div
                            className={`p-2 rounded-lg shrink-0 ${
                              active
                                ? 'bg-sky-600 text-white'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold truncate">
                                {isEs ? sec.labelEs : sec.labelEn}
                              </span>
                              {active && (
                                <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-snug">
                              {isEs ? sec.descEs : sec.descEn}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Matching Examples (when searching) */}
              {searchResults.presets.length > 0 && (
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {isEs ? 'Ejemplos listos para probar' : 'Ready-to-run examples'}
                  </div>
                  <div className="space-y-1">
                    {searchResults.presets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPresetFromMenu(preset.id)}
                        className="w-full text-left px-3 py-2 rounded-lg border border-slate-200/70 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/70 transition-colors"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {isEs ? preset.titleEs : preset.titleEn}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          {isEs ? preset.summaryEs : preset.summaryEn}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Matching Documentation Chapters (when searching) */}
              {searchResults.docs.length > 0 && (
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {isEs ? 'Guías del manual técnico' : 'Technical manual guides'}
                  </div>
                  <div className="space-y-1">
                    {searchResults.docs.map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => handleSelectDocFromMenu(doc.id)}
                        className="w-full text-left px-3 py-2 rounded-lg border border-slate-200/70 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/70 transition-colors flex items-center gap-2.5"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {isEs ? doc.titleEs : doc.titleEn}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {isEs ? doc.subtitleEs : doc.subtitleEn}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Empty Search Result State */}
              {!hasAnyResults && (
                <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  {isEs
                    ? `No encontramos resultados para "${searchQuery}". Prueba con: bloques, sensores, bluetooth, pdi o cámara.`
                    : `No matches found for "${searchQuery}". Try: blocks, sensors, bluetooth, pdi, or camera.`}
                </div>
              )}

              {/* Quick Utility Actions */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {activeSection === 'workspace' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onRunCode();
                          closeMenu();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{isEs ? 'Correr' : 'Run'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onStopCode();
                          closeMenu();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>{isEs ? 'Parar' : 'Stop'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSaveFile();
                          closeMenu();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Save className="w-3.5 h-3.5 text-sky-600" />
                        <span>{isEs ? 'Guardar' : 'Save'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onToggleConnect();
                          closeMenu();
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white ${
                          isConnected ? 'bg-emerald-600' : 'bg-sky-600'
                        }`}
                      >
                        <Usb className="w-3.5 h-3.5" />
                        <span>
                          {isConnected
                            ? isEs
                              ? 'Desconectar USB'
                              : 'Disconnect USB'
                            : isEs
                              ? 'Conectar USB'
                              : 'Connect USB'}
                        </span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onOpenGuide();
                      closeMenu();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{isEs ? 'Guía rápida' : 'Quick guide'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleDarkMode}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                    <span>
                      {darkMode
                        ? isEs
                          ? 'Claro'
                          : 'Light'
                        : isEs
                          ? 'Oscuro'
                          : 'Dark'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleLang}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>{lang.toUpperCase()}</span>
                  </button>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                  <a
                    href="https://github.com/Universidad-Cenfotec/Sumobot"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <Github className="w-3.5 h-3.5" />
                    <span>GitHub</span>
                    <ExternalLink className="w-3 h-3 opacity-60" />
                  </a>
                  <a
                    href="https://chatgpt.com/g/g-6863f71f27b8819192a51ed05df367b0-asistente-de-programacion-sumobot-cenfotec"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>{isEs ? 'Asistente GPT' : 'GPT Assistant'}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
