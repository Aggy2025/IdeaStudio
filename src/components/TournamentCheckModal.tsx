import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';

interface TournamentCheckModalProps {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
}

interface ChecklistItem {
  id: string;
  titleEs: string;
  titleEn: string;
  descEs: string;
  descEn: string;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: 'autonomous',
    titleEs: 'Arranque autónomo (5 segundos)',
    titleEn: 'Autonomous startup (5 seconds delay)',
    descEs: 'El programa espera al menos 5 segundos obligatorios tras pulsar el botón BOOT (IO0) antes de iniciar los motores, tal como exige el reglamento.',
    descEn: 'The program waits at least 5 mandatory seconds after pressing BOOT (IO0) before starting motors, as required by rules.',
  },
  {
    id: 'sensors_kit',
    titleEs: 'Sensores exclusivos del kit oficial',
    titleEn: 'Official kit sensors only',
    descEs: 'Se utilizan únicamente los 4 sensores infrarrojos de suelo y el sensor ultrasónico HC-SR04 (o cabezal SumoV2) conectados a la IdeaBoard.',
    descEn: 'Only the 4 floor IR sensors and the HC-SR04 ultrasonic sensor (or SumoV2 head) connected to the IdeaBoard are used.',
  },
  {
    id: 'no_wireless',
    titleEs: 'Sin dependencias de conexión inalámbrica',
    titleEn: 'No wireless connection dependencies',
    descEs: 'El robot toma decisiones de combate de forma autónoma sin requerir Bluetooth ni Wi-Fi durante el combate en el dojo.',
    descEn: 'The robot makes combat decisions autonomously without requiring Bluetooth or Wi-Fi during combat in the dojo.',
  },
  {
    id: 'dimensions',
    titleEs: 'Dimensiones y peso reglamentarios',
    titleEn: 'Regulatory dimensions and weight',
    descEs: 'El robot cabe dentro de una caja de 20×20 cm y su peso total cumple con el límite máximo autorizado por la categoría.',
    descEn: 'The robot fits inside a 20×20 cm box and its total weight complies with the maximum category limit.',
  },
  {
    id: 'battery',
    titleEs: 'Alimentación segura',
    titleEn: 'Safe power supply',
    descEs: 'Las baterías están firmemente sujetas, con voltaje estable y apagado manual accesible en caso de emergencia.',
    descEn: 'Batteries are securely fastened, with stable voltage and manual emergency power switch accessible.',
  },
];

export const TournamentCheckModal: React.FC<TournamentCheckModalProps> = ({
  open,
  onClose,
  lang,
}) => {
  const isEs = lang === 'es';
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  if (!open) return null;

  const toggleCheck = (id: string) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allPassed = CHECKLIST_ITEMS.every((item) => checkedItems[item.id]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEs ? 'Modo Torneo - Lista de chequeo' : 'Tournament Mode - Checklist'}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-6"
      >
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isEs ? 'Modo Torneo · Lista de Chequeo' : 'Tournament Mode · Inspection Checklist'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEs
                  ? 'Verificación previa oficial para Sumobot CENFOTEC'
                  : 'Official pre-inspection verification for CENFOTEC Sumobot'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {isEs
              ? 'Esta lista de verificación te ayuda a asegurar que tu Sumobot cumple con las reglas de competencia antes de ingresar al dojo. Nota: No reemplaza la inspección técnica oficial de la organización.'
              : 'This checklist helps ensure your Sumobot complies with competition rules before entering the dojo. Note: Does not replace official technical inspection by the organization.'}
          </p>

          <div className="space-y-2">
            {CHECKLIST_ITEMS.map((item) => {
              const passed = Boolean(checkedItems[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleCheck(item.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3.5 ${
                    passed
                      ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/40'
                      : 'border-slate-200 bg-slate-50/50 hover:bg-white dark:border-slate-800 dark:bg-slate-800/40'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      passed
                        ? 'bg-emerald-600 text-white'
                        : 'border-2 border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {passed && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {isEs ? item.titleEs : item.titleEn}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {isEs ? item.descEs : item.descEn}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs font-semibold">
            {allPassed ? (
              <span className="text-emerald-600 dark:text-emerald-400">
                {isEs ? '✓ ¡Listo para competir!' : '✓ Ready to compete!'}
              </span>
            ) : (
              <span className="text-amber-600 dark:text-amber-400">
                {isEs ? 'Completa todos los puntos' : 'Complete all items'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-sky-600 text-white text-xs font-semibold rounded-xl hover:bg-sky-700 transition-colors"
          >
            {isEs ? 'Cerrar' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
