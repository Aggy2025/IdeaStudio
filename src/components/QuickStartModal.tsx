import React, { useEffect } from 'react';
import { Blocks, Brain, Play, Sparkles, Usb, X } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';

interface QuickStartModalProps {
  open: boolean;
  onClose: () => void;
  onActivateBasicMode: () => void;
  onOpenAiTrainer: () => void;
  lang: LangCode;
}

export const QuickStartModal: React.FC<QuickStartModalProps> = ({
  open,
  onClose,
  onActivateBasicMode,
  onOpenAiTrainer,
  lang,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  const isEs = lang === 'es';

  const steps = isEs
    ? [
        {
          num: '1',
          icon: Blocks,
          color: 'text-sky-600 bg-sky-50 dark:text-sky-400 dark:bg-sky-950/60',
          title: 'Arma tu idea con bloques (o usa un ejemplo)',
          desc: 'Arrastra bloques de colores en IdeaScratch para decirle al robot qué hacer. Si estás empezando, activa el "Modo Básico" para ver solo bloques y el simulador sin distracciones.',
        },
        {
          num: '2',
          icon: Play,
          color: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/60',
          title: 'Pruébalo sin miedo en el Dojo',
          desc: 'Pulsa "Iniciar Simulador" a la derecha. Verás un cartel en vivo explicando qué detectan los sensores (borde blanco o rival) y por qué giran los motores.',
        },
        {
          num: '3',
          icon: Usb,
          color: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/60',
          title: 'Pásalo al robot real por USB',
          desc: 'Conecta tu IdeaBoard por cable USB usando Chrome o Edge, pulsa "Conectar Placa" y luego "Correr" para enviarlo al robot.',
        },
      ]
    : [
        {
          num: '1',
          icon: Blocks,
          color: 'text-sky-600 bg-sky-50 dark:text-sky-400 dark:bg-sky-950/60',
          title: 'Build your idea with blocks (or open an example)',
          desc: 'Drag colorful blocks in IdeaScratch to tell the robot what to do. Switch to "Basic" mode to show only Blocks + Simulator without distractions.',
        },
        {
          num: '2',
          icon: Play,
          color: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/60',
          title: 'Test safely in the Dojo simulator',
          desc: 'Click "Play Sim" on the right. A live banner explains what the sensors detect (white border or opponent) and why the motors react.',
        },
        {
          num: '3',
          icon: Usb,
          color: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/60',
          title: 'Send it to the real robot via USB',
          desc: 'Plug in your IdeaBoard over USB using Chrome or Edge, click "Connect", and press "Run" to run it on the robot.',
        },
      ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEs ? 'Guía rápida de IdeaStudio' : 'IdeaStudio Quick Start Guide'}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {isEs ? '¿Cómo empezar en IdeaStudio?' : 'How to Start in IdeaStudio'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isEs
                ? 'Tres pasos simples para programar y probar tu robot sin complicarte.'
                : 'Three simple steps to program and test your robot easily.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEs ? 'Cerrar guía' : 'Close guide'}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.num}
                className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50 p-3.5"
              >
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${s.color}`}>
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {s.num}. {s.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {s.desc}
                  </p>
                </div>
              </div>
            );
          })}

          <div className="rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-900 px-3.5 py-2.5 text-xs text-sky-900 dark:text-sky-200">
            {isEs
              ? 'Consejo: Si ves el signo "?" junto a un nombre técnico (como HC-SR04, IR o K=3), tócalo para leer qué hace en palabras simples.'
              : 'Tip: Whenever you see a "?" icon next to a technical term (like HC-SR04, IR, or K=3), click it for a plain-language explanation.'}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAiTrainer();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Brain className="w-3.5 h-3.5 text-sky-600" />
            <span>{isEs ? 'Probar Entrenador de IA' : 'Try AI Trainer'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onActivateBasicMode();
                onClose();
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isEs ? 'Empezar en Modo Básico' : 'Start in Basic Mode'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {isEs ? 'Entendido' : 'Got it'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
