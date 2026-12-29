import { useState } from 'react';
import { POS_LABEL, formatMoney, playerValue } from '../game/data';
import { SELL_ON_OPTIONS, evaluateSellDemand } from '../game/transfers';
import type { CareerState, Player, SellDemand } from '../game/types';
import { BottomSheet } from './BottomSheet';
import { ClubBadge } from './ClubBadge';

interface SellNegotiationModalProps {
  state: CareerState;
  player: Player;
  windowOpen: boolean;
  onConfirmSale: (demand: SellDemand) => void;
  onClose: () => void;
}

export function SellNegotiationModal({
  state,
  player,
  windowOpen,
  onConfirmSale,
  onClose,
}: SellNegotiationModalProps) {
  const baseVal = playerValue(player);
  const owedSellOn = (state.sellOns || []).find(
    (s) => s.playerId === player.id && s.direction === 'pay'
  );

  const [demand, setDemand] = useState<SellDemand>({
    price: +(baseVal * 0.95).toFixed(1),
    buybackEnabled: false,
    buybackPrice: +(baseVal * 1.25).toFixed(1),
    sellOnPct: 0,
    bonusAppsAmount: 0,
    loanBack: false,
  });
  const [feedback, setFeedback] = useState('');

  const maxEstOffer = +(baseVal * 1.18 * (demand.loanBack ? 0.85 : 1)).toFixed(1);

  const netCash = owedSellOn
    ? +(demand.price * (1 - owedSellOn.pct / 100)).toFixed(1)
    : demand.price;

  const handlePropose = () => {
    const res = evaluateSellDemand(player, demand);
    setFeedback(res.message);
    if (res.accepted) {
      onConfirmSale(demand);
    }
  };

  return (
    <BottomSheet
      open
      onClose={onClose}
      maxWidthClass="sm:max-w-lg"
      ariaLabel={`Sprzedaż zawodnika: ${player.n}`}
      headerLeft={<ClubBadge id={state.club} custom={state.crest} size={36} />}
      subtitle="Negocjacje sprzedaży"
      title={`${player.n} (${POS_LABEL[player.p]} · OVR ${player.o})`}
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-xl bg-white/8 hover:bg-white/15 text-[#f4f7f5] text-sm font-medium"
          >
            Anuluj
          </button>
          <button
            type="button"
            disabled={!windowOpen}
            onClick={handlePropose}
            className="h-11 px-5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] disabled:opacity-35 text-[#0A0D12] text-sm font-bold"
          >
            Zaproponuj sprzedaż
          </button>
        </div>
      }
    >
      {!windowOpen && (
        <div className="rounded-2xl bg-[#2a1a1d] border border-amber-500/40 px-4 py-3 text-sm text-amber-100">
          Okno transferowe jest zamknięte. Finalizacja sprzedaży możliwa po otwarciu okna.
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-2xl bg-[#10261c] border border-[#A3E635]/60 px-4 py-3 text-sm text-[#e6f1fe]"
        >
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 bg-[#0A0D12]/70 border border-white/10 rounded-2xl p-3.5 text-center tabular-nums">
        <div>
          <div className="text-[11px] text-[#7b8799]">Wartość rynkowa</div>
          <div className="font-semibold text-sm text-[#f4f7f5] mt-0.5">
            {formatMoney(baseVal)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#7b8799]">Wpływ do budżetu</div>
          <div className="font-semibold text-sm text-emerald-400 mt-0.5">
            {formatMoney(netCash)}
          </div>
        </div>
      </div>

      {owedSellOn && (
        <p className="text-xs text-amber-300">
          Uwaga: poprzedni klub zachował {owedSellOn.pct}% z następnego transferu tego zawodnika.
        </p>
      )}

      <label className="block text-sm">
        <span className="text-xs text-[#9ca8ba] block mb-1">
          Żądana kwota gwarantowana (mln €)
          {demand.loanBack ? ` · maks. oferta ok. ${formatMoney(maxEstOffer)}` : ''}
        </span>
        <input
          type="number"
          step="0.5"
          min="0.1"
          value={demand.price}
          onChange={(e) =>
            setDemand({ ...demand, price: Math.max(0.1, Number(e.target.value)) })
          }
          className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5] tabular-nums"
        />
      </label>

      {/* Loan-Back (stay with us until end of season) */}
      <div className="rounded-2xl bg-[#0A0D12]/70 border border-white/10 p-3.5 space-y-1.5">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(demand.loanBack)}
            onChange={(e) => {
              const nextLB = e.target.checked;
              const nextPrice = nextLB
                ? Math.max(0.1, +(demand.price * 0.85).toFixed(1))
                : Math.max(0.1, +(demand.price / 0.85).toFixed(1));
              setDemand({
                ...demand,
                loanBack: nextLB,
                price: nextPrice,
              });
            }}
            className="w-4 h-4 mt-0.5 accent-[#A3E635] shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-[#f4f7f5]">
                Zostaw w naszym klubie na wypożyczeniu do końca sezonu
              </span>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-bold tabular-nums">
                -15%
              </span>
            </div>
            <p className="text-xs text-[#9ca8ba] mt-0.5 leading-snug">
              Gotówka wpływa do budżetu od razu, a zawodnik gra w naszym składzie do ostatniej kolejki i odchodzi po sezonie.
            </p>
          </div>
        </label>
      </div>

      {/* Buy-back clause */}
      <div className="rounded-2xl bg-[#0A0D12]/70 border border-white/10 p-3.5 space-y-2.5">
        <label className="flex items-center gap-2.5 cursor-pointer text-sm">
          <input
            type="checkbox"
            checked={demand.buybackEnabled}
            onChange={(e) =>
              setDemand({ ...demand, buybackEnabled: e.target.checked })
            }
            className="w-4 h-4 accent-[#A3E635]"
          />
          <span className="font-medium text-[#f4f7f5]">
            Klauzula pierwokupu (Buy-back) na 2 sezony
          </span>
        </label>
        {demand.buybackEnabled && (
          <label className="block text-xs">
            <span className="text-[#9ca8ba] block mb-1">Cena odkupu (mln €)</span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={demand.buybackPrice}
              onChange={(e) =>
                setDemand({ ...demand, buybackPrice: Math.max(0.5, Number(e.target.value)) })
              }
              className="w-full h-11 px-3 rounded-xl bg-[#131822] border border-white/10 text-base sm:text-sm text-[#f4f7f5] tabular-nums"
            />
          </label>
        )}
      </div>

      {/* Sell-on clause */}
      <div>
        <span className="text-xs text-[#9ca8ba] block mb-1.5">
          Procent z kolejnego transferu (dla Twojego klubu)
        </span>
        <div className="grid grid-cols-5 gap-1.5">
          {SELL_ON_OPTIONS.map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => setDemand({ ...demand, sellOnPct: pct })}
              className={`h-10 rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                demand.sellOnPct === pct
                  ? 'bg-[#A3E635] text-[#0A0D12]'
                  : 'bg-white/6 text-[#d5dde8] hover:bg-white/12'
              }`}
            >
              {pct}%
            </button>
          ))}
        </div>
      </div>

      {/* Bonus za występy */}
      <label className="block text-sm">
        <span className="text-xs text-[#9ca8ba] block mb-1">
          Bonus po 20 występach w nowym klubie (mln €)
        </span>
        <input
          type="number"
          step="0.5"
          min="0"
          value={demand.bonusAppsAmount}
          onChange={(e) =>
            setDemand({ ...demand, bonusAppsAmount: Math.max(0, Number(e.target.value)) })
          }
          className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5] tabular-nums"
        />
      </label>
    </BottomSheet>
  );
}
