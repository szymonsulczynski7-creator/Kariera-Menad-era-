import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Calendar, GraduationCap, Users } from 'lucide-react';
import { CLUBS, formatMoney, playerValue } from '../game/data';
import { fitBench } from '../game/engine';
import { markPlayerPhotoBroken, usePlayerPhoto } from '../game/mediaCache';
import {
  getNationFlag,
  getOvrCircleClass,
  getPosLineBadgeClass,
  getReturnDateInfo,
  getShortPosCode,
} from '../game/skHelpers';
import { togglePlayerListing } from '../game/transfers';
import type { CareerState, Player } from '../game/types';
import { ClubBadge } from './ClubBadge';
import { PlayerDetailSheet } from './PlayerDetailSheet';

interface ReservesViewProps {
  state: CareerState;
  onChange: (next: CareerState) => void;
  onOpenAcademy: () => void;
}

function PlayerThumb({ player, clubId }: { player: Player; clubId: string }) {
  const club = CLUBS[clubId];
  const [failed, setFailed] = useState(false);
  const photoUrl = usePlayerPhoto(player.n, club?.name, true, false);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl, player.id]);

  if (photoUrl && !failed) {
    return (
      <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-[#0A0D12] border border-white/15 shrink-0">
        <img
          src={photoUrl}
          alt={player.n}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => {
            setFailed(true);
            markPlayerPhotoBroken(player.n);
          }}
          className="w-full h-full object-contain object-bottom p-0.5"
        />
        <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-[#0A0D12]/90 text-[10px] font-display text-white leading-tight tabular-nums">
          {player.num}
        </span>
      </div>
    );
  }

  return (
    <div
      className="w-11 h-11 rounded-xl grid place-items-center font-display text-lg text-white border shrink-0 tabular-nums"
      style={{
        background: `linear-gradient(135deg, ${club?.primary || '#1e293b'} 55%, ${club?.secondary || '#0f172a'} 55%)`,
        borderColor: club?.stripe || '#A3E635',
      }}
    >
      {player.num}
    </div>
  );
}

