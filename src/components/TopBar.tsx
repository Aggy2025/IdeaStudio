import React from 'react';
import { Bot, Cpu, Github, HelpCircle, Moon, Play, Save, Square, Sun, Usb } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { getCopy } from '../core/workspace/presets';

export type AppSection =
  | 'workspace'
  | 'sensors'
  | 'rover'
  | 'knn'
  | 'sumoia'
  | 'sumoweb'
  | 'docs';

interface TopBarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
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

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onSelectSection,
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
  const t = getCopy(lang);
  const navItems: Array<{ id: AppSection; label: string }> = [
    { id: 'workspace', label: t.navWorkspace },
    { id: 'sensors', label: t.navSensors },
    { id: 'rover', label: t.navRover },
    { id: 'knn', label: t.navKnn },
    { id: 'sumoia', label: t.navSumoIa },
    { id: 'sumoweb', label: t.navSumoWeb },
    { id: 'docs', label: t.navDocs },
  ];

  return (
    <header className="h-14 shrink-0 border-b border-slate-200 bg-white px-4 flex items-center justify-between gap-3 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-4 min-w-0">
        <button
          type="button"
          onClick={() => onSelectSection('workspace')}
          className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 rounded flex items-center gap-1.5"
        >
          <Cpu className="w-5 h-5 text-sky-600" />
          <span>IdeaStudio</span>
        </button>

        <nav
          aria-label="Primary"
          className="flex items-center gap-3 overflow-x-auto"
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
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {activeSection === 'workspace' && (
          <>
            <button
              type="button"
              onClick={onSaveFile}
              title={lang === 'es' ? 'Guardar archivo (Ctrl+S)' : 'Save file (Ctrl+S)'}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 text-sky-600" />
              <span>{lang === 'es' ? 'Guardar' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={onRunCode}
              title={
                isConnected
                  ? lang === 'es'
                    ? 'Cargar y ejecutar en IdeaBoard (Ctrl+R)'
                    : 'Upload & run on IdeaBoard (Ctrl+R)'
                  : lang === 'es'
                    ? 'Iniciar simulador (Ctrl+R)'
                    : 'Start simulator (Ctrl+R)'
              }
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{lang === 'es' ? 'Correr' : 'Run'}</span>
            </button>

            <button
              type="button"
              onClick={onStopCode}
              title={lang === 'es' ? 'Detener ejecución (Ctrl+C)' : 'Stop execution (Ctrl+C)'}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>{lang === 'es' ? 'Parar' : 'Stop'}</span>
            </button>

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

            <button
              type="button"
              onClick={onToggleConnect}
              title={
                isConnected
                  ? lang === 'es'
                    ? 'Desconectar placa IdeaBoard'
                    : 'Disconnect IdeaBoard'
                  : lang === 'es'
                    ? 'Conectar placa IdeaBoard por USB'
                    : 'Connect IdeaBoard via USB'
              }
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                isConnected
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-sky-600 text-white hover:bg-sky-700'
              }`}
            >
              <Usb className="w-3.5 h-3.5" />
              <span>
                {isConnected
                  ? lang === 'es'
                    ? 'Desconectar'
                    : 'Disconnect'
                  : lang === 'es'
                    ? 'Conectar'
                    : 'Connect'}
              </span>
            </button>

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />
          </>
        )}

        <button
          type="button"
          onClick={onOpenGuide}
          aria-label={lang === 'es' ? 'Guía rápida: cómo empezar' : 'Quick guide: how to start'}
          title={lang === 'es' ? '¿Cómo empezar? Ver guía rápida en 3 pasos' : 'How to start? View 3-step quick guide'}
          className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>{lang === 'es' ? 'Guía' : 'Guide'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label={darkMode ? (lang === 'es' ? 'Tema claro' : 'Light theme') : (lang === 'es' ? 'Tema oscuro' : 'Dark theme')}
          title={darkMode ? (lang === 'es' ? 'Tema claro' : 'Light theme') : (lang === 'es' ? 'Tema oscuro' : 'Dark theme')}
          className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onToggleLang}
          aria-label={lang === 'es' ? 'Cambiar idioma a inglés' : 'Switch language to Spanish'}
          title={lang === 'es' ? 'Cambiar idioma (ES / EN)' : 'Switch language (ES / EN)'}
          className="px-2 py-1 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
        >
          {lang.toUpperCase()}
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

        <a
          href="https://github.com/Universidad-Cenfotec/Sumobot"
          target="_blank"
          rel="noopener noreferrer"
          title={lang === 'es' ? 'Repositorio GitHub Sumobot CENFOTEC' : 'CENFOTEC Sumobot GitHub Repository'}
          aria-label={lang === 'es' ? 'Repositorio GitHub Sumobot CENFOTEC' : 'CENFOTEC Sumobot GitHub Repository'}
          className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <Github className="w-4 h-4" />
        </a>

        <a
          href="https://chatgpt.com/g/g-6863f71f27b8819192a51ed05df367b0-asistente-de-programacion-sumobot-cenfotec"
          target="_blank"
          rel="noopener noreferrer"
          title={lang === 'es' ? 'Asistente ChatGPT Sumobot CENFOTEC' : 'CENFOTEC Sumobot ChatGPT Assistant'}
          aria-label={lang === 'es' ? 'Asistente ChatGPT Sumobot CENFOTEC' : 'CENFOTEC Sumobot ChatGPT Assistant'}
          className="p-1.5 rounded-lg text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:text-sky-400 dark:hover:text-sky-300 dark:hover:bg-sky-950/50 transition-colors"
        >
          <Bot className="w-4 h-4" />
        </a>
      </div>
    </header>
  );
};

