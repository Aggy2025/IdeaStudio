import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Radio, RotateCcw, Zap } from 'lucide-react';
import type { IdeaPlayGameId } from '../../core/ideaplay/ideaPlayEngine';

interface IdeaPlayVirtualPadProps {
  gameId: IdeaPlayGameId;
  onAxesChange: (x: number, y: number) => void;
  onButtonChange: (btn: 'a' | 'b' | 'c', pressed: boolean) => void;
  onSimulateSonar?: (active: boolean) => void;
}

type DpadDir = 'up' | 'down' | 'left' | 'right';

export const IdeaPlayVirtualPad: React.FC<IdeaPlayVirtualPadProps> = ({
  gameId,
  onAxesChange,
  onButtonChange,
  onSimulateSonar,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);

  // Sumobot D-Pad state
  const [dirs, setDirs] = useState<Record<DpadDir, boolean>>({
    up: false,
    down: false,
    left: false,
    right: false,
  });
  const dirsRef = useRef<Record<DpadDir, boolean>>({
    up: false,
    down: false,
    left: false,
    right: false,
  });
  const [sonarHeld, setSonarHeld] = useState(false);

  // Reset axes/buttons cleanly when switching games or unmounting
  useEffect(() => {
    return () => {
      onAxesChange(0, 0);
      onButtonChange('a', false);
      onButtonChange('b', false);
      onButtonChange('c', false);
      onSimulateSonar?.(false);
    };
  }, [gameId, onAxesChange, onButtonChange, onSimulateSonar]);

  const setDirection = (dir: DpadDir, pressed: boolean) => {
    if (dirsRef.current[dir] === pressed) return;
    const next = { ...dirsRef.current, [dir]: pressed };
    dirsRef.current = next;
    setDirs(next);
    const x = (next.right ? 1 : 0) - (next.left ? 1 : 0);
    const y = (next.down ? 1 : 0) - (next.up ? 1 : 0);
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      onAxesChange(Number((x / mag).toFixed(2)), Number((y / mag).toFixed(2)));
    } else {
      onAxesChange(x, y);
    }
  };

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const scale = dist > maxR && dist > 0 ? maxR / dist : 1;
    const nx = (dx * scale) / maxR;
    const ny = (dy * scale) / maxR;
    setKnob({ x: dx * scale, y: dy * scale });
    onAxesChange(Number(nx.toFixed(2)), Number(ny.toFixed(2)));
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onAxesChange(0, 0);
  };

  if (gameId === 'sumo') {
    const dpadBtnCls = (active: boolean) =>
      `w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center transition-colors select-none touch-none ${
        active
          ? 'bg-orange-500 border-orange-300 text-slate-950 shadow-md shadow-orange-500/30'
          : 'bg-slate-800 hover:bg-slate-700 border-white/15 text-slate-200'
      }`;

    return (
      <div
        data-testid="ideaplay-virtual-pad"
        data-pad-variant="sumo"
        className="select-none touch-none px-3 sm:px-8 py-2.5 sm:py-3 bg-[#090f1a] border-t border-orange-500/25 flex items-center justify-between gap-2.5 sm:gap-4"
      >
        {/* Sumobot Cruceta (D-Pad) */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            aria-label="Cruceta direccional Sumobot"
            className="grid grid-cols-3 gap-1 sm:gap-1.5 p-1.5 sm:p-2 rounded-2xl bg-slate-900/95 border border-white/10 shadow-inner"
          >
            <div />
            <button
              type="button"
              aria-label="Avanzar Sumobot"
              data-testid="sumo-pad-up"
              onPointerDown={() => setDirection('up', true)}
              onPointerUp={() => setDirection('up', false)}
              onPointerLeave={() => setDirection('up', false)}
              onPointerCancel={() => setDirection('up', false)}
              className={dpadBtnCls(dirs.up)}
            >
              <ArrowUp className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <div />

            <button
              type="button"
              aria-label="Girar izquierda Sumobot"
              data-testid="sumo-pad-left"
              onPointerDown={() => setDirection('left', true)}
              onPointerUp={() => setDirection('left', false)}
              onPointerLeave={() => setDirection('left', false)}
              onPointerCancel={() => setDirection('left', false)}
              className={dpadBtnCls(dirs.left)}
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-slate-950 border border-white/10 flex items-center justify-center">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500/80" />
            </div>
            <button
              type="button"
              aria-label="Girar derecha Sumobot"
              data-testid="sumo-pad-right"
              onPointerDown={() => setDirection('right', true)}
              onPointerUp={() => setDirection('right', false)}
              onPointerLeave={() => setDirection('right', false)}
              onPointerCancel={() => setDirection('right', false)}
              className={dpadBtnCls(dirs.right)}
            >
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <div />
            <button
              type="button"
              aria-label="Retroceder Sumobot"
              data-testid="sumo-pad-down"
              onPointerDown={() => setDirection('down', true)}
              onPointerUp={() => setDirection('down', false)}
              onPointerLeave={() => setDirection('down', false)}
              onPointerCancel={() => setDirection('down', false)}
              className={dpadBtnCls(dirs.down)}
            >
              <ArrowDown className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <div />
          </div>

          <div className="hidden md:flex flex-col gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
              Pad Táctico Sumobot
            </span>
            <button
              type="button"
              data-testid="sumo-pad-sonar-sim"
              onPointerDown={() => {
                setSonarHeld(true);
                onSimulateSonar?.(true);
              }}
              onPointerUp={() => {
                setSonarHeld(false);
                onSimulateSonar?.(false);
              }}
              onPointerLeave={() => {
                setSonarHeld(false);
                onSimulateSonar?.(false);
              }}
              onPointerCancel={() => {
                setSonarHeld(false);
                onSimulateSonar?.(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                sonarHeld
                  ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                  : 'bg-slate-900 border-cyan-500/35 text-cyan-300 hover:bg-slate-800'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Sonar HC-SR04</span>
            </button>
          </div>
        </div>

        {/* IdeaBoard BOOT + Sumobot Combat Actions */}
        <div className="flex flex-col items-end gap-1.5">
          <button
            type="button"
            data-testid="sumo-pad-sonar-sim-mobile"
            onPointerDown={() => {
              setSonarHeld(true);
              onSimulateSonar?.(true);
            }}
            onPointerUp={() => {
              setSonarHeld(false);
              onSimulateSonar?.(false);
            }}
            onPointerLeave={() => {
              setSonarHeld(false);
              onSimulateSonar?.(false);
            }}
            onPointerCancel={() => {
              setSonarHeld(false);
              onSimulateSonar?.(false);
            }}
            className={`md:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[10px] font-semibold transition-colors ${
              sonarHeld
                ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                : 'bg-slate-900 border-cyan-500/35 text-cyan-300 hover:bg-slate-800'
            }`}
          >
            <Radio className="w-3 h-3" />
            <span>Sonar HC-SR04</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              data-testid="sumo-pad-boot"
              onPointerDown={() => onButtonChange('a', true)}
              onPointerUp={() => onButtonChange('a', false)}
              onPointerLeave={() => onButtonChange('a', false)}
              onPointerCancel={() => onButtonChange('a', false)}
              className="h-12 sm:h-14 px-3 sm:px-4 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold shadow-lg shadow-orange-500/20 active:scale-95 transition-transform flex flex-col items-center justify-center leading-tight"
            >
              <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs">
                <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current" />
                <span>BOOT</span>
              </span>
              <span className="text-[9px] sm:text-[10px] font-bold opacity-80">Embiste</span>
            </button>

            <button
              type="button"
              data-testid="sumo-pad-dodge"
              onPointerDown={() => onButtonChange('b', true)}
              onPointerUp={() => onButtonChange('b', false)}
              onPointerLeave={() => onButtonChange('b', false)}
              onPointerCancel={() => onButtonChange('b', false)}
              className="h-12 sm:h-14 px-2.5 sm:px-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold shadow-lg active:scale-95 transition-transform flex flex-col items-center justify-center leading-tight"
            >
              <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs">
                <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>180°</span>
              </span>
              <span className="text-[9px] sm:text-[10px] font-bold opacity-80">Esquive</span>
            </button>

            <button
              type="button"
              data-testid="sumo-pad-pulse"
              onPointerDown={() => onButtonChange('c', true)}
              onPointerUp={() => onButtonChange('c', false)}
              onPointerLeave={() => onButtonChange('c', false)}
              onPointerCancel={() => onButtonChange('c', false)}
              className="h-12 sm:h-14 px-2.5 sm:px-3.5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-extrabold shadow-lg active:scale-95 transition-transform flex flex-col items-center justify-center leading-tight"
            >
              <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs">
                <Radio className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>PULSO</span>
              </span>
              <span className="text-[9px] sm:text-[10px] font-semibold opacity-85">Radar</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="ideaplay-virtual-pad"
      data-pad-variant="ideasense"
      className="select-none touch-none px-4 py-3 bg-slate-950/95 border-t border-white/10 flex items-center justify-between gap-4"
    >
      {/* Analog stick for IdeaSense games */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          activePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        className="relative w-24 h-24 rounded-full bg-slate-900 border-2 border-sky-500/40 flex items-center justify-center shadow-inner cursor-grab active:cursor-grabbing"
      >
        <div
          className="w-10 h-10 rounded-full bg-sky-500/80 border border-white/40 shadow-md pointer-events-none"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* IdeaSense Arcade Buttons A / B / C */}
      <div className="flex items-center gap-2.5">
        {(
          [
            { id: 'a', label: 'A', cls: 'bg-amber-500 hover:bg-amber-400 text-slate-950' },
            { id: 'b', label: 'B', cls: 'bg-sky-500 hover:bg-sky-400 text-slate-950' },
            { id: 'c', label: 'C', cls: 'bg-violet-500 hover:bg-violet-400 text-white' },
          ] as const
        ).map((btn) => (
          <button
            key={btn.id}
            type="button"
            onPointerDown={() => onButtonChange(btn.id, true)}
            onPointerUp={() => onButtonChange(btn.id, false)}
            onPointerLeave={() => onButtonChange(btn.id, false)}
            onPointerCancel={() => onButtonChange(btn.id, false)}
            className={`w-12 h-12 rounded-full font-extrabold text-sm shadow-lg active:scale-95 transition-transform ${btn.cls}`}
          >
            {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
};
