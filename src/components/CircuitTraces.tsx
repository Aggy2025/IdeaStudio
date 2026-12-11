import React from 'react';

interface CircuitTracesProps {
  className?: string;
  variant?: 'banner' | 'card' | 'panel';
  opacityClass?: string;
}

export const CircuitTraces: React.FC<CircuitTracesProps> = ({
  className = 'pointer-events-none absolute inset-0 w-full h-full',
  variant = 'banner',
  opacityClass = 'text-sky-600/[0.08] dark:text-sky-400/[0.12]',
}) => {
  if (variant === 'card') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 200"
        preserveAspectRatio="none"
        className={`${className} ${opacityClass}`}
      >
        <path
          d="M0 20 H60 L80 40 H160 L180 20 H300 L320 40 H400"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <path
          d="M40 0 V30 L60 50 H140 L160 70 H240 L260 50 H360"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M100 120 H180 L200 140 H280 L300 120 H400"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M20 180 H90 L110 160 H210 L230 180 H350 L370 160 H400"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <circle cx="80" cy="40" r="2.5" fill="currentColor" />
        <circle cx="180" cy="20" r="2.5" fill="currentColor" />
        <circle cx="320" cy="40" r="2.5" fill="currentColor" />
        <circle cx="60" cy="50" r="2" fill="currentColor" />
        <circle cx="160" cy="70" r="2" fill="currentColor" />
        <circle cx="260" cy="50" r="2" fill="currentColor" />
        <circle cx="200" cy="140" r="2" fill="currentColor" />
        <circle cx="110" cy="160" r="2.5" fill="currentColor" />
        <circle cx="230" cy="180" r="2.5" fill="currentColor" />
        <circle cx="370" cy="160" r="2.5" fill="currentColor" />
      </svg>
    );
  }

  if (variant === 'panel') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 800 80"
        preserveAspectRatio="none"
        className={`${className} ${opacityClass}`}
      >
        <path
          d="M0 24 H120 L140 44 H320 L340 24 H540 L560 44 H720 L740 24 H800"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
        />
        <path
          d="M60 60 H220 L240 40 H420 L440 60 H620 L640 40 H780"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
        />
        <circle cx="140" cy="44" r="3" fill="currentColor" />
        <circle cx="340" cy="24" r="3" fill="currentColor" />
        <circle cx="560" cy="44" r="3" fill="currentColor" />
        <circle cx="740" cy="24" r="3" fill="currentColor" />
        <circle cx="240" cy="40" r="2.5" fill="currentColor" />
        <circle cx="440" cy="60" r="2.5" fill="currentColor" />
        <circle cx="640" cy="40" r="2.5" fill="currentColor" />
      </svg>
    );
  }

  // Default 'banner' variant (matching TopBar circuit simulation)
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 64"
      preserveAspectRatio="none"
      className={`${className} ${opacityClass}`}
    >
      <path
        d="M0 18 H180 L204 34 H410 L428 18 H680 L706 42 H950 L972 22 H1200"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M80 48 H280 L300 30 H520 L542 48 H820 L842 26 H1120"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <circle cx="204" cy="34" r="3" fill="currentColor" />
      <circle cx="428" cy="18" r="3" fill="currentColor" />
      <circle cx="706" cy="42" r="3" fill="currentColor" />
      <circle cx="972" cy="22" r="3" fill="currentColor" />
      <circle cx="300" cy="30" r="2.5" fill="currentColor" />
      <circle cx="542" cy="48" r="2.5" fill="currentColor" />
      <circle cx="842" cy="26" r="2.5" fill="currentColor" />
    </svg>
  );
};

export const CircuitAccentLine: React.FC<{
  position?: 'top' | 'bottom';
  className?: string;
}> = ({ position = 'bottom', className = '' }) => {
  const posClass = position === 'top' ? 'top-0' : 'bottom-0';
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 ${posClass} h-[2px] bg-gradient-to-r from-sky-500/80 via-cyan-400/60 to-indigo-500/80 ${className}`}
    />
  );
};
