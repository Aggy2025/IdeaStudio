import React from 'react';
import { Bot, Cpu, ExternalLink, Github, HelpCircle } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { getCopy } from '../core/workspace/presets';
import type { AppSection } from '../core/navigation/navSearch';
import { CircuitTraces, CircuitAccentLine } from './CircuitTraces';

interface FooterProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onOpenGuide: () => void;
  onOpenTournamentCheck: () => void;
  lang: LangCode;
}

export const Footer: React.FC<FooterProps> = ({
  activeSection,
  onSelectSection,
  onOpenGuide,
  onOpenTournamentCheck,
  lang,
}) => {
  const isEs = lang === 'es';
  const t = getCopy(lang);

  const quickLinks: Array<{ id: AppSection; label: string }> = [
    { id: 'home', label: isEs ? 'Inicio' : 'Home' },
    { id: 'workspace', label: t.navWorkspace },
    { id: 'lab', label: isEs ? 'Laboratorio' : 'Laboratory' },
    { id: 'ideaplay', label: isEs ? 'Juegos IdeaSense' : 'IdeaSense Games' },
    { id: 'docs', label: t.navDocs },
  ];

  return (
    <footer className="shrink-0 relative overflow-hidden border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-400">
      <CircuitAccentLine position="top" />
      <CircuitTraces
        variant="banner"
        opacityClass="text-sky-600/[0.04] dark:text-sky-400/[0.07]"
      />
      <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row items-center justify-between gap-2.5 relative z-10">
        {/* Brand & Academic Credit */}
        <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2 gap-y-1 text-center md:text-left">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
            <Cpu className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>IdeaStudio</span>
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>
          <span>
            {isEs
              ? 'Robótica educativa · Universidad CENFOTEC (IdeaBoard · SumoBot)'
              : 'Educational Robotics · Universidad CENFOTEC (IdeaBoard · SumoBot)'}
          </span>
        </div>

        {/* Quick Section Links (desktop) */}
        <nav
          aria-label={isEs ? 'Navegación de pie de página' : 'Footer navigation'}
          className="hidden xl:flex items-center gap-4"
        >
          {quickLinks.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`transition-colors whitespace-nowrap ${
                  active
                    ? 'font-semibold text-sky-600 dark:text-sky-400'
                    : 'hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Official Resources & Quick Help */}
        <div className="flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-800 dark:text-sky-400 dark:hover:text-sky-300 transition-colors whitespace-nowrap"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{isEs ? 'Guía rápida' : 'Quick guide'}</span>
          </button>

          <a
            href="https://github.com/Universidad-Cenfotec/Sumobot"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
          >
            <Github className="w-3.5 h-3.5" />
            <span>GitHub Sumobot</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>

          <a
            href="https://chatgpt.com/g/g-6863f71f27b8819192a51ed05df367b0-asistente-de-programacion-sumobot-cenfotec"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>{isEs ? 'Asistente GPT' : 'GPT Assistant'}</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
        </div>
      </div>
    </footer>
  );
};
