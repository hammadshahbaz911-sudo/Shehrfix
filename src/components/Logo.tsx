import { useId } from 'react';

interface LogoProps {
  compact?: boolean;
  size?: 'sm' | 'md' | 'lg';
  theme?: 'dark' | 'light';
}

export function Logo({ compact = false, size = 'md', theme = 'dark' }: LogoProps) {
  const uid = useId().replace(/:/g, '');
  const pinGradId = `sf-pin-${uid}`;
  const bgGradId = `sf-bg-${uid}`;
  const glowId = `sf-glow-${uid}`;

  const iconSizeClass =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-9 w-9';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`relative shrink-0 overflow-hidden rounded-xl shadow-md ring-1 ring-white/15 ${iconSizeClass}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 44 44" className="h-full w-full" fill="none">
          <defs>
            <linearGradient id={bgGradId} x1="4" y1="2" x2="40" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0f2942" />
              <stop offset="100%" stopColor="#081221" />
            </linearGradient>
            <linearGradient id={pinGradId} x1="12" y1="7" x2="32" y2="35" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="55%" stopColor="#0d9488" />
              <stop offset="100%" stopColor="#0f766e" />
            </linearGradient>
            <radialGradient id={glowId} cx="50%" cy="22%" r="60%">
              <stop offset="0%" stopColor="#5eead4" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#5eead4" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Midnight navy squircle canvas */}
          <rect width="44" height="44" rx="11" fill={`url(#${bgGradId})`} />
          <rect width="44" height="44" rx="11" fill={`url(#${glowId})`} />

          {/* Subtle stylized city-block grid lines */}
          <path
            d="M8 29H36M8 35H36M14 23V40M30 23V40"
            stroke="#38bdf8"
            strokeOpacity="0.14"
            strokeWidth="1"
            strokeLinecap="round"
          />

          {/* Base grounding pulse ring */}
          <ellipse cx="22" cy="35.5" rx="7.5" ry="2.2" fill="#2dd4bf" fillOpacity="0.28" />

          {/* Sculpted map-pin / city-shield silhouette */}
          <path
            d="M22 6.5C15.65 6.5 10.5 11.65 10.5 18C10.5 25.4 20.1 33.4 21.35 34.42C21.73 34.73 22.27 34.73 22.65 34.42C23.9 33.4 33.5 25.4 33.5 18C33.5 11.65 28.35 6.5 22 6.5Z"
            fill={`url(#${pinGradId})`}
          />

          {/* Crisp inner circular city lens */}
          <circle cx="22" cy="17.8" r="7.2" fill="#0b182b" fillOpacity="0.92" />

          {/* Subtle architectural city block bars behind check */}
          <path
            d="M17.5 20.5V18.2M26.5 20.5V16.8"
            stroke="#5eead4"
            strokeOpacity="0.28"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Verified action checkmark */}
          <path
            d="M18.3 17.9L20.9 20.5L26 15.1"
            stroke="#f0fdfa"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {!compact && (
        <div className="leading-none">
          <div className="flex items-center gap-1">
            <span
              className={`text-[16px] font-extrabold tracking-tight ${
                theme === 'dark' ? 'text-white' : 'text-slate-900'
              }`}
            >
              Shehr<span className="text-teal-400">Fix</span>
            </span>
            <span
              className="mt-1 h-1.5 w-1.5 rounded-full bg-teal-400"
              aria-hidden="true"
            />
          </div>
          <span
            className={`mt-1 block text-[9.5px] font-semibold tracking-[0.14em] uppercase ${
              theme === 'dark' ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            Karachi Civic Ops
          </span>
        </div>
      )}
    </div>
  );
}
