import { useMemo, useState } from 'react';
import { CalendarPlus, Home, Plane, X } from 'lucide-react';
import { describeFriendlyReward, getFriendlyCandidates } from '../game/intl_cycle';
import type { NationalTeamDef } from '../game/types';

interface FriendlyModalProps {
  nationCode: string;
  onSchedule: (oppCode: string, venue: 'home' | 'away') => void;
  onClose: () => void;
}

const TIER_META = {
  top: { label: 'Światowa czołówka', hint: 'Rep. 84+ · Największy wzrost reputacji i zgrania' },
  mid: { label: 'Średniacy', hint: 'Rep. 76–83 · Zbalansowany sprawdzian kadry' },
  low: { label: 'Słabsi rywale', hint: 'Rep. <76 · Szybki wzrost morale po wygranej' },
} as const;

export function FriendlyModal({ nationCode, onSchedule, onClose }: FriendlyModalProps) {
  const [tier, setTier] = useState<'top' | 'mid' | 'low'>('top');
  const [venue, setVenue] = useState<'home' | 'away'>('home');
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  const pools = useMemo(() => getFriendlyCandidates(nationCode), [nationCode]);
  const list: NationalTeamDef[] = pools[tier];
  const activeOpp = selectedCode && list.some((n) => n.code === selectedCode)
    ? selectedCode
    : list[0]?.code || null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Umów mecz towarzyski"
    >
      <div className="w-full max-w-2xl bg-[#12161e] border border-[#262e3d] rounded-xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-[#262e3d] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarPlus size={20} className="text-[#39ff88]" />
            <div>
              <h3 className="font-display text-2xl text-[#f4f7f5] leading-none">
                Umów mecz towarzyski
              </h3>
              <p className="text-xs text-[#a9b4c4] mt-0.5">
                Wybierz klasę rywala oraz miejsce rozegrania sparingu.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Zamknij"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] grid place-items-center text-[#d5dde8]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Venue toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0d1118] border border-[#262e3d] rounded-lg p-3">
            <span className="text-xs text-[#a9b4c4] font-medium">Miejsce meczu:</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setVenue('home')}
                className={`h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  venue === 'home'
                    ? 'bg-[#39ff88] text-[#07110b]'
                    : 'bg-[#1d2432] text-[#d5dde8] hover:bg-[#263042]'
                }`}
              >
                <Home size={14} />
                Dom (+2 OVR)
              </button>
              <button
                type="button"
                onClick={() => setVenue('away')}
                className={`h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  venue === 'away'
                    ? 'bg-[#39ff88] text-[#07110b]'
                    : 'bg-[#1d2432] text-[#d5dde8] hover:bg-[#263042]'
                }`}
              >
                <Plane size={14} />
                Wyjazd
              </button>
            </div>
          </div>

          {/* Tier tabs */}
          <div className="grid grid-cols-3 gap-2">
            {(['top', 'mid', 'low'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setTier(k);
                  setSelectedCode(null);
                }}
                className={`px-3 py-2.5 rounded-lg border text-left transition-colors ${
                  tier === k
                    ? 'bg-[#17261f] border-[#39ff88] text-[#f4f7f5]'
                    : 'bg-[#0d1118] border-[#262e3d] text-[#a9b4c4] hover:border-[#3a465c]'
                }`}
              >
                <div className="text-xs font-bold">{TIER_META[k].label}</div>
                <div className="text-[10px] opacity-80 mt-0.5 tabular-nums">{pools[k].length} kadr</div>
              </button>
            ))}
          </div>

          <p className="text-xs text-[#39ff88] bg-[#102419] border border-[#39ff88]/30 rounded-lg px-3 py-2">
            {describeFriendlyReward(tier)}
          </p>

          {/* Opponent grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[260px] overflow-y-auto pr-1">
            {list.map((n) => {
              const selected = activeOpp === n.code;
              return (
                <button
                  key={n.code}
                  type="button"
                  onClick={() => setSelectedCode(n.code)}
                  className={`rounded-lg px-3 py-2.5 border text-left flex items-center gap-2.5 transition-colors ${
                    selected
                      ? 'bg-[#17261f] border-[#39ff88] text-[#f4f7f5]'
                      : 'bg-[#0d1118] border-[#262e3d] text-[#d5dde8] hover:border-[#3a465c]'
                  }`}
                >
                  <span className="text-2xl shrink-0">{n.flag}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{n.name}</div>
                    <div className="text-[10px] text-[#8793a6] tabular-nums">
                      {n.confed} · Rep. {n.reputation}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#262e3d] flex items-center justify-end gap-2.5 bg-[#0d1118]">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] text-xs font-semibold text-[#d5dde8]"
          >
            Anuluj
          </button>
          <button
            type="button"
            disabled={!activeOpp}
            onClick={() => activeOpp && onSchedule(activeOpp, venue)}
            className="h-10 px-5 rounded-lg bg-[#39ff88] hover:bg-[#5cff9d] disabled:opacity-40 text-[#07110b] text-xs font-bold"
          >
            Zatwierdź sparing
          </button>
        </div>
      </div>
    </div>
  );
}
