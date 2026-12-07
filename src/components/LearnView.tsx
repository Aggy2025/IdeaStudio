import React, { useState, useEffect } from 'react';
import { Award, BookOpen, CheckCircle2, ChevronRight, HelpCircle, Lightbulb, Play, Sparkles } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { LEARNING_LEVELS, GLOSSARY, type Mission } from '../core/pedagogy/learningContent';

interface LearnViewProps {
  onSelectPreset: (presetId: string) => void;
  lang: LangCode;
  profile: 'student' | 'teacher';
  onToggleProfile: () => void;
}

const PROGRESS_KEY = 'ideastudio_learning_progress_v1';

export const LearnView: React.FC<LearnViewProps> = ({
  onSelectPreset,
  lang,
  profile,
  onToggleProfile,
}) => {
  const isEs = lang === 'es';
  const [completedMissions, setCompletedMissions] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(PROGRESS_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [activeMission, setActiveMission] = useState<Mission | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [searchGlossary, setSearchGlossary] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(completedMissions));
    } catch {
      // ignore
    }
  }, [completedMissions]);

  const toggleMissionComplete = (missionId: string) => {
    setCompletedMissions((prev) => ({
      ...prev,
      [missionId]: !prev[missionId],
    }));
  };

  const totalMissions = LEARNING_LEVELS.reduce((acc, lvl) => acc + lvl.missions.length, 0);
  const completedCount = Object.values(completedMissions).filter(Boolean).length;
  const progressPercent = Math.round((completedCount / totalMissions) * 100);

  const filteredGlossary = GLOSSARY.filter((item) => {
    const q = searchGlossary.toLowerCase();
    return (
      item.termEs.toLowerCase().includes(q) ||
      item.termEn.toLowerCase().includes(q) ||
      item.defEs.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-8 space-y-8">
      {/* Header Banner */}
      <div className="max-w-5xl mx-auto rounded-2xl bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-700 text-white p-6 sm:p-8 shadow-xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold backdrop-blur-xs">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isEs ? 'Ruta Pedagógica Oficial Sumobot' : 'Official Sumobot Learning Path'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {isEs ? 'Aprende Robótica de Combate Paso a Paso' : 'Learn Combat Robotics Step by Step'}
          </h1>
          <p className="text-sm text-sky-100 max-w-2xl leading-relaxed">
            {isEs
              ? 'Domina la programación por bloques en IdeaScratch, sensores de la IdeaBoard y estrategias de combate para el torneo Sumobot CENFOTEC.'
              : 'Master block programming in IdeaScratch, IdeaBoard sensors, and combat strategies for the CENFOTEC Sumobot tournament.'}
          </p>
        </div>

        <div className="flex flex-col items-center md:items-end gap-3 shrink-0 relative z-10 w-full md:w-auto">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-sky-100">
              {isEs ? 'Perfil activo:' : 'Active profile:'}
            </span>
            <button
              type="button"
              onClick={onToggleProfile}
              className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold transition-colors border border-white/20 flex items-center gap-1.5"
            >
              <Award className="w-3.5 h-3.5 text-yellow-300" />
              <span>{profile === 'teacher' ? (isEs ? 'Docente' : 'Teacher') : (isEs ? 'Estudiante' : 'Student')}</span>
            </button>
          </div>
          <div className="bg-white/15 rounded-xl p-3 backdrop-blur-xs border border-white/20 text-center w-full md:w-48">
            <div className="text-[11px] font-semibold text-sky-100">
              {isEs ? 'Progreso general' : 'Overall progress'}
            </div>
            <div className="text-xl font-extrabold mt-0.5">
              {completedCount} / {totalMissions} ({progressPercent}%)
            </div>
            <div className="w-full bg-white/20 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className="bg-emerald-400 h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Levels & Missions Grid */}
      <div className="max-w-5xl mx-auto space-y-6">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          <span>{isEs ? 'Niveles de Aprendizaje y Misiones' : 'Learning Levels and Missions'}</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {LEARNING_LEVELS.map((level) => {
            const levelMissionsCompleted = level.missions.filter((m) => completedMissions[m.id]).length;
            const levelFinished = levelMissionsCompleted === level.missions.length;

            return (
              <div
                key={level.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                      {isEs ? level.badgeEs : level.badgeEn}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      {levelMissionsCompleted} / {level.missions.length} {isEs ? 'completadas' : 'completed'}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {isEs ? level.titleEs : level.titleEn}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {isEs ? level.summaryEs : level.summaryEn}
                  </p>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  {level.missions.map((mission) => {
                    const done = Boolean(completedMissions[mission.id]);
                    return (
                      <div
                        key={mission.id}
                        className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                          done
                            ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30'
                            : 'border-slate-200 bg-slate-50/50 hover:bg-white dark:border-slate-800 dark:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleMissionComplete(mission.id)}
                            aria-label={done ? 'Marcar pendiente' : 'Marcar completada'}
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                              done
                                ? 'bg-emerald-600 text-white'
                                : 'border-2 border-slate-300 dark:border-slate-600 hover:border-emerald-500'
                            }`}
                          >
                            {done && <CheckCircle2 className="w-3.5 h-3.5" />}
                          </button>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {isEs ? mission.titleEs : mission.titleEn}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {isEs ? mission.descEs : mission.descEn}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setActiveMission(mission)}
                            className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                          >
                            {isEs ? 'Ver reto' : 'View'}
                          </button>
                          {mission.presetId && (
                            <button
                              type="button"
                              onClick={() => onSelectPreset(mission.presetId!)}
                              title={isEs ? 'Probar en simulador / bloques' : 'Test in simulator / blocks'}
                              className="p-1.5 rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {profile === 'teacher' && (
                  <div className="pt-2 text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 p-2.5 rounded-lg border border-amber-200 dark:border-amber-900">
                    <span className="font-bold">{isEs ? 'Nota docente:' : 'Teacher note:'}</span>{' '}
                    {isEs
                      ? 'Verifica que los alumnos comprendan las condiciones de borde antes de pasar al Nivel 3.'
                      : 'Verify students understand border conditions before moving to Level 3.'}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Glossary & Tech Support */}
      <div className="max-w-5xl mx-auto space-y-6 pt-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <span>{isEs ? 'Glosario y Conceptos Clave' : 'Glossary & Key Concepts'}</span>
          </h2>
          <input
            type="text"
            value={searchGlossary}
            onChange={(e) => setSearchGlossary(e.target.value)}
            placeholder={isEs ? 'Buscar término o concepto...' : 'Search term or concept...'}
            aria-label={isEs ? 'Buscar en glosario' : 'Search glossary'}
            className="px-3.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 w-full sm:w-64"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {filteredGlossary.map((item, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-4 space-y-2 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? item.termEs : item.termEn}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 uppercase">
                  {item.category}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {isEs ? item.defEs : item.defEn}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Mission Detail Modal */}
      {activeMission && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEs ? 'Detalle de misión' : 'Mission detail'}
          onClick={() => setActiveMission(null)}
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-6"
          >
            <div className="space-y-1">
              <div className="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">
                {isEs ? `Misión Nivel ${activeMission.levelId}` : `Level ${activeMission.levelId} Mission`}
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {isEs ? activeMission.titleEs : activeMission.titleEn}
              </h2>
            </div>

            <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
              <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? 'Objetivo:' : 'Objective:'}
                </div>
                <div>{isEs ? activeMission.objectiveEs : activeMission.objectiveEn}</div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1.5 font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  <Lightbulb className="w-4 h-4 text-yellow-500" />
                  <span>{showHint ? (isEs ? 'Ocultar pista' : 'Hide hint') : (isEs ? 'Ver pista recomendada' : 'View hint')}</span>
                </button>
                {showHint && (
                  <div className="mt-2 p-3 rounded-lg bg-yellow-50 dark:bg-yellow-950/40 border border-yellow-200 dark:border-yellow-900 text-yellow-900 dark:text-yellow-200">
                    {isEs ? activeMission.hintEs : activeMission.hintEn}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveMission(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                {isEs ? 'Cerrar' : 'Close'}
              </button>
              {activeMission.presetId && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectPreset(activeMission.presetId!);
                    setActiveMission(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-sky-600 text-white hover:bg-sky-700 flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isEs ? 'Cargar en Simulador y Bloques' : 'Load in Simulator & Blocks'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
