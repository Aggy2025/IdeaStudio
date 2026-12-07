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
  Menu,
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
  NAV_SECTIONS,
  searchResponsiveMenu,
  type AppSection,
} from '../core/navigation/navSearch';
import { BLOCKLY_PRESETS, SUMOBOT_DOCS, getCopy } from '../core/workspace/presets';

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
  const t = getCopy(lang);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const navItems: Array<{ id: AppSection; label: string }> = [
    { id: 'workspace', label: t.navWorkspace },
    { id: 'sensors', label: t.navSensors },
    { id: 'rover', label: t.navRover },
    { id: 'knn', label: t.navKnn },
    { id: 'sumoia', label: t.navSumoIa },
    { id: 'sumoweb', label: t.navSumoWeb },
    { id: 'docs', label: t.navDocs },
  ];

  const activeNavMeta =
    NAV_SECTIONS.find((s) => s.id === activeSection) ?? NAV_SECTIONS[0];

  const searchResults = useMemo(
    () => searchResponsiveMenu(searchQuery, lang, BLOCKLY_PRESETS, SUMOBOT_DOCS),
    [searchQuery, lang],
  );

  const hasAnyResults =
    searchResults.sections.length > 0 ||
    searchResults.presets.length > 0 ||
    searchResults.docs.length > 0;

  useEffect(() => {
    if (!menuOpen) return;
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    const onResize = () => {
      if (window.innerWidth >= 1024) {
        setMenuOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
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
      <header className="h-14 shrink-0 border-b border-slate-200 bg-white px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 dark:border-slate-800 dark:bg-slate-900 relative z-[90]">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              onSelectSection('workspace');
              closeMenu();
            }}
            className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 rounded flex items-center gap-1.5"
          >
            <Cpu className="w-5 h-5 text-sky-600" />
            <span>IdeaStudio</span>
          </button>

          {/* Desktop Horizontal Navigation Bar */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-3 overflow-x-auto"
          >
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1.5 text-[12.5px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                    active
                      ? 'border-sky-600 text-sky-700 dark:border-sky-400 dark:text-sky-300'
                      : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Responsive Search + Menu Trigger (replaces horizontal nav bar below lg) */}
          <button
            type="button"
            data-testid="responsive-menu-btn"
            aria-expanded={menuOpen}
            aria-controls="responsive-nav-search-drawer"
            aria-label={
              isEs
                ? 'Abrir menú y buscador de navegación'
                : 'Open navigation menu and search'
            }
            title={isEs ? 'Menú y buscador' : 'Menu & search'}
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors min-w-0 shrink-0 sm:max-w-[240px] ${
              menuOpen
                ? 'border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {menuOpen ? (
              <X className="w-4 h-4 shrink-0" />
            ) : (
              <Menu className="w-4 h-4 shrink-0" />
            )}
            <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span className="hidden sm:inline truncate">
              {isEs ? activeNavMeta.labelEs : activeNavMeta.labelEn}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeSection === 'workspace' && (
            <>
              <button
                type="button"
                onClick={onSaveFile}
                title={isEs ? 'Guardar archivo (Ctrl+S)' : 'Save file (Ctrl+S)'}
                className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5 text-sky-600" />
                <span>{isEs ? 'Guardar' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={onRunCode}
                title={
                  isConnected
                    ? isEs
                      ? 'Cargar y ejecutar en IdeaBoard (Ctrl+R)'
                      : 'Upload & run on IdeaBoard (Ctrl+R)'
                    : isEs
                      ? 'Iniciar simulador (Ctrl+R)'
                      : 'Start simulator (Ctrl+R)'
                }
                aria-label={isEs ? 'Correr' : 'Run'}
                className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span className="hidden sm:inline">{isEs ? 'Correr' : 'Run'}</span>
              </button>

              <button
                type="button"
                onClick={onStopCode}
                title={isEs ? 'Detener ejecución (Ctrl+C)' : 'Stop execution (Ctrl+C)'}
                aria-label={isEs ? 'Parar' : 'Stop'}
                className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span className="hidden sm:inline">{isEs ? 'Parar' : 'Stop'}</span>
              </button>

              <div className="hidden lg:block h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

              <button
                type="button"
                onClick={onToggleConnect}
                title={
                  isConnected
                    ? isEs
                      ? 'Desconectar placa IdeaBoard'
                      : 'Disconnect IdeaBoard'
                    : isEs
                      ? 'Conectar placa IdeaBoard por USB'
                      : 'Connect IdeaBoard via USB'
                }
                className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  isConnected
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-sky-600 text-white hover:bg-sky-700'
                }`}
              >
                <Usb className="w-3.5 h-3.5" />
                <span>
                  {isConnected
                    ? isEs
                      ? 'Desconectar'
                      : 'Disconnect'
                    : isEs
                      ? 'Conectar'
                      : 'Connect'}
                </span>
              </button>

              <div className="hidden lg:block h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />
            </>
          )}

          <button
            type="button"
            onClick={onOpenGuide}
            aria-label={isEs ? 'Guía rápida: cómo empezar' : 'Quick guide: how to start'}
            title={
              isEs
                ? '¿Cómo empezar? Ver guía rápida en 3 pasos'
                : 'How to start? View 3-step quick guide'
            }
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{isEs ? 'Guía' : 'Guide'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={
              darkMode
                ? isEs
                  ? 'Tema claro'
                  : 'Light theme'
                : isEs
                  ? 'Tema oscuro'
                  : 'Dark theme'
            }
            title={
              darkMode
                ? isEs
                  ? 'Tema claro'
                  : 'Light theme'
                : isEs
                  ? 'Tema oscuro'
                  : 'Dark theme'
            }
            className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            aria-label={isEs ? 'Cambiar idioma a inglés' : 'Switch language to Spanish'}
            title={isEs ? 'Cambiar idioma (ES / EN)' : 'Switch language (ES / EN)'}
            className="px-2 py-1 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
          >
            {lang.toUpperCase()}
          </button>

          <div className="hidden lg:block h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

          <a
            href="https://github.com/Universidad-Cenfotec/Sumobot"
            target="_blank"
            rel="noopener noreferrer"
            title={
              isEs
                ? 'Repositorio GitHub Sumobot CENFOTEC'
                : 'CENFOTEC Sumobot GitHub Repository'
            }
            aria-label={
              isEs
                ? 'Repositorio GitHub Sumobot CENFOTEC'
                : 'CENFOTEC Sumobot GitHub Repository'
            }
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Github className="w-4 h-4" />
          </a>

          <a
            href="https://chatgpt.com/g/g-6863f71f27b8819192a51ed05df367b0-asistente-de-programacion-sumobot-cenfotec"
            target="_blank"
            rel="noopener noreferrer"
            title={
              isEs
                ? 'Asistente ChatGPT Sumobot CENFOTEC'
                : 'CENFOTEC Sumobot ChatGPT Assistant'
            }
            aria-label={
              isEs
                ? 'Asistente ChatGPT Sumobot CENFOTEC'
                : 'CENFOTEC Sumobot ChatGPT Assistant'
            }
            className="hidden lg:inline-flex p-1.5 rounded-lg text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:text-sky-400 dark:hover:text-sky-300 dark:hover:bg-sky-950/50 transition-colors"
          >
            <Bot className="w-4 h-4" />
          </a>
        </div>
      </header>

      {/* Responsive Search & Navigation Menu Drawer */}
      {menuOpen && (
        <div
          id="responsive-nav-search-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={
            isEs ? 'Menú de búsqueda y navegación' : 'Navigation and search menu'
          }
          onClick={closeMenu}
          className="fixed inset-x-0 top-14 bottom-0 z-[100] bg-slate-950/45 backdrop-blur-[1px] lg:hidden flex flex-col"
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

              {/* Quick Utility Actions for Mobile/Tablet */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {activeSection === 'workspace' && (
                    <>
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
