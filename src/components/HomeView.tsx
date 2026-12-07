import React from 'react';
import { Cpu, FlaskConical, Usb } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import type { AppSection } from '../core/navigation/navSearch';

interface HomeViewProps {
  onSelectSection: (section: AppSection) => void;
  onOpenLearn?: () => void;
  lang: LangCode;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onSelectSection,
  lang,
}) => {
  const isEs = lang === 'es';

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-6 sm:p-12 flex flex-col items-center justify-center">
      <div className="max-w-4xl w-full space-y-10">
        {/* Hero Header */}
        <div className="text-center space-y-3">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            {isEs ? 'Bienvenido a IdeaStudio' : 'Welcome to IdeaStudio'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
            {isEs
              ? 'El entorno unificado para programar por bloques, ensayar estrategias en el dojo virtual y conectar con tu robot Sumobot por USB.'
              : 'The unified environment to program with blocks, test strategies in the virtual dojo, and connect with your Sumobot robot via USB.'}
          </p>
        </div>

        {/* 2 Main Pathways */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto w-full">
          {/* Path 1: Workspace */}
          <button
            type="button"
            onClick={() => onSelectSection('workspace')}
            className="group text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-sm hover:shadow-xl hover:border-emerald-400 dark:hover:border-emerald-600 transition-all flex flex-col justify-between space-y-6 relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 dark:bg-emerald-400/5 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform" />
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                <Cpu className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                  {isEs ? 'IdeaScratch & IdeaCode' : 'IdeaScratch & IdeaCode'}
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 transition-colors">
                  {isEs ? 'Quiero programar mi robot' : 'I want to program my robot'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isEs
                    ? 'Crea algoritmos con bloques Blockly o escribe código Python. Conecta por USB para cargar en la IdeaBoard y prueba en el simulador.'
                    : 'Create algorithms with Blockly blocks or write Python code. Connect via USB to upload to IdeaBoard and test in the simulator.'}
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 group-hover:translate-x-1 transition-transform">
              <span>{isEs ? 'Abrir espacio de trabajo' : 'Open workspace'}</span>
              <span>→</span>
            </div>
          </button>

          {/* Path 2: Laboratory (Sensors & AI) */}
          <button
            type="button"
            onClick={() => onSelectSection('lab')}
            className="group text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-sm hover:shadow-xl hover:border-indigo-400 dark:hover:border-indigo-600 transition-all flex flex-col justify-between space-y-6 relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 dark:bg-indigo-400/5 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform" />
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                <FlaskConical className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                  {isEs ? 'Sensores e Inteligencia Artificial' : 'Sensors & Artificial Intelligence'}
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 transition-colors">
                  {isEs ? 'Quiero entrar al laboratorio' : 'I want to enter the laboratory'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isEs
                    ? 'Lectura de sensores en vivo por USB, calibración de rumbo PDI, entrenador KNN e IA por cámara.'
                    : 'Live USB sensor readings, PDI heading calibration, KNN AI trainer, and camera AI.'}
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-1 transition-transform">
              <span>{isEs ? 'Abrir laboratorio' : 'Open laboratory'}</span>
              <span>→</span>
            </div>
          </button>
        </div>

        {/* Quick Hardware Notice */}
        <div className="bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 max-w-3xl mx-auto">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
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
            className="px-4 py-2 bg-sky-600 text-white text-xs font-semibold rounded-xl hover:bg-sky-700 transition-colors whitespace-nowrap"
          >
            {isEs ? 'Conectar Placa' : 'Connect Board'}
          </button>
        </div>
      </div>
    </div>
  );
};
