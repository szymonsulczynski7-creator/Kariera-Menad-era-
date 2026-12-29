import { Award, Trophy } from 'lucide-react';
import { getNation } from '../game/nations';
import type { IntlMedalCeremony } from '../game/types';
import { ConfettiOverlay } from './ConfettiOverlay';

interface MedalCeremonyModalProps {
  ceremony: IntlMedalCeremony;
  onClose: () => void;
}

export function MedalCeremonyModal({ ceremony, onClose }: MedalCeremonyModalProps) {
  const champ = getNation(ceremony.championCode);
  const runner = getNation(ceremony.runnerUpCode);
  const third = getNation(ceremony.thirdCode);

  const medalStyle =
    ceremony.medal === 'gold'
      ? { badge: 'ZŁOTY MEDAL', color: 'text-amber-300 border-amber-400/60 bg-amber-400/15' }
      : ceremony.medal === 'silver'
        ? { badge: 'SREBRNY MEDAL', color: 'text-slate-200 border-slate-300/60 bg-slate-300/15' }
        : { badge: 'BRĄZOWY MEDAL', color: 'text-orange-300 border-orange-400/60 bg-orange-400/15' };

  return (
    <>
      <ConfettiOverlay active />
      <div
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md grid place-items-center p-4 fc-fade-enter"
        role="dialog"
        aria-modal="true"
        aria-label="Gala wręczenia medali"
      >
        <div className="fc-sheet-enter w-full max-w-lg rounded-3xl bg-gradient-to-b from-[#1a2230] to-[#0A0D12] border border-amber-400/50 p-6 space-y-5 shadow-2xl text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-amber-400/15 border border-amber-400/60 grid place-items-center text-amber-300">
            <Trophy size={32} />
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase tabular-nums mx-auto text-[#A3E635]">
              <Award size={13} />
              Gala wręczenia medali · {ceremony.year}
            </div>
            <h2 className="font-display text-3xl text-[#f4f7f5] leading-tight">
              {ceremony.tournamentName}
            </h2>
            <div className={`inline-block px-3 py-0.5 rounded-lg border text-xs font-bold mt-1 ${medalStyle.color}`}>
              {medalStyle.badge}
            </div>
          </div>

          <p className="text-sm text-[#d5dde8] leading-relaxed">{ceremony.summary}</p>

          <div className="grid grid-cols-3 gap-2.5 text-xs pt-2">
            <div className="rounded-2xl bg-[#131822] border border-amber-400/40 p-3">
              <div className="text-[10px] font-bold text-amber-300 mb-1">1. ZŁOTO</div>
              <div className="text-2xl">{champ.flag}</div>
              <div className="font-semibold text-[#f4f7f5] truncate mt-1">{champ.name}</div>
            </div>
            <div className="rounded-2xl bg-[#131822] border border-slate-300/30 p-3">
              <div className="text-[10px] font-bold text-slate-300 mb-1">2. SREBRO</div>
              <div className="text-2xl">{runner.flag}</div>
              <div className="font-semibold text-[#f4f7f5] truncate mt-1">{runner.name}</div>
            </div>
            <div className="rounded-2xl bg-[#131822] border border-orange-400/30 p-3">
              <div className="text-[10px] font-bold text-orange-300 mb-1">3. BRĄZ</div>
              <div className="text-2xl">{third.flag}</div>
              <div className="font-semibold text-[#f4f7f5] truncate mt-1">{third.name}</div>
            </div>
          </div>

          {ceremony.topScorerName && (ceremony.topScorerGoals || 0) > 0 && (
            <div className="rounded-2xl bg-[#0A0D12]/80 border border-white/10 px-4 py-2.5 text-xs text-[#c7d1de]">
              Król strzelców kadry: <b className="text-[#A3E635]">{ceremony.topScorerName}</b> ({ceremony.topScorerGoals} goli)
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full h-12 rounded-2xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-display text-xl tracking-wide transition-colors"
          >
            Odbierz medal i kontynuuj
          </button>
        </div>
      </div>
    </>
  );
}
