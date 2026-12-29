import { Flame, Home, TrendingDown } from 'lucide-react';
import { getClubMomentum, getPlayerFormMod } from '../game/form';
import type { CareerState, Player } from '../game/types';

interface FormArrowBadgeProps {
  p: Player;
  compact?: boolean;
}

export function FormArrowBadge({ p, compact = false }: FormArrowBadgeProps) {
  const mod = getPlayerFormMod(p);
  if (mod === 0) {
    if (compact) return null;
    return (
      <span
        title="Stabilna forma (0 OVR)"
        className="text-[10px] font-medium text-[#7b8799] tabular-nums leading-none"
      >
        → 0
      </span>
    );
  }
  const up = mod > 0;
  const text = `${up ? '↑' : '↓'}${compact ? '' : ' '}${up ? `+${mod}` : `${mod}`}`;
  return (
    <span
      title={`Forma: ${up ? `+${mod}` : mod} do efektywnego OVR`}
      className={`font-semibold tabular-nums leading-none ${
        compact ? 'text-[9px]' : 'text-[11px]'
      } ${up ? 'text-[#39ff88]' : 'text-red-400'}`}
    >
      {text}
    </span>
  );
}

interface MomentumBadgeProps {
  state: CareerState;
  clubId: string;
  isHome?: boolean;
  align?: 'left' | 'center' | 'right';
}

export function MomentumBadge({
  state,
  clubId,
  isHome = false,
  align = 'center',
}: MomentumBadgeProps) {
  const mom = getClubMomentum(state, clubId);
  if (!mom.status && !isHome) return null;

  const justify =
    align === 'left'
      ? 'justify-start'
      : align === 'right'
        ? 'justify-end'
        : 'justify-center';

  return (
    <div className={`flex flex-wrap items-center gap-1.5 mt-1 ${justify}`}>
      {mom.status === 'hot' && (
        <span
          title={`Seria wyników daje +${mom.bonus} OVR całej drużynie`}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#10261b] border border-[#39ff88]/50 text-[#39ff88] text-[10px] font-semibold tabular-nums whitespace-nowrap"
        >
          <Flame size={11} />
          Na fali +{mom.bonus}
        </span>
      )}
      {mom.status === 'crisis' && (
        <span
          title={`Seria porażek obniża OVR całej drużyny o ${mom.bonus}`}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#2d1619] border border-red-500/50 text-red-400 text-[10px] font-semibold tabular-nums whitespace-nowrap"
        >
          <TrendingDown size={11} />
          Kryzys {mom.bonus}
        </span>
      )}
      {isHome && (
        <span
          title="Atut własnego boiska: +2 do efektywnego OVR"
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#192130] border border-sky-400/40 text-sky-300 text-[10px] font-semibold tabular-nums whitespace-nowrap"
        >
          <Home size={10} />
          Dom +2
        </span>
      )}
    </div>
  );
}
