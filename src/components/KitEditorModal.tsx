import { useState } from 'react';
import { RotateCcw, Shirt, X } from 'lucide-react';
import { CLUBS } from '../game/data';
import {
  KIT_COLOR_PRESETS,
  KIT_PATTERN_LABELS,
  defaultKitsForClub,
} from '../game/kits';
import type { CareerState, ClubKits, KitConfig, KitPattern } from '../game/types';

interface KitEditorModalProps {
  state: CareerState;
  onSave: (kits: ClubKits) => void;
  onClose: () => void;
}

const SLOT_LABELS: Array<{ key: keyof ClubKits; label: string }> = [
  { key: 'home', label: 'Domowy' },
  { key: 'away', label: 'Wyjazdowy' },
  { key: 'third', label: 'Trzeci' },
];

export function KitPreviewSvg({ kit, size = 148 }: { kit: KitConfig; size?: number }) {
  const clipId = `kit_shirt_${kit.pattern}_${kit.primary.replace('#', '')}_${kit.secondary.replace('#', '')}`;
  return (
    <svg
      width={size}
      height={size * 1.12}
      viewBox="0 0 120 134"
      className="drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)]"
      role="img"
      aria-label={`Podgląd stroju (${KIT_PATTERN_LABELS[kit.pattern]})`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M34 10 L14 26 L22 46 L34 39 L34 86 L86 86 L86 39 L98 46 L106 26 L86 10 L72 16 Q60 25 48 16 Z" />
        </clipPath>
      </defs>

      {/* Shirt base + pattern */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="120" height="92" fill={kit.primary} />
        {kit.pattern === 'stripes' && (
          <>
            <rect x="38" y="0" width="9" height="92" fill={kit.secondary} />
            <rect x="55.5" y="0" width="9" height="92" fill={kit.secondary} />
            <rect x="73" y="0" width="9" height="92" fill={kit.secondary} />
          </>
        )}
        {kit.pattern === 'hoops' && (
          <>
            <rect x="0" y="28" width="120" height="10" fill={kit.secondary} />
            <rect x="0" y="48" width="120" height="10" fill={kit.secondary} />
            <rect x="0" y="68" width="120" height="10" fill={kit.secondary} />
          </>
        )}
        {kit.pattern === 'halves' && (
          <rect x="60" y="0" width="60" height="92" fill={kit.secondary} />
        )}
        {/* Sleeve cuffs */}
        <path d="M14 26 L22 46 L26 44 L18 24 Z" fill={kit.secondary} opacity="0.85" />
        <path d="M106 26 L98 46 L94 44 L102 24 Z" fill={kit.secondary} opacity="0.85" />
      </g>

      {/* Shirt outline + collar */}
      <path
        d="M34 10 L14 26 L22 46 L34 39 L34 86 L86 86 L86 39 L98 46 L106 26 L86 10 L72 16 Q60 25 48 16 Z"
        fill="none"
        stroke="rgba(255,255,255,0.4)"
        strokeWidth="2"
      />
      <path
        d="M48 16 Q60 27 72 16"
        fill="none"
        stroke={kit.secondary}
        strokeWidth="4"
      />

      {/* Crest dot & chest number */}
      <circle cx="71" cy="34" r="4.5" fill={kit.secondary} stroke="#ffffff" strokeWidth="1.2" />
      <text
        x="60"
        y="65"
        textAnchor="middle"
        fontSize="26"
        fontWeight="800"
        fill="#ffffff"
        stroke="rgba(9,12,16,0.75)"
        strokeWidth="3.5"
        paintOrder="stroke"
        style={{ fontFamily: 'Barlow Condensed, Barlow, sans-serif' }}
      >
        10
      </text>

      {/* Shorts */}
      <path
        d="M35 91 L85 91 L90 124 L65 124 L60 107 L55 124 L30 124 Z"
        fill={kit.shorts}
        stroke="rgba(255,255,255,0.35)"
        strokeWidth="1.8"
      />
      <rect x="35" y="91" width="50" height="5" fill={kit.secondary} opacity="0.6" />
    </svg>
  );
}

export function KitEditorModal({ state, onSave, onClose }: KitEditorModalProps) {
  const club = CLUBS[state.club];
  const initial: ClubKits = state.kits || defaultKitsForClub(club);
  const [kits, setKits] = useState<ClubKits>(() => structuredClone(initial));
  const [slot, setSlot] = useState<keyof ClubKits>('home');

  const current = kits[slot];

  const updateCurrent = (patch: Partial<KitConfig>) => {
    setKits((prev) => ({
      ...prev,
      [slot]: { ...prev[slot], ...patch },
    }));
  };

  const resetDefaults = () => {
    setKits(defaultKitsForClub(club));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05070a]/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Kreator strojów klubowych"
    >
      <div className="w-full max-w-2xl bg-[#12161e] border border-[#262e3d] rounded-xl overflow-hidden shadow-2xl my-auto">
        <div className="px-5 py-4 border-b border-[#262e3d] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shirt size={20} className="text-[#39ff88] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-2xl text-[#f4f7f5] leading-none truncate">
                Kreator 3 kompletów strojów
              </h2>
              <p className="text-xs text-[#a9b4c4] mt-0.5 truncate">
                {club.name} — automatyczny dobór przed meczem przy konflikcie barw
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="w-9 h-9 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] grid place-items-center text-[#c7d1de]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Kit slot tabs */}
          <div className="grid grid-cols-3 gap-2">
            {SLOT_LABELS.map(({ key, label }) => {
              const active = slot === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSlot(key)}
                  className={`h-11 px-3 rounded-lg border text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                    active
                      ? 'bg-[#17261f] border-[#39ff88] text-[#f4f7f5]'
                      : 'bg-[#0d1118] border-[#262e3d] text-[#a9b4c4] hover:text-white'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-white/50 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${kits[key].primary} 50%, ${kits[key].secondary} 50%)`,
                    }}
                  />
                  {label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            {/* Live Preview */}
            <div className="md:col-span-5 rounded-xl bg-gradient-to-b from-[#17202d] to-[#0d121a] border border-[#262e3d] py-6 flex flex-col items-center justify-center gap-2">
              <KitPreviewSvg kit={current} size={150} />
              <div className="text-xs text-[#a9b4c4]">
                {SLOT_LABELS.find((x) => x.key === slot)?.label} ·{' '}
                <b className="text-[#f4f7f5]">{KIT_PATTERN_LABELS[current.pattern]}</b>
              </div>
            </div>

            {/* Controls */}
            <div className="md:col-span-7 space-y-4">
              <div>
                <div className="text-xs font-semibold text-[#c7d1de] mb-2">Wzór koszulki</div>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(KIT_PATTERN_LABELS) as KitPattern[]).map((pat) => (
                    <button
                      key={pat}
                      type="button"
                      onClick={() => updateCurrent({ pattern: pat })}
                      className={`h-9 px-3 rounded-lg text-xs font-semibold transition-colors ${
                        current.pattern === pat
                          ? 'bg-[#39ff88] text-[#07110b]'
                          : 'bg-[#1d2432] text-[#d5dde8] hover:bg-[#263042]'
                      }`}
                    >
                      {KIT_PATTERN_LABELS[pat]}
                    </button>
                  ))}
                </div>
              </div>

              {(
                [
                  ['primary', 'Kolor główny koszulki'],
                  ['secondary', 'Kolor drugi / wzór'],
                  ['shorts', 'Kolor spodenek'],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#c7d1de]">{label}</span>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <span className="text-[11px] text-[#8793a6] uppercase tabular-nums">
                        {current[field]}
                      </span>
                      <input
                        type="color"
                        aria-label={label}
                        value={current[field]}
                        onChange={(e) => updateCurrent({ [field]: e.target.value })}
                        className="w-7 h-7 rounded border border-[#2f384a] bg-transparent cursor-pointer"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {KIT_COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`${label} ${hex}`}
                        onClick={() => updateCurrent({ [field]: hex })}
                        className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${
                          current[field].toLowerCase() === hex.toLowerCase()
                            ? 'border-[#39ff88] scale-110'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] border-t border-[#262e3d] bg-[#0e1218] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={resetDefaults}
            className="h-10 px-3.5 rounded-lg bg-[#1d2432] hover:bg-[#263042] text-xs font-semibold text-[#c7d1de] flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw size={14} />
            Przywróć domyślne
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg bg-[#1d2432] hover:bg-[#263042] text-sm font-medium text-[#f4f7f5]"
            >
              Anuluj
            </button>
            <button
              type="button"
              onClick={() => onSave(kits)}
              className="h-10 px-5 rounded-lg bg-[#39ff88] hover:bg-[#5cff9d] text-[#07110b] text-sm font-bold"
            >
              Zapisz stroje
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
