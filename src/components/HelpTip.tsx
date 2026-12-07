import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';

import type { LangCode } from '../core/blockly/sumobotBlocks';

interface HelpTipProps {
  title: string;
  body: string;
  align?: 'left' | 'right' | 'center';
  placement?: 'top' | 'bottom';
  lang?: LangCode;
}

export const HelpTip: React.FC<HelpTipProps> = ({
  title,
  body,
  align = 'center',
  placement = 'top',
  lang = 'es',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const alignClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  const placementClass =
    placement === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2';

  return (
    <span ref={rootRef} className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={lang === 'es' ? `Ayuda sobre ${title}` : `Help about ${title}`}
        aria-expanded={open}
        title={title}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:text-slate-500 dark:hover:text-sky-400 dark:hover:bg-sky-950/60 transition-colors"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={title}
          className={`absolute ${placementClass} ${alignClass} z-50 w-64 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-lg dark:border-slate-700 dark:bg-slate-900`}
        >
          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
            {title}
          </div>
          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 mt-1">
            {body}
          </p>
        </div>
      )}
    </span>
  );
};
