import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Cpu,
  ExternalLink,
  Eye,
  Gamepad2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Upload,
  Usb,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import {
  IDEAPLAY_GAMES,
  loadIdeaPlayRecords,
  saveIdeaPlayRecord,
  type IdeaPlayGameId,
  type IdeaPlayRecords,
} from '../core/ideaplay/ideaPlayEngine';
import { IdeaPlayCalibrateModal } from './ideaplay/IdeaPlayCalibrateModal';
import { IdeaPlayCanvas, type PlayState } from './ideaplay/IdeaPlayCanvas';
import { IdeaPlayVirtualPad } from './ideaplay/IdeaPlayVirtualPad';
import { useIdeaPlayHardware } from './ideaplay/useIdeaPlayHardware';

interface IdeaPlayViewProps {
  lang: LangCode;
  onBack: () => void;
}

export const IdeaPlayView: React.FC<IdeaPlayViewProps> = ({ lang, onBack }) => {
  const isEs = lang === 'es';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<IdeaPlayGameId>('condor');
  const [playState, setPlayState] = useState<PlayState>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1') {
      return 'playing';
    }
    return 'idle';
  });
  const [resetKey, setResetKey] = useState(0);
  const [score, setScore] = useState(0);
  const [records, setRecords] = useState<IdeaPlayRecords>(() => loadIdeaPlayRecords());
  const [showPad, setShowPad] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialTab, setModalInitialTab] = useState<'calibrate' | 'code'>('calibrate');
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [expandedFullscreen, setExpandedFullscreen] = useState(false);

  const isFullscreen = nativeFullscreen || expandedFullscreen;
  const activeGame = IDEAPLAY_GAMES.find((g) => g.id === selectedGameId) ?? IDEAPLAY_GAMES[0];

  const handleTogglePause = useCallback(() => {
    setPlayState((prev) => {
      if (prev === 'playing') return 'paused';
      if (prev === 'paused') return 'playing';
      return prev;
    });
  }, []);

  const hw = useIdeaPlayHardware(handleTogglePause);
  const { setFirmwareKind } = hw;

  useEffect(() => {
    const mappedState = playState === 'idle' ? 'title' : playState === 'demo' ? 'playing' : playState;
    document.body.dataset.state = mappedState;
    return () => {
      delete document.body.dataset.state;
    };
  }, [playState]);

  useEffect(() => {
    const handleFsChange = () => {
      const active = document.fullscreenElement === containerRef.current;
      setNativeFullscreen(active);
      if (!active) setExpandedFullscreen(false);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        setExpandedFullscreen(false);
      }
      return;
    }
    if (expandedFullscreen) {
      setExpandedFullscreen(false);
      return;
    }
    const el = containerRef.current;
    if (el && typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        // Fallback inside nested preview iframes
      }
    }
    setExpandedFullscreen(true);
  }, [expandedFullscreen]);

  const handleBack = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
    setExpandedFullscreen(false);
    onBack();
  }, [onBack]);

  const handleSelectGame = (id: IdeaPlayGameId) => {
    setSelectedGameId(id);
    setFirmwareKind(id === 'sumo' ? 'sumobot' : 'ideasense');
    setPlayState('idle');
    setScore(0);
    setResetKey((k) => k + 1);
  };

  const handleStartMission = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setScore(0);
    setResetKey((k) => k + 1);
    setPlayState('playing');
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLAnchorElement
      ) {
        return;
      }
      if (e.target instanceof HTMLButtonElement && e.target.dataset.start !== 'true') {
        return;
      }
      if (playState === 'idle' && (e.key === 'Enter' || e.key === ' ') && !modalOpen) {
        e.preventDefault();
        handleStartMission();
      } else if (e.key === 'Escape' && (playState === 'playing' || playState === 'paused') && !modalOpen) {
        e.preventDefault();
        handleTogglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playState, modalOpen, handleStartMission, handleTogglePause]);

  const handleStartDemo = () => {
    setScore(0);
    setResetKey((k) => k + 1);
    setPlayState('demo');
  };

  const handleGameOver = useCallback(
    (finalScore: number) => {
      setScore(finalScore);
      setPlayState('gameover');
      setRecords((prev) => saveIdeaPlayRecord(prev, selectedGameId, finalScore));
    },
    [selectedGameId],
  );

  return (
    <div
      ref={containerRef}
      data-testid="ideaplay-section"
      className={
        expandedFullscreen
          ? 'fixed inset-0 z-[200] flex flex-col w-full h-[100dvh] bg-[#0b1320] text-slate-100 overflow-y-auto'
          : 'flex-1 flex flex-col min-h-0 w-full bg-[#0b1320] text-slate-100 overflow-y-auto overflow-x-hidden'
      }
    >
      {/* Interactive Arcade Stage */}
      <div className="relative min-h-[360px] sm:min-h-[540px] lg:min-h-[610px] w-full flex flex-col justify-between overflow-hidden bg-[#09111e] border-b border-white/10 shrink-0">
        {/* Live 60fps Canvas Layer */}
        <div className="absolute inset-0 z-0">
          <IdeaPlayCanvas
            gameId={selectedGameId}
            playState={playState}
            resetKey={resetKey}
            muted={hw.muted}
            telemetry={hw.telemetry}
            readControlInput={hw.readControlInput}
            onScoreChange={setScore}
            onGameOver={handleGameOver}
            onMatrixChange={hw.sendHardwareFeedback}
          />
        </div>

        {/* Stage Top Header */}
        <div className="relative z-10 px-4 sm:px-8 pt-4 pb-2 flex flex-wrap items-center justify-between gap-2.5 bg-gradient-to-b from-[#09111e]/95 via-[#09111e]/75 to-transparent">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              data-testid="ideaplay-back-btn"
              onClick={() => void handleBack()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-slate-900/80 text-slate-200 hover:bg-slate-800 text-xs font-semibold transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEs ? 'Volver' : 'Back'}</span>
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
                <Gamepad2 className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white leading-tight truncate">
                  IdeaPlay
                </div>
                <div className="text-[11px] text-slate-400 truncate hidden sm:block">
                  CENFOTEC · IdeaBoard · Sumobot · IdeaSense
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="ideaplay-usb-btn"
              onClick={hw.usbConnected ? () => void hw.disconnectUsb() : () => void hw.connectUsb()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                hw.usbConnected
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-sky-400/35 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20'
              }`}
            >
              <Usb className="w-3.5 h-3.5" />
              <span>{hw.usbConnected ? 'USB Conectado' : 'Conectar USB'}</span>
            </button>

            <button
              type="button"
              data-testid="ideaplay-calibrate-btn"
              onClick={() => {
                setModalInitialTab('calibrate');
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-slate-900/80 text-slate-200 hover:bg-slate-800 text-xs font-semibold transition-colors"
            >
              <Cpu className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Calibrar y code.py</span>
              <span className="sm:hidden">Calibrar</span>
            </button>

            <button
              type="button"
              onClick={() => hw.setMuted((v) => !v)}
              title={hw.muted ? 'Activar sonido (M)' : 'Silenciar (M)'}
              aria-label={hw.muted ? 'Activar sonido' : 'Silenciar'}
              className="p-1.5 rounded-lg border border-white/15 bg-slate-900/80 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              {hw.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              data-testid="ideaplay-fullscreen-btn"
              aria-pressed={isFullscreen}
              onClick={() => void handleToggleFullscreen()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-xs transition-colors whitespace-nowrap"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Salir</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Abrir en pantalla completa</span>
                  <span className="sm:hidden">Pantalla</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Center Hero Selector (when Idle) or Active Controls Bar (when Playing / Demo / Paused / Game Over) */}
        {playState === 'idle' ? (
          <div className="relative z-10 max-w-4xl px-4 sm:px-10 py-3 sm:py-6 space-y-3 sm:space-y-5">
            {/* 6 Game Selector Tabs */}
            <div
              role="tablist"
              aria-label="Seleccionar juego de la plataforma IdeaSense"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-950/90 border border-white/10"
            >
              {IDEAPLAY_GAMES.map((game) => {
                const selected = game.id === selectedGameId;
                return (
                  <button
                    key={game.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    data-testid={`ideaplay-tab-${game.id}`}
                    onClick={() => handleSelectGame(game.id)}
                    className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap ${
                      selected
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {game.tabLabel}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 sm:space-y-2 max-w-xl">
              <h1 className="text-2xl sm:text-5xl font-black tracking-tight text-white leading-[1.08]">
                {activeGame.title}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                {activeGame.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="ideaplay-start-btn"
                data-start="true"
                onClick={handleStartMission}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 transition-all"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{activeGame.startLabel}</span>
              </button>

              <button
                type="button"
                data-testid="ideaplay-demo-btn"
                onClick={handleStartDemo}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 bg-slate-900/80 hover:bg-slate-800 text-slate-100 font-semibold text-sm transition-colors"
              >
                <Eye className="w-4 h-4 text-sky-400" />
                <span>Ver Demo</span>
              </button>

              <span className="text-xs text-slate-400 font-mono pl-1">
                Récord actual: <strong className="text-white">{records[selectedGameId]}</strong>
              </span>
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex-1 flex flex-col justify-between p-4 pointer-events-none">
            <div className="flex justify-end gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={handleTogglePause}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/85 border border-white/15 text-xs font-semibold text-slate-100 hover:bg-slate-800"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>{playState === 'paused' ? 'Reanudar' : 'Pausar'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPlayState('idle')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/85 border border-white/15 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800"
              >
                <span>Menú</span>
              </button>
            </div>

            {(playState === 'paused' || playState === 'gameover') && (
              <div className="self-center my-auto pointer-events-auto bg-slate-950/90 border border-white/15 rounded-2xl p-6 text-center space-y-4 max-w-sm w-full shadow-2xl">
                <div className="text-xl font-black text-white">
                  {playState === 'paused' ? 'Misión en Pausa' : 'Misión Finalizada'}
                </div>
                <div className="text-sm text-slate-300 font-mono">
                  Puntaje: <strong className="text-amber-400">{score}</strong> · Récord:{' '}
                  <strong className="text-white">{Math.max(score, records[selectedGameId])}</strong>
                </div>
                <div className="flex justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={playState === 'paused' ? handleTogglePause : handleStartMission}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{playState === 'paused' ? 'Continuar' : 'Reintentar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayState('idle')}
                    className="px-4 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 font-semibold text-xs"
                  >
                    Cambiar Juego
                  </button>
                </div>
              </div>
            )}
            <div />
          </div>
        )}

        {/* Stage Bottom Hints & Virtual Pad Toggle */}
        <div className="relative z-10 px-4 sm:px-8 py-3 bg-gradient-to-t from-[#09111e] via-[#09111e]/80 to-transparent flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>{activeGame.controlsHint}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="ideaplay-pad-toggle"
              onClick={() => setShowPad((v) => !v)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors ${
                showPad
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {showPad ? 'Ocultar Pad Virtual' : 'Pad Virtual'}
            </button>
          </div>
        </div>
      </div>

      {/* Optional On-Screen Touch/Mouse Virtual Pad */}
      {showPad && (
        <IdeaPlayVirtualPad
          key={selectedGameId}
          gameId={selectedGameId}
          onAxesChange={hw.setPadAxes}
          onButtonChange={hw.setPadButton}
          onSimulateSonar={hw.setSimulatedSonar}
        />
      )}

      {/* CENFOTEC Open Hardware Ecosystem Info Section */}
      <div className="bg-[#0d1524] border-b border-white/10 px-5 sm:px-10 py-10">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
              Ecosistema Universidad CENFOTEC
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              Hardware Abierto para Videojuegos y Computación Física
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
              IdeaPlay conecta la placa IdeaBoard con el módulo multisensor IdeaSense Explorer a través de Web Serial API en tiempo real.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-white/10 bg-[#121d2f] p-5 space-y-2">
              <Compass className="w-5 h-5 text-amber-400" />
              <h3 className="text-sm font-bold text-white">Giroscopio LSM6DS3TR-C</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Controla alabeo y cabeceo mediante el sensor IMU 6-DoF. Los algoritmos de fusión calculan ángulos precisos para cada videojuego.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#121d2f] p-5 space-y-2">
              <Sliders className="w-5 h-5 text-sky-400" />
              <h3 className="text-sm font-bold text-white">Matriz 5×5 &amp; Botones A/B/C</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                La pantalla matricial HT16K33 refleja vidas, estados de alerta e impactos en sincronía bidireccional por USB-C a 115200 baudios.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#121d2f] p-5 space-y-2">
              <Gamepad2 className="w-5 h-5 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">Controles Universales</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                ¿No tienes la placa física ahora? Juega inmediatamente con el teclado (WASD / Flechas) o con el pad virtual táctil en pantalla.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Hardware Specs, Quick Catalog & Resources Footer */}
      <div className="bg-[#09101c] px-5 sm:px-10 py-8 text-xs text-slate-400">
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-2">
            <div className="font-bold text-white">¿Qué es IdeaSense Explorer?</div>
            <p className="text-[11px] leading-relaxed">
              Es una tarjeta de expansión multisensor que se conecta por Qwiic I²C a la placa IdeaBoard. Integra acelerómetro/giroscopio de 6 ejes, matriz LED 5×5, botones físicos A/B/C y sensores de temperatura, humedad y luz para crear videojuegos y proyectos interactivos.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-white">Hardware Soportado</div>
            <ul className="space-y-1 text-[11px]">
              <li><strong className="text-slate-200">IdeaBoard ESP32:</strong> Botón BOOT (IO0), NeoPixel, WiFi y Qwiic.</li>
              <li><strong className="text-slate-200">Sumobot V1 &amp; V2:</strong> HC-SR04 (IO25/26), IR S1..S4 e IMU.</li>
              <li><strong className="text-slate-200">IdeaSense Explorer:</strong> Matriz HT16K33, A/B/C, SHT30 y LTR-303.</li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-white">Juegos Disponibles</div>
            <div className="space-y-1">
              {IDEAPLAY_GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    handleSelectGame(g.id);
                    containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="w-full text-left flex items-center justify-between text-[11px] hover:text-amber-300 transition-colors"
                >
                  <span>
                    <span className="text-slate-500 mr-1">{g.num}</span>
                    {g.tabLabel.replace(g.num + ' ', '')}
                  </span>
                  <span className="text-slate-500">{g.shortTag}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-white">Recursos &amp; Herramientas</div>
            <div className="flex flex-col gap-1.5 text-[11px]">
              <a
                href="https://github.com/Universidad-Cenfotec/IdeaSense"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-white"
              >
                <span>GitHub: IdeaSense</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                data-testid="ideaplay-footer-upload-btn"
                onClick={() => {
                  setModalInitialTab('code');
                  setModalOpen(true);
                  void hw.uploadCodeToBoard();
                }}
                disabled={hw.uploadingCode}
                className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-60 font-semibold text-left"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>{hw.uploadingCode ? 'Cargando en placa...' : 'Cargar código en IdeaBoard'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalInitialTab('code');
                  setModalOpen(true);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 font-semibold text-left"
              >
                Ver código CircuitPython (code.py)
              </button>
            </div>
          </div>
        </div>
      </div>

      <IdeaPlayCalibrateModal
        open={modalOpen}
        initialTab={modalInitialTab}
        onClose={() => setModalOpen(false)}
        usbConnected={hw.usbConnected}
        usbConnecting={hw.usbConnecting}
        usbError={hw.usbError}
        uploadingCode={hw.uploadingCode}
        uploadNotice={hw.uploadNotice}
        firmwareKind={hw.firmwareKind}
        onChangeFirmwareKind={hw.setFirmwareKind}
        telemetry={hw.telemetry}
        calibration={hw.calibration}
        matrixPreview={hw.matrixPreview}
        onConnectUsb={() => void hw.connectUsb()}
        onDisconnectUsb={() => void hw.disconnectUsb()}
        onUploadCode={() => void hw.uploadCodeToBoard()}
        onCalibrateCenter={hw.calibrateCenter}
        onChangeCalibration={hw.setCalibration}
        onChangeEnv={hw.updateEnvironmentTelemetry}
      />
    </div>
  );
};
