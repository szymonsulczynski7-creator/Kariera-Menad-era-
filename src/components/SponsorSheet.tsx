import { Award, ShieldCheck, Sparkles } from 'lucide-react';
import { CLUBS, formatMoney, formatSeason } from '../game/data';
import type { CareerState, SponsorOffer } from '../game/types';
import { BottomSheet } from './BottomSheet';

interface SponsorSheetProps {
  open: boolean;
  state: CareerState;
  offers: SponsorOffer[];
  onSelect: (offer: SponsorOffer) => void;
  onClose: () => void;
}

export function SponsorSheet({
  open,
  state,
  offers,
  onSelect,
  onClose,
}: SponsorSheetProps) {
  const club = CLUBS[state.club];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      maxWidthClass="sm:max-w-2xl"
      ariaLabel="Sponsor główny na koszulki"
      subtitle={`${club?.name || ''} · Sezon ${formatSeason(state.season)}`}
      title="Wybierz sponsora głównego"
    >
      <p className="text-xs text-[#9ca8ba] leading-relaxed">
        Przed startem rozgrywek podpisz kontrakt z jednym z trzech partnerów na koszulki meczowe.
      </p>

      <div className="space-y-3">
        {offers.map((offer) => {
          const Icon =
            offer.type === 'safe'
              ? ShieldCheck
              : offer.type === 'bonus'
                ? Award
                : Sparkles;
          const accent =
            offer.type === 'safe'
              ? 'text-emerald-400 border-emerald-400/35'
              : offer.type === 'bonus'
                ? 'text-[#A3E635] border-[#A3E635]/40'
                : 'text-sky-400 border-sky-400/35';

          return (
            <div
              key={offer.id}
              className={`rounded-2xl bg-[#0A0D12]/80 border p-4 space-y-3 ${accent.split(' ')[1]}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-white/6 grid place-items-center shrink-0">
                    <Icon size={20} className={accent.split(' ')[0]} />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-2xl text-[#f4f7f5] leading-none">
                      {offer.name}
                    </div>
                    <div className="text-xs text-[#9ca8ba] mt-1">{offer.tagline}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelect(offer)}
                  className="h-11 px-4 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-xs font-bold whitespace-nowrap shrink-0"
                >
                  Podpisz umowę
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs tabular-nums">
                <div>
                  <div className="text-[#7b8799]">Wpłata z góry</div>
                  <div className="font-semibold text-[#f4f7f5] mt-0.5">
                    {formatMoney(offer.upfront)}
                  </div>
                </div>
                <div>
                  <div className="text-[#7b8799]">
                    {offer.type === 'youth' ? 'Za występ U-21' : 'Premia za wygraną'}
                  </div>
                  <div className="font-semibold text-[#A3E635] mt-0.5">
                    {offer.type === 'youth'
                      ? `+${formatMoney(offer.youthAppBonus)} / gracz`
                      : `+${formatMoney(offer.winBonus)}`}
                  </div>
                </div>
                <div>
                  <div className="text-[#7b8799]">Premia za tytuł</div>
                  <div className="font-semibold text-emerald-400 mt-0.5">
                    +{formatMoney(offer.titleBonus)}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </BottomSheet>
  );
}
