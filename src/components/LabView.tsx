import React, { useState } from 'react';
import { Activity, Brain, Camera, Compass, Gamepad2, FlaskConical } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { SumobotSensorsView } from './SumobotSensorsView';
import { RoverBleView } from './RoverBleView';
import { KnnImuLabView } from './KnnImuLabView';
import { SumoIaView } from './SumoIaView';
import { SumoWebView } from './SumoWebView';
import { CircuitTraces, CircuitAccentLine } from './CircuitTraces';

interface LabViewProps {
  lang: LangCode;
  darkMode?: boolean;
  isWorkspaceSerialConnected?: boolean;
  onReleaseWorkspaceSerial?: () => Promise<void>;
  onOpenSnippetInEditor?: (code: string, title: string) => void;
  requestedDocId?: string | null;
}

type LabTab = 'sensors' | 'rover' | 'knn' | 'sumoia' | 'sumoweb';

export const LabView: React.FC<LabViewProps> = ({
  lang,
  darkMode = false,
  isWorkspaceSerialConnected = false,
  onReleaseWorkspaceSerial,
  onOpenSnippetInEditor,
}) => {
  const isEs = lang === 'es';
  const [activeTab, setActiveTab] = useState<LabTab>('sensors');

  const tabs: Array<{ id: LabTab; labelEs: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'sensors', labelEs: 'Lectura de Sensores', labelEn: 'Sensor Readings', icon: Activity },
    { id: 'rover', labelEs: 'Calibración PDI', labelEn: 'PDI Calibration', icon: Compass },
    { id: 'knn', labelEs: 'Entrenador IA (KNN)', labelEn: 'AI Trainer (KNN)', icon: Brain },
    { id: 'sumoia', labelEs: 'Sumo IA (Gestos)', labelEn: 'Sumo AI (Gestures)', icon: Camera },
    { id: 'sumoweb', labelEs: 'Control Bluetooth', labelEn: 'BLE Remote', icon: Gamepad2 },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* Laboratorio Header & Sub-tabs */}
      <div className="shrink-0 relative overflow-hidden border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-slate-50 via-white to-sky-50/70 dark:from-slate-950 dark:via-slate-900 dark:to-sky-950/30 px-6 py-4">
        <CircuitTraces
          variant="panel"
          opacityClass="text-sky-600/[0.07] dark:text-sky-400/[0.10]"
        />
        <CircuitAccentLine position="bottom" />

        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <FlaskConical className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                {isEs ? 'Laboratorio de Sumobot' : 'Sumobot Laboratory'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEs
                  ? 'Diagnóstico USB de sensores, calibración de rumbo PDI y módulos de inteligencia artificial.'
                  : 'USB sensor diagnostics, PDI heading calibration, and artificial intelligence modules.'}
              </p>
            </div>
          </div>

          {/* Sub-tabs bar */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{isEs ? tab.labelEs : tab.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tab Content Container */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {activeTab === 'sensors' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
            <SumobotSensorsView
              lang={lang}
              darkMode={darkMode}
              isWorkspaceSerialConnected={isWorkspaceSerialConnected}
              onReleaseWorkspaceSerial={onReleaseWorkspaceSerial || (async () => {})}
            />
          </div>
        )}
        {activeTab === 'rover' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
            <RoverBleView
              lang={lang}
              darkMode={darkMode}
              isWorkspaceSerialConnected={isWorkspaceSerialConnected}
              onReleaseWorkspaceSerial={onReleaseWorkspaceSerial}
            />
          </div>
        )}
        {activeTab === 'knn' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
            <KnnImuLabView
              lang={lang}
              darkMode={darkMode}
              isWorkspaceSerialConnected={isWorkspaceSerialConnected}
              onReleaseWorkspaceSerial={onReleaseWorkspaceSerial}
              onOpenSnippetInEditor={onOpenSnippetInEditor || (() => {})}
            />
          </div>
        )}
        {activeTab === 'sumoia' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
            <SumoIaView
              lang={lang}
              darkMode={darkMode}
              isWorkspaceSerialConnected={isWorkspaceSerialConnected}
              onReleaseWorkspaceSerial={onReleaseWorkspaceSerial}
              onOpenSnippetInEditor={onOpenSnippetInEditor || (() => {})}
            />
          </div>
        )}
        {activeTab === 'sumoweb' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
            <SumoWebView
              lang={lang}
              darkMode={darkMode}
              isWorkspaceSerialConnected={isWorkspaceSerialConnected}
              onReleaseWorkspaceSerial={onReleaseWorkspaceSerial}
              onOpenSnippetInEditor={onOpenSnippetInEditor || (() => {})}
            />
          </div>
        )}
      </div>
    </div>
  );
};
