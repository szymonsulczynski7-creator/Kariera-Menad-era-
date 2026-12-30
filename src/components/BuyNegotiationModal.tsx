import { useState } from 'react';
import { CLUBS, POS_LABEL, formatMoney, playerValue } from '../game/data';
import { totalWages } from '../game/engine';
import {
  BONUS_TYPE_LABEL,
  SELL_ON_OPTIONS,
  SQUAD_ROLE_LABEL,
  evaluateAgentOffer,
  evaluateBuyOffer,
  expectedContract,
  getBuyAskPrice,
  getClubAskPrice,
  getLoanBackDiscountPct,
} from '../game/transfers';
import type {
  CareerState,
  ContractOffer,
  Player,
  SquadRole,
  TransferOffer,
} from '../game/types';
import { BottomSheet } from './BottomSheet';
import { ClubBadge } from './ClubBadge';

interface BuyNegotiationModalProps {
  state: CareerState;
  target: Player;
  sellerClubId: string | 'free';
  windowOpen: boolean;
  initialMode?: 'negotiate' | 'clause' | 'expiring';
  onAttemptFailed: (playerId: number) => void;
  onComplete: (
    offer: TransferOffer | null,
    contract: ContractOffer
  ) => void;
  onClose: () => void;
}

export function BuyNegotiationModal({
  state,
  target,
  sellerClubId,
  windowOpen,
  initialMode = 'negotiate',
  onAttemptFailed,
  onComplete,
  onClose,
}: BuyNegotiationModalProps) {
  const isFree = sellerClubId === 'free';
  const isClause = !isFree && initialMode === 'clause' && Boolean(target.releaseClause);
  const isExpiring = !isFree && initialMode === 'expiring' && (target.contractYears ?? 3) <= 0;
  const skipClubStep = isFree || isClause || isExpiring;
  const baseAsking = isFree ? 0 : getClubAskPrice(target);
  const baseVal = playerValue(target);
  const loanBackPct = getLoanBackDiscountPct(target);

  const [step, setStep] = useState<'club' | 'agent'>(skipClubStep ? 'agent' : 'club');
  const [feedback, setFeedback] = useState(() =>
    isClause && target.releaseClause
      ? `Wpłacono klauzulę odstępnego (${formatMoney(target.releaseClause)}). Ustal kontrakt bezpośrednio z agentem!`
      : isExpiring
        ? `Wygasający kontrakt (do 6 mies.): podpisujesz ${target.n} za 0 € bez opłaty dla klubu!`
        : ''
  );
  const [accepted, setAccepted] = useState(false);

  const [offer, setOffer] = useState<TransferOffer>(() => ({
    dealType: 'permanent',
    upfront: isClause
      ? target.releaseClause || 0
      : isExpiring
        ? 0
        : Math.min(state.budget, Math.max(0, +(baseVal * 0.8).toFixed(1))),
    installments: skipClubStep ? 0 : Math.max(0, +(baseVal * 0.35).toFixed(1)),
    swapPlayerId: null,
    bonusType: 'none',
    bonusAmount: 0,
    sellOnPct: 0,
    loanBuyOption: +(baseAsking * 1.05).toFixed(1),
    loanBack: false,
  }));

  const isLoanBack = offer.dealType === 'permanent' && Boolean(offer.loanBack);
  const asking = isFree ? 0 : getBuyAskPrice(target, isLoanBack);

  const [contract, setContract] = useState<ContractOffer>(() =>
    expectedContract(state, target)
  );

  const mySquad = state.squads[state.club] || [];
  const swapPlayer = offer.swapPlayerId
    ? mySquad.find((p) => p.id === offer.swapPlayerId)
    : undefined;
  const swapCredit = swapPlayer ? +(playerValue(swapPlayer) * 0.92).toFixed(1) : 0;

  const estTotal =
    offer.dealType === 'loan'
      ? offer.upfront
      : +(
          offer.upfront +
          swapCredit +
          offer.installments * 0.88 +
          (offer.bonusType === 'none'
            ? 0
            : offer.bonusAmount * (offer.bonusType === 'apps20' ? 0.65 : 0.45)) +
          asking * (offer.sellOnPct / 100) * 0.48
        ).toFixed(1);

  const triesUsed = state.tries[target.id] || 0;
  const currentWages = totalWages(state);
  const wageHeadroom = +(state.wageCap - currentWages);

  const handleTriggerClause = () => {
    if (!target.releaseClause || state.budget < target.releaseClause) return;
    setOffer({
      dealType: 'permanent',
      upfront: target.releaseClause,
      installments: 0,
      swapPlayerId: null,
      bonusType: 'none',
      bonusAmount: 0,
      sellOnPct: 0,
      loanBuyOption: 0,
      loanBack: false,
    });
    setFeedback(
      `Wpłacono klauzulę odstępnego (${formatMoney(target.releaseClause)}). Ustal teraz warunki z agentem!`
    );
    setStep('agent');
  };

  const handleSubmitClubOffer = () => {
    if (isFree) {
      setStep('agent');
      return;
    }
    const res = evaluateBuyOffer(state, target, sellerClubId, offer);
    setFeedback(res.message);
    if (res.accepted) {
      setAccepted(true);
      window.setTimeout(() => {
        setStep('agent');
        setAccepted(false);
        setFeedback('Klub zaakceptował ofertę! Ustal teraz kontrakt bezpośrednio z agentem zawodnika.');
      }, 450);
    } else {
      onAttemptFailed(target.id);
    }
  };

  const handleSubmitAgentOffer = () => {
    const res = evaluateAgentOffer(state, target, contract);
    setFeedback(res.message);
    if (res.accepted) {
      onComplete(isFree ? null : offer, contract);
    }
  };

  return (
    <BottomSheet
      open
      onClose={onClose}
      maxWidthClass="sm:max-w-2xl"
      ariaLabel={`Negocjacje transferowe: ${target.n}`}
      headerLeft={<ClubBadge id={isFree ? state.club : sellerClubId} size={38} />}
      subtitle={
        step === 'club'
          ? `Negocjacje z klubem · ${CLUBS[sellerClubId as string]?.name}`
          : isFree
            ? 'Wolny agent · Rozmowa kontraktowa'
            : isClause
              ? `Klauzula odstępnego · ${CLUBS[sellerClubId as string]?.name}`
              : isExpiring
                ? `Wygasający kontrakt (0 €) · ${CLUBS[sellerClubId as string]?.name}`
                : 'Etap 2/2 · Negocjacje z agentem'
      }
      title={`${target.n} (${POS_LABEL[target.p]} · OVR ${target.o} · ${target.a} l.)`}
      footer={
        step === 'club' && !isFree ? (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 text-xs text-[#9ca8ba]">
            <span>Próby negocjacji z klubem: {triesUsed}/3</span>
            <div className="flex flex-wrap gap-2 justify-end">
              {target.releaseClause && (
                <button
                  type="button"
                  disabled={!windowOpen || state.budget < target.releaseClause}
                  onClick={handleTriggerClause}
                  className="h-11 px-4 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-35 text-[#0A0D12] font-bold tabular-nums"
                >
                  Wpłać klauzulę ({formatMoney(target.releaseClause)})
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-4 rounded-xl bg-white/8 hover:bg-white/15 text-[#f4f7f5] font-medium"
              >
                Anuluj
              </button>
              <button
                type="button"
                disabled={!windowOpen || triesUsed >= 3}
                onClick={handleSubmitClubOffer}
                className="h-11 px-5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] disabled:opacity-35 text-[#0A0D12] font-bold"
              >
                Złóż ofertę łączoną
              </button>
            </div>
          </div>
        ) : (
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-xl bg-white/8 hover:bg-white/15 text-[#f4f7f5] text-sm font-medium"
            >
              Zerwij rozmowy
            </button>
            <button
              type="button"
              onClick={handleSubmitAgentOffer}
              className="h-11 px-5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-sm font-bold"
            >
              Podpisz kontrakt
            </button>
          </div>
        )
      }
    >
      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-sm border ${
            accepted || step === 'agent'
              ? 'bg-[#10261c] border-[#A3E635]/60 text-[#e6f1fe]'
              : 'bg-[#2a1a1d] border-amber-500/50 text-amber-100'
          }`}
        >
          {feedback}
        </div>
      )}

      {step === 'club' && !isFree ? (
        <>
          {/* Deal Type Switch */}
          <div className="flex items-center gap-1 p-1 bg-[#0A0D12]/80 border border-white/10 rounded-2xl">
            <button
              type="button"
              onClick={() => setOffer({ ...offer, dealType: 'permanent' })}
              className={`flex-1 min-h-[40px] py-2 rounded-xl text-xs font-semibold transition-colors ${
                offer.dealType === 'permanent'
                  ? 'bg-[#A3E635] text-[#0A0D12]'
                  : 'text-[#9ca8ba] hover:text-white'
              }`}
            >
              Transfer definitywny
            </button>
            <button
              type="button"
              onClick={() =>
                setOffer({
                  ...offer,
                  dealType: 'loan',
                  upfront: Math.max(0.2, +(baseVal * 0.1).toFixed(1)),
                  installments: 0,
                  swapPlayerId: null,
                  bonusType: 'none',
                  bonusAmount: 0,
                  sellOnPct: 0,
                  loanBack: false,
                })
              }
              className={`flex-1 min-h-[40px] py-2 rounded-xl text-xs font-semibold transition-colors ${
                offer.dealType === 'loan'
                  ? 'bg-[#A3E635] text-[#0A0D12]'
                  : 'text-[#9ca8ba] hover:text-white'
              }`}
            >
              Wypożyczenie z opcją wykupu
            </button>
          </div>

          {/* Financial summary strip */}
          <div className="grid grid-cols-3 gap-3 bg-[#0A0D12]/70 border border-white/10 rounded-2xl p-3.5 text-center tabular-nums">
            <div>
              <div className="text-[11px] text-[#7b8799]">Budżet</div>
              <div className="font-semibold text-sm text-[#f4f7f5] mt-0.5">
                {formatMoney(state.budget)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#7b8799]">
                {isLoanBack ? `Wycena (-${loanBackPct}%)` : 'Wycena klubu'}
              </div>
              <div className={`font-semibold text-sm mt-0.5 ${isLoanBack ? 'text-emerald-400' : 'text-[#f4f7f5]'}`}>
                {formatMoney(asking)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#7b8799]">
                {offer.dealType === 'loan' ? 'Opłata za wyp.' : 'Wartość pakietu'}
              </div>
              <div
                className={`font-semibold text-sm mt-0.5 ${
                  offer.dealType === 'permanent' && estTotal >= asking * 0.94
                    ? 'text-emerald-400'
                    : 'text-[#A3E635]'
                }`}
              >
                {formatMoney(estTotal)}
              </div>
            </div>
          </div>

          {offer.dealType === 'loan' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-sm">
                <span className="text-xs text-[#9ca8ba] block mb-1">
                  Opłata za sezon wypożyczenia (mln €)
                </span>
                <input
                  type="number"
                  step="0.2"
                  min="0"
                  value={offer.upfront}
                  onChange={(e) => setOffer({ ...offer, upfront: Math.max(0, Number(e.target.value)) })}
                  className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5] tabular-nums"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs text-[#9ca8ba] block mb-1">
                  Opcja wykupu po sezonie (mln €)
                </span>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={offer.loanBuyOption}
                  onChange={(e) =>
                    setOffer({ ...offer, loanBuyOption: Math.max(0, Number(e.target.value)) })
                  }
                  className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5] tabular-nums"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Loan-Back Toggle */}
              <div className="rounded-2xl bg-[#0A0D12]/70 border border-white/10 p-3.5 space-y-1.5">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(offer.loanBack)}
                    onChange={(e) => {
                      const nextLB = e.target.checked;
                      const nextAsk = getBuyAskPrice(target, nextLB);
                      setOffer({
                        ...offer,
                        loanBack: nextLB,
                        upfront: Math.min(state.budget, +(nextAsk * 0.72).toFixed(1)),
                        installments: Math.max(0, +(nextAsk * 0.3).toFixed(1)),
                      });
                    }}
                    className="w-4 h-4 mt-0.5 accent-[#A3E635] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#f4f7f5]">
                        Wypożyczenie zwrotne do końca sezonu
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#A3E635]/15 text-[#A3E635] text-[10px] font-bold tabular-nums">
                        -{loanBackPct}% {target.a <= 21 ? 'U-21' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-[#9ca8ba] mt-0.5 leading-snug">
                      Zawodnik oficjalnie należy do Twojego klubu i pobiera pensję, ale zostaje w{' '}
                      <b className="text-[#d5dde8]">{CLUBS[sellerClubId as string]?.name}</b> i dołącza do szatni 1. dnia kolejnego sezonu.
                    </p>
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-sm">
                  <span className="text-xs text-[#9ca8ba] block mb-1">
                    Gotówka od razu (mln €)
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={offer.upfront}
                    onChange={(e) => setOffer({ ...offer, upfront: Math.max(0, Number(e.target.value)) })}
                    className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5] tabular-nums"
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-xs text-[#9ca8ba] block mb-1">
                    Raty przez 2 kolejne sezony (mln € łącznie)
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={offer.installments}
                    onChange={(e) =>
                      setOffer({ ...offer, installments: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5] tabular-nums"
                  />
                </label>
              </div>

              <label className="block text-sm">
                <span className="text-xs text-[#9ca8ba] block mb-1">
                  Wymiana zawodnika z kadry (opcjonalnie)
                  {swapPlayer ? ` · wartość w rozliczeniu ok. ${formatMoney(swapCredit)}` : ''}
                </span>
                <select
                  value={offer.swapPlayerId ?? ''}
                  onChange={(e) =>
                    setOffer({
                      ...offer,
                      swapPlayerId: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5]"
                >
                  <option value="">Brak zawodnika na wymianę</option>
                  {[...mySquad]
                    .filter((p) => !p.loanBackTo && !p.leavingTo && !p.loanFrom)
                    .sort((a, b) => playerValue(b) - playerValue(a))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.n} ({POS_LABEL[p.p]} {p.o}, {p.a} l.) · wart. {formatMoney(playerValue(p))}
                      </option>
                    ))}
                </select>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-sm">
                  <span className="text-xs text-[#9ca8ba] block mb-1">Bonus za osiągnięcia</span>
                  <select
                    value={offer.bonusType}
                    onChange={(e) => {
                      const bt = e.target.value as TransferOffer['bonusType'];
                      setOffer({
                        ...offer,
                        bonusType: bt,
                        bonusAmount: bt === 'none' ? 0 : Math.max(offer.bonusAmount, +(baseVal * 0.15).toFixed(1)),
                      });
                    }}
                    className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5]"
                  >
                    {(Object.keys(BONUS_TYPE_LABEL) as Array<TransferOffer['bonusType']>).map((k) => (
                      <option key={k} value={k}>
                        {BONUS_TYPE_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="text-xs text-[#9ca8ba] block mb-1">Kwota bonusu (mln €)</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    disabled={offer.bonusType === 'none'}
                    value={offer.bonusAmount}
                    onChange={(e) =>
                      setOffer({ ...offer, bonusAmount: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5] disabled:opacity-40 tabular-nums"
                  />
                </label>
              </div>

              <div>
                <span className="text-xs text-[#9ca8ba] block mb-1.5">
                  Procent z kolejnego transferu dla sprzedającego
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {SELL_ON_OPTIONS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setOffer({ ...offer, sellOnPct: pct })}
                      className={`h-10 rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                        offer.sellOnPct === pct
                          ? 'bg-[#A3E635] text-[#0A0D12]'
                          : 'bg-white/6 text-[#d5dde8] hover:bg-white/12'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 bg-[#0A0D12]/70 border border-white/10 rounded-2xl p-3.5 text-center tabular-nums">
            <div>
              <div className="text-[11px] text-[#7b8799]">Zapas limitu płac</div>
              <div className={`font-semibold text-sm mt-0.5 ${wageHeadroom < contract.wage ? 'text-red-400' : 'text-emerald-400'}`}>
                {wageHeadroom} tys. €/tydz.
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#7b8799]">Sugerowana tygodniówka</div>
              <div className="font-semibold text-base sm:text-sm text-[#f4f7f5] mt-0.5">
                {expectedContract(state, target).wage} tys. €/tydz.
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-sm">
              <span className="text-xs text-[#9ca8ba] block mb-1">
                Tygodniówka (tys. €)
              </span>
              <input
                type="number"
                step="1"
                min="1"
                value={contract.wage}
                onChange={(e) =>
                  setContract({ ...contract, wage: Math.max(1, Number(e.target.value)) })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5] tabular-nums"
              />
            </label>

            <label className="block text-sm">
              <span className="text-xs text-[#9ca8ba] block mb-1">
                Długość umowy ({contract.years} {contract.years === 1 ? 'rok' : contract.years < 5 ? 'lata' : 'lat'})
              </span>
              <input
                type="range"
                min={1}
                max={5}
                value={contract.years}
                onChange={(e) => setContract({ ...contract, years: Number(e.target.value) })}
                className="w-full mt-2"
              />
              <div className="flex justify-between text-[10px] text-[#7b8799] tabular-nums">
                <span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-sm">
              <span className="text-xs text-[#9ca8ba] block mb-1">Rola w zespole</span>
              <select
                value={contract.role}
                onChange={(e) =>
                  setContract({ ...contract, role: e.target.value as SquadRole })
                }
                className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5]"
              >
                {(Object.keys(SQUAD_ROLE_LABEL) as SquadRole[]).map((role) => (
                  <option key={role} value={role}>
                    {SQUAD_ROLE_LABEL[role]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="text-xs text-[#9ca8ba] block mb-1">
                Klauzula odstępnego (mln €, 0 = brak)
              </span>
              <input
                type="number"
                step="1"
                min="0"
                value={contract.releaseClause ?? 0}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setContract({ ...contract, releaseClause: val > 0 ? val : null });
                }}
                className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-sm text-[#f4f7f5] tabular-nums"
              />
            </label>
          </div>

          <p className="text-xs text-[#9ca8ba]">
            Niższa klauzula odstępnego lub ważniejsza rola w drużynie ułatwiają obniżenie żądań płacowych agenta.
          </p>
        </div>
      )}
    </BottomSheet>
  );
}
