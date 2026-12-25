import { useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeAlt: string;
  afterAlt: string;
  isIllustration?: boolean;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeAlt,
  afterAlt,
  isIllustration = false,
}: BeforeAfterSliderProps) {
  const [split, setSplit] = useState(50);

  return (
    <div className="space-y-1.5">
      <div className="relative h-44 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 select-none">
        {/* After image (base layer) */}
        <img
          src={afterUrl}
          alt={afterAlt}
          className="absolute inset-0 h-full w-full object-cover"
          draggable={false}
        />

        {/* Before image (clipped left layer) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <img
            src={beforeUrl}
            alt={beforeAlt}
            className="h-full w-full object-cover"
            draggable={false}
          />
        </div>

        {/* Vertical Divider Handle */}
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(15,23,42,0.5)]"
          style={{ left: `${split}%` }}
        >
          <div className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-navy-900 text-white shadow-md ring-2 ring-white">
            <MoveHorizontal className="h-3.5 w-3.5" />
          </div>
        </div>

        {/* Labels */}
        <span className="pointer-events-none absolute top-2 left-2 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-semibold text-white">
          Before
        </span>
        <span className="pointer-events-none absolute top-2 right-2 rounded-md bg-emerald-700/90 px-2 py-0.5 text-[10px] font-semibold text-white">
          After
        </span>

        {/* Accessible range control covering the photo */}
        <input
          type="range"
          min={0}
          max={100}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label="Compare before and after resolution image"
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
      <div className="flex items-center justify-between text-[10px] text-slate-500">
        <span>Drag slider to compare before / after evidence</span>
        {isIllustration && <span>Illustrative demo images</span>}
      </div>
    </div>
  );
}
