import React from 'react';
import { Cpu, FlaskConical, Gamepad2, Usb } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import type { AppSection } from '../core/navigation/navSearch';
import { CircuitTraces, CircuitAccentLine } from './CircuitTraces';

interface HomeViewProps {
  onSelectSection: (section: AppSection) => void;
  lang: LangCode;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onSelectSection,
  lang,
}) => {
  const isEs = lang === 'es';

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-6 sm:p-12 flex flex-col items-center justify-center relative">
      {/* Background ambient circuit traces */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-40 dark:opacity-60">
        <CircuitTraces
          variant="banner"
          opacityClass="text-sky-600/[0.05] dark:text-sky-400/[0.08]"
        />
      </div>

      <div className="max-w-5xl w-full space-y-10 relative z-10">
        {/* Hero Header with circuit banner styling */}
        <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 dark:border-slate-800/90 bg-gradient-to-r from-slate-50 via-white to-sky-50/80 dark:from-slate-900 dark:via-slate-900/90 dark:to-sky-950/40 p-8 sm:p-10 text-center shadow-sm">
          <CircuitTraces
            variant="banner"
            opacityClass="text-sky-600/[0.07] dark:text-sky-400/[0.10]"
          />
          <CircuitAccentLine position="bottom" />

          <div className="relative z-10 space-y-3 max-w-2xl mx-auto">
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              {isEs ? 'Bienvenido a IdeaStudio' : 'Welcome to IdeaStudio'}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              {isEs
                ? 'El entorno unificado para programar por bloques, ensayar estrategias en el dojo virtual y conectar con tu robot Sumobot por USB.'
                : 'The unified environment to program with blocks, test strategies in the virtual dojo, and connect with your Sumobot robot via USB.'}
            </p>
          </div>
        </div>

        {/* 3 Main Pathways */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto w-full">
          {/* Path 1: Workspace */}
          <button
            type="button"
            onClick={() => onSelectSection('workspace')}
            className="group text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-sm hover:shadow-xl hover:border-emerald-400 dark:hover:border-emerald-500/80 transition-all flex flex-col justify-between space-y-6 relative overflow-hidden"
          >
            {/* Circuit traces decoration */}
            <CircuitTraces
              variant="card"
              opacityClass="text-emerald-600/[0.08] dark:text-emerald-400/[0.12] group-hover:scale-105 transition-transform duration-300"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-emerald-500/0 via-emerald-500/60 to-emerald-500/0 opacity-0 group-hover:opacity-100 transition-opacity"
            />

            <div className="space-y-4 relative z-10">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shadow-xs ring-1 ring-inset ring-emerald-500/20">
                <Cpu className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                  {isEs ? 'IdeaScratch & IdeaCode' : 'IdeaScratch & IdeaCode'}
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                  {isEs ? 'Programa tu robot' : 'Program your robot'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isEs
                    ? 'Crea algoritmos con bloques Blockly o escribe código Python. Conecta por USB para cargar en la IdeaBoard y prueba en el simulador.'
                    : 'Create algorithms with Blockly blocks or write Python code. Connect via USB to upload to IdeaBoard and test in the simulator.'}
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 group-hover:translate-x-1 transition-transform relative z-10">
              <span>{isEs ? 'Abrir espacio de trabajo' : 'Open workspace'}</span>
              <span>→</span>
            </div>
          </button>

          {/* Path 2: Laboratory (Sensors & AI) */}
          <button
            type="button"
            onClick={() => onSelectSection('lab')}
            className="group text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-sm hover:shadow-xl hover:border-indigo-400 dark:hover:border-indigo-500/80 transition-all flex flex-col justify-between space-y-6 relative overflow-hidden"
          >
            {/* Circuit traces decoration */}
            <CircuitTraces
              variant="card"
              opacityClass="text-indigo-600/[0.08] dark:text-indigo-400/[0.12] group-hover:scale-105 transition-transform duration-300"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-indigo-500/0 via-indigo-500/60 to-indigo-500/0 opacity-0 group-hover:opacity-100 transition-opacity"
            />

            <div className="space-y-4 relative z-10">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold shadow-xs ring-1 ring-inset ring-indigo-500/20">
                <FlaskConical className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                  {isEs ? 'Sensores e Inteligencia Artificial' : 'Sensors & Artificial Intelligence'}
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {isEs ? 'Entra al laboratorio' : 'Enter the laboratory'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isEs
                    ? 'Lectura de sensores en vivo por USB, calibración de rumbo PDI, entrenador KNN e IA por cámara.'
                    : 'Live USB sensor readings, PDI heading calibration, KNN AI trainer, and camera AI.'}
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-1 transition-transform relative z-10">
              <span>{isEs ? 'Abrir laboratorio' : 'Open laboratory'}</span>
              <span>→</span>
            </div>
          </button>

          {/* Path 3: Juegos IdeaSense (IdeaPlay) */}
          <button
            type="button"
            data-testid="home-ideaplay-card"
            onClick={() => onSelectSection('ideaplay')}
            className="group text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-sm hover:shadow-xl hover:border-violet-400 dark:hover:border-violet-500/80 transition-all flex flex-col justify-between space-y-6 relative overflow-hidden"
          >
            <CircuitTraces
              variant="card"
              opacityClass="text-violet-600/[0.08] dark:text-violet-400/[0.12] group-hover:scale-105 transition-transform duration-300"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-violet-500/0 via-violet-500/60 to-violet-500/0 opacity-0 group-hover:opacity-100 transition-opacity"
            />

            <div className="space-y-4 relative z-10">
              <div className="w-12 h-12 rounded-xl bg-violet-100 dark:bg-violet-950/80 text-violet-600 dark:text-violet-400 flex items-center justify-center font-bold shadow-xs ring-1 ring-inset ring-violet-500/20">
                <Gamepad2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wider">
                  IdeaPlay
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors">
                  {isEs ? 'Juegos IdeaSense' : 'IdeaSense Games'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isEs
                    ? 'Juega y experimenta con IdeaBoard e IdeaSense Explorer por USB, teclado o pad táctil.'
                    : 'Play and experiment with IdeaBoard and IdeaSense Explorer over USB, keyboard, or touch pad.'}
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 group-hover:translate-x-1 transition-transform relative z-10">
              <span>{isEs ? 'Abrir Juegos IdeaSense' : 'Open IdeaSense Games'}</span>
              <span>→</span>
            </div>
          </button>
        </div>

        {/* Quick Hardware Notice with circuit traces */}
        <div className="relative overflow-hidden bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/90 dark:border-sky-900 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 max-w-5xl mx-auto shadow-xs">
          <CircuitTraces
            variant="panel"
            opacityClass="text-sky-600/[0.06] dark:text-sky-400/[0.09]"
          />
          <CircuitAccentLine position="top" />

          <div className="flex items-center gap-4 relative z-10">
            <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Usb className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {isEs ? '¿Tienes tu IdeaBoard conectada por USB?' : 'Is your IdeaBoard connected via USB?'}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                {isEs
                  ? 'Usa Google Chrome o Microsoft Edge en tu computadora para programar y cargar código directamente.'
                  : 'Use Google Chrome or Microsoft Edge on your computer to program and upload code directly.'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectSection('workspace')}
            className="px-4 py-2 bg-sky-600 text-white text-xs font-semibold rounded-xl hover:bg-sky-700 transition-colors whitespace-nowrap relative z-10 shadow-xs"
          >
            {isEs ? 'Conectar Placa' : 'Connect Board'}
          </button>
        </div>
      </div>
    </div>
  );
};