export function ReservesView({ state, onChange, onOpenAcademy }: ReservesViewProps) {
  const [selected, setSelected] = useState<Player | null>(null);
  const squad = state.squads[state.club] || [];
  const xiSet = useMemo(
    () => new Set(state.xi.filter((id): id is number => id !== null)),
    [state.xi]
  );
  const benchSet = useMemo(() => new Set(fitBench(state)), [state]);
  const returnInfo = getReturnDateInfo(state);

  const loanedPlayers = useMemo(
    () =>
      squad
        .filter((p) => Boolean(p.loanBackTo || p.loanFrom || p.leavingTo))
        .sort((a, b) => b.o - a.o),
    [squad]
  );

  const reservePlayers = useMemo(() => {
    const loanedIds = new Set(loanedPlayers.map((p) => p.id));
    return squad
      .filter((p) => !xiSet.has(p.id) && !benchSet.has(p.id) && !loanedIds.has(p.id))
      .sort((a, b) => {
        const aListed = a.transferListed || a.loanListed ? 1 : 0;
        const bListed = b.transferListed || b.loanListed ? 1 : 0;
        return bListed - aListed || b.o - a.o;
      })
      .slice(0, 8);
  }, [squad, xiSet, benchSet, loanedPlayers]);

  return (
    <div className="space-y-4 fc-view-enter">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl text-[#f4f7f5] leading-none">
            Rezerwy i Wypożyczenia
          </h2>
          <p className="text-xs text-[#9ca8ba] mt-1">
            Zawodnicy poza kadrą meczową, wystawieni na transfer oraz na wypożyczeniach.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAcademy}
          className="h-9 px-3.5 rounded-xl bg-[#131822] hover:bg-white/10 border border-white/12 text-xs font-semibold text-[#f4f7f5] flex items-center gap-1.5 whitespace-nowrap"
        >
          <GraduationCap size={14} className="text-[#A3E635]" />
          Akademia ({state.youth.length})
        </button>
      </div>

      {/* Section 1: Rezerwy (max 5–8 players) */}
      <section className="fc-card rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users size={16} className="text-[#A3E635]" />
            <h3 className="font-display text-xl text-[#f4f7f5]">Rezerwy</h3>
          </div>
          <span className="text-[11px] font-semibold text-[#9ca8ba] tabular-nums">
            {reservePlayers.length}/8 graczy
          </span>
        </div>

        {reservePlayers.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-[#9ca8ba]">
            Wszyscy zawodnicy znajdują się obecnie w kadrze meczowej lub na wypożyczeniach.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {reservePlayers.map((p) => {
              const staminaColor = p.f >= 75 ? '#10B981' : p.f >= 55 ? '#F59E0B' : '#EF4444';
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelected(p)}
                  className="w-full px-3.5 sm:px-4 py-2.5 flex items-center gap-3 text-left hover:bg-white/[0.04] transition-colors"
                >
                  <PlayerThumb player={p} clubId={state.club} />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                      <span className="text-xs">{getNationFlag(p.nat)}</span>
                      <span className="text-sm font-semibold text-[#f4f7f5] leading-tight">
                        {p.n}
                      </span>
                      {p.transferListed && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold">
                          Na transfer
                        </span>
                      )}
                      {p.loanListed && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold">
                          Na wypoż.
                        </span>
                      )}
                    </div>
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-[#9ca8ba] tabular-nums">
                      <span
                        className={`px-1.5 py-[1px] rounded border text-[10px] font-bold ${getPosLineBadgeClass(p)}`}
                      >
                        {getShortPosCode(p)}
                      </span>
                      <span>{p.a} l.</span>
                      <span className="text-[#A3E635] font-semibold">
                        {formatMoney(playerValue(p))}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-10 h-1.5 rounded-full bg-white/10 overflow-hidden inline-block">
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${Math.max(0, Math.min(100, p.f))}%`,
                              backgroundColor: staminaColor,
                            }}
                          />
                        </span>
                        <span className="text-[10px]">{p.f}%</span>
                      </span>
                    </div>
                  </div>
                  <div
                    className={`w-10 h-10 rounded-full border font-display text-xl grid place-items-center shrink-0 tabular-nums ${getOvrCircleClass(p.o)}`}
                  >
                    {p.o}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Wypożyczenia */}
      <section className="fc-card rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArrowLeftRight size={16} className="text-sky-400" />
            <h3 className="font-display text-xl text-[#f4f7f5]">Wypożyczenia</h3>
          </div>
          <span className="text-[11px] font-semibold text-[#9ca8ba] tabular-nums">
            {loanedPlayers.length} graczy
          </span>
        </div>

        {loanedPlayers.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-[#9ca8ba]">
            Brak aktualnie wypożyczonych zawodników. Możesz wypożyczyć gracza lub użyć opcji Loan-Back w negocjacjach transferowych.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {loanedPlayers.map((p) => {
              const targetClubId = p.loanBackTo || p.leavingTo || p.loanFrom || state.club;
              const targetClub = CLUBS[targetClubId];
              const isIncomingLoan = Boolean(p.loanFrom);
              const staminaColor = p.f >= 75 ? '#10B981' : p.f >= 55 ? '#F59E0B' : '#EF4444';
              const statusLabel = p.loanBackTo
                ? 'Wypożyczony do'
                : p.leavingTo
                  ? 'Zostaje do końca sez. (transfer do)'
                  : 'Wypożyczony z';

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelected(p)}
                  className="w-full px-3.5 sm:px-4 py-3 flex items-center gap-3 text-left hover:bg-white/[0.04] transition-colors"
                >
                  <PlayerThumb player={p} clubId={targetClubId} />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                      <span className="text-xs">{getNationFlag(p.nat)}</span>
                      <span className="text-sm font-semibold text-[#f4f7f5] leading-tight">
                        {p.n}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          isIncomingLoan
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {isIncomingLoan ? 'W klubie' : 'Poza klubem'}
                      </span>
                    </div>

                    {/* Position, Age, Stamina bar */}
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-[#9ca8ba] tabular-nums">
                      <span
                        className={`px-1.5 py-[1px] rounded border text-[10px] font-bold ${getPosLineBadgeClass(p)}`}
                      >
                        {getShortPosCode(p)}
                      </span>
                      <span>{p.a} l.</span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-12 h-1.5 rounded-full bg-white/10 overflow-hidden inline-block">
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${Math.max(0, Math.min(100, p.f))}%`,
                              backgroundColor: staminaColor,
                            }}
                          />
                        </span>
                        <span className="text-[10px]">{p.f}%</span>
                      </span>
                    </div>

                    {/* Club badge + Return date + Weeks left */}
                    <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 text-[11px] text-[#cbd5e1] tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <ClubBadge id={targetClubId} size={16} />
                        <span className="text-[#9ca8ba]">{statusLabel}:</span>
                        <b className="text-[#f4f7f5]">{targetClub?.name || targetClubId}</b>
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Calendar size={11} />
                        <span>
                          {returnInfo.date} · {returnInfo.weeksLeft} tyg.
                        </span>
                      </span>
                    </div>
                  </div>
                  <div
                    className={`w-10 h-10 rounded-full border font-display text-xl grid place-items-center shrink-0 tabular-nums ${getOvrCircleClass(p.o)}`}
                  >
                    {p.o}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <PlayerDetailSheet
        player={selected}
        clubId={state.club}
        onClose={() => setSelected(null)}
        actions={
          selected ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onChange(togglePlayerListing(state, selected.id, 'transfer'));
                  setSelected(null);
                }}
                className="flex-1 h-10 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-semibold"
              >
                {selected.transferListed ? 'Zdejmij z listy transf.' : 'Wystaw na transfer'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange(togglePlayerListing(state, selected.id, 'loan'));
                  setSelected(null);
                }}
                className="flex-1 h-10 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold"
              >
                {selected.loanListed ? 'Zdejmij z listy wypoż.' : 'Wystaw na wypożyczenie'}
              </button>
            </div>
          ) : undefined
        }
      />
    </div>
  );
}
