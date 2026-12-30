import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileSignature,
  Handshake,
  XCircle,
} from 'lucide-react';
import {
  estimateRenewalChance,
  evaluateContractDemand,
  getContractBaseYear,
  submitContractOffer,
} from '../game/contracts';
import { CLUBS, formatMoney, playerWage } from '../game/data';
import { totalWages } from '../game/engine';
import { getOvrCircleClass } from '../game/skHelpers';
import type { CareerState, Player } from '../game/types';
import { BottomSheet } from './BottomSheet';
import { ClubBadge } from './ClubBadge';

interface ContractRenewalSheetProps {
  open: boolean;
  state: CareerState;
  player: Player | null;
  onChangeState: (next: CareerState) => void;
  onClose: () => void;
}

export function ContractRenewalSheet({
  open,
  state,
  player,
  onChangeState,
  onClose,
}: ContractRenewalSheetProps) {
  const demand = useMemo(
    () => (player ? evaluateContractDemand(player, state) : null),
    [player, state]
  );

  const curWage = player ? player.wage ?? playerWage(player) : 10;
  const curYears = player ? Math.max(1, player.contractYears ?? 3) : 1;

  const [years, setYears] = useState<number>(() => demand?.idealYears ?? 3);
  const [wage, setWage] = useState<number>(() => demand?.idealWage ?? curWage);
  const [bonus, setBonus] = useState<number>(() =>
    Math.min(demand?.suggestedBonus ?? 0, Math.max(0, state.budget))
  );
  const [feedback, setFeedback] = useState<{
    status: 'accepted' | 'counter' | 'rejected';
    message: string;
    counter?: { years: number; wage: number; signingBonus: number };
  } | null>(null);

  if (!player || !demand) return null;

  const baseYear = getContractBaseYear(state.season);
  const chance = estimateRenewalChance(player, state, {
    years,
    wage,
    signingBonus: bonus,
  });

  const curClubWages = totalWages(state);
  const projectedWages = curClubWages - curWage + wage;
  const overCap = projectedWages > state.wageCap;

  const maxWageSlider = Math.max(demand.idealWage * 1.6, curWage * 1.5, 40);
  const minWageSlider = Math.max(5, Math.round(Math.min(demand.idealWage * 0.6, curWage * 0.7)));
  const maxBonus = Math.min(Math.max(5, demand.suggestedBonus * 3), Math.max(0, state.budget));

  const submit = (offer: { years: number; wage: number; signingBonus: number }) => {
    const res = submitContractOffer(state, player.id, offer);
    if (res.status === 'accepted' && res.nextState) {
      onChangeState(res.nextState);
    }
    setFeedback({
      status: res.status,
      message: res.message,
      counter: res.counter,
    });
  };

  const chanceColor =
    chance.pct >= 85
      ? 'text-[#A3E635]'
      : chance.pct >= 65
        ? 'text-[#10B981]'
        : chance.pct >= 40
          ? 'text-amber-300'
          : 'text-red-400';

  const chanceBarColor =
    chance.pct >= 85
      ? 'bg-[#A3E635]'
      : chance.pct >= 65
        ? 'bg-[#10B981]'
        : chance.pct >= 40
          ? 'bg-amber-400'
          : 'bg-red-500';

  const footerNode =
    feedback?.status === 'accepted' ? (
      <button
        type="button"
        onClick={onClose}
        className="w-full h-11 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-display text-lg tracking-wide"
      >
        Gotowe
      </button>
    ) : (
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="h-11 px-4 rounded-xl bg-[#1a2230] hover:bg-[#232d3f] border border-white/12 text-sm font-semibold text-[#d7e0ec]"
        >
          Zamknij
        </button>
        <button
          type="button"
          disabled={bonus > state.budget}
          onClick={() => submit({ years, wage, signingBonus: bonus })}
          className="flex-1 h-11 px-5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] disabled:opacity-40 text-[#0A0D12] font-display text-lg tracking-wide inline-flex items-center justify-center gap-2"
        >
          <FileSignature size={17} />
          Złóż ofertę
        </button>
      </div>
    );

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      ariaLabel={`Przedłużenie kontraktu: ${player.n}`}
      headerLeft={
        <ClubBadge id={state.club} custom={state.crest} size={32} />
      }
      title={`Kontrakt: ${player.n}`}
      subtitle={`${CLUBS[state.club]?.name || state.club} · ${player.a} lat`}
      maxWidthClass="sm:max-w-lg"
      footer={footerNode}
    >
      <div className="space-y-3.5">
        {/* Player summary card */}
        <div className="rounded-2xl bg-[#131822] border border-white/10 p-3.5 flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-bold text-[#f4f7f5]">
              Obecna umowa: {curWage} tys. €/tydz. · {curYears}{' '}
              {curYears === 1 ? 'rok (wygasa!)' : curYears < 5 ? 'lata' : 'lat'}
            </div>
            <div className="text-[11px] text-[#9fb0c7]">{demand.moodNote}</div>
            <div className="text-[11px] text-[#A3E635] font-semibold tabular-nums">
              Żądania: ~{demand.idealWage} tys. €/tydz. · {demand.idealYears}{' '}
              {demand.idealYears === 1 ? 'rok' : demand.idealYears < 5 ? 'lata' : 'lat'} ·
              premia {formatMoney(demand.suggestedBonus)}
            </div>
          </div>
          <div
            className={`w-11 h-11 rounded-full border grid place-items-center text-sm font-black tabular-nums shrink-0 ${getOvrCircleClass(
              player.o
            )}`}
          >
            {player.o}
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`rounded-2xl border p-3 space-y-2.5 text-xs ${
              feedback.status === 'accepted'
                ? 'bg-[#10B981]/15 border-[#10B981]/45 text-[#d1fae5]'
                : feedback.status === 'counter'
                  ? 'bg-amber-500/15 border-amber-400/45 text-amber-100'
                  : 'bg-red-500/15 border-red-400/45 text-red-200'
            }`}
          >
            <div className="flex items-start gap-2">
              {feedback.status === 'accepted' ? (
                <CheckCircle2 size={16} className="text-[#10B981] shrink-0 mt-0.5" />
              ) : feedback.status === 'counter' ? (
                <Handshake size={16} className="text-amber-300 shrink-0 mt-0.5" />
              ) : (
                <XCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{feedback.message}</span>
            </div>

            {feedback.status === 'counter' && feedback.counter && (
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
                <span className="font-semibold tabular-nums">
                  {feedback.counter.years} {feedback.counter.years === 1 ? 'rok' : feedback.counter.years < 5 ? 'lata' : 'lat'} ·{' '}
                  {feedback.counter.wage} tys. €/tydz. · premia{' '}
                  {formatMoney(feedback.counter.signingBonus)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const c = feedback.counter!;
                    setYears(c.years);
                    setWage(c.wage);
                    setBonus(c.signingBonus);
                    submit(c);
                  }}
                  className="h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0A0D12] font-bold text-xs transition-colors"
                >
                  Zaakceptuj kontrofertę
                </button>
              </div>
            )}
          </div>
        )}

        {/* Contract Length */}
        {feedback?.status !== 'accepted' && (
          <>
            <div className="rounded-2xl bg-[#131822] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#f4f7f5]">Długość umowy</span>
                <span className="text-[#9fb0c7] tabular-nums">
                  Do <strong className="text-[#f4f7f5]">{baseYear + years}</strong> roku
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((y) => {
                  const active = years === y;
                  const isIdeal = y === demand.idealYears;
                  return (
                    <button
                      key={y}
                      type="button"
                      onClick={() => setYears(y)}
                      className={`relative h-10 rounded-xl border text-xs font-bold tabular-nums transition-colors ${
                        active
                          ? 'bg-[#A3E635] text-[#0A0D12] border-[#A3E635]'
                          : 'bg-[#0A0D12]/60 text-[#d7e0ec] border-white/12 hover:border-white/25'
                      }`}
                    >
                      {y} {y === 1 ? 'rok' : y < 5 ? 'lata' : 'lat'}
                      {isIdeal && !active && (
                        <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#A3E635]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Weekly Wage */}
            <div className="rounded-2xl bg-[#131822] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#f4f7f5]">Tygodniówka</span>
                <span className="font-display text-xl text-[#A3E635] tabular-nums">
                  {wage} tys. € / tydz.
                </span>
              </div>
              <input
                type="range"
                min={minWageSlider}
                max={Math.round(maxWageSlider)}
                step={1}
                value={wage}
                onChange={(e) => setWage(Number(e.target.value))}
                className="w-full accent-[#A3E635]"
              />
              <div className="flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => setWage(Math.max(5, Math.round(demand.idealWage * 0.9)))}
                  className="flex-1 h-7 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-[11px] font-semibold text-[#cbd5e1]"
                >
                  -10%
                </button>
                <button
                  type="button"
                  onClick={() => setWage(demand.idealWage)}
                  className="flex-1 h-7 rounded-lg bg-[#A3E635]/15 hover:bg-[#A3E635]/25 border border-[#A3E635]/40 text-[11px] font-bold text-[#A3E635]"
                >
                  Żądanie ({demand.idealWage})
                </button>
                <button
                  type="button"
                  onClick={() => setWage(Math.round(demand.idealWage * 1.1))}
                  className="flex-1 h-7 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-[11px] font-semibold text-[#cbd5e1]"
                >
                  +10%
                </button>
              </div>
              <div className={`text-[11px] tabular-nums ${overCap ? 'text-red-300 font-semibold' : 'text-[#8f9db2]'}`}>
                Fundusz płac po podpisaniu: {formatMoney(projectedWages / 1000)} /{' '}
                {formatMoney(state.wageCap / 1000)}
                {overCap ? ' (przekroczenie limitu!)' : ''}
              </div>
            </div>

            {/* Signing Bonus */}
            <div className="rounded-2xl bg-[#131822] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#f4f7f5]">Premia za podpis (z budżetu)</span>
                <span className="font-bold text-[#f4f7f5] tabular-nums">
                  {formatMoney(bonus)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0.1, +maxBonus.toFixed(2))}
                step={0.05}
                value={Math.min(bonus, Math.max(0, maxBonus))}
                onChange={(e) => setBonus(+(Number(e.target.value)).toFixed(2))}
                disabled={state.budget <= 0}
                className="w-full accent-[#10B981]"
              />
              <div className="flex items-center justify-between text-[11px] text-[#8f9db2] tabular-nums">
                <span>Budżet klubu: {formatMoney(state.budget)}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBonus(0)}
                    className="px-2 py-0.5 rounded bg-white/6 hover:bg-white/12 text-[#cbd5e1]"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBonus(Math.min(demand.suggestedBonus, Math.max(0, state.budget)))
                    }
                    className="px-2 py-0.5 rounded bg-[#10B981]/20 text-[#6ee7b7] font-semibold"
                  >
                    {formatMoney(demand.suggestedBonus)}
                  </button>
                </div>
              </div>
            </div>

            {/* Acceptance probability */}
            <div className="rounded-2xl bg-[#0A0D12]/70 border border-white/10 px-3.5 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9fb0c7] font-semibold">Szansa na akceptację</span>
                <span className={`font-black tabular-nums ${chanceColor}`}>
                  {chance.label} ({chance.pct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${chanceBarColor}`}
                  style={{ width: `${chance.pct}%` }}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
