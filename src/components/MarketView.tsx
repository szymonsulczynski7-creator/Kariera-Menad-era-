import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Bookmark,
  BriefcaseMedical,
  Compass,
  Lock,
  RotateCcw,
  Search,
  Zap,
} from 'lucide-react';
import {
  CLUBS,
  POS_LABEL,
  formatMoney,
  formatSeason,
  norm,
  playerValue,
} from '../game/data';
import { isWindowOpen, totalWages } from '../game/engine';
import { getPlayerFormMod } from '../game/form';
import { markPlayerPhotoBroken, usePlayerPhoto } from '../game/mediaCache';
import { getPlayerPlayStyle } from '../game/playstyles';
import { getWindowCountdown } from '../game/skHelpers';
import {
  finalizeBuyTransfer,
  getClubAskPrice,
  toggleShortlist,
  triggerBuyback,
} from '../game/transfers';
import type {
  CareerState,
  ContractOffer,
  Player,
  Position,
  TransferOffer,
} from '../game/types';
import { ClubBadge } from './ClubBadge';
import { FormArrowBadge } from './MomentumBadge';
import { PlayStyleGlyph, PlayerDetailSheet } from './PlayerDetailSheet';
import { BuyNegotiationModal } from './BuyNegotiationModal';

interface MarketViewProps {
  state: CareerState;
  onChange: (next: CareerState) => void;
}

type StatusFilter = 'all' | 'bargains' | 'expiring' | 'clause' | 'u21' | 'shortlist';

interface MarketPlayerCardProps {
  p: Player;
  clubId: string | 'free';
  fallbackClubId: string;
  inShortlist: boolean;
  isExpiring: boolean;
  hasClause: boolean;
  onPreview: () => void;
  onToggleShortlist: () => void;
  onNegotiate: () => void;
}

function MarketPlayerCard({
  p,
  clubId,
  fallbackClubId,
  inShortlist,
  isExpiring,
  hasClause,
  onPreview,
  onToggleShortlist,
  onNegotiate,
}: MarketPlayerCardProps) {
  const isFree = clubId === 'free';
  const club = isFree ? undefined : CLUBS[clubId];
  const colorClub = club || CLUBS[fallbackClubId];
  const primary = colorClub?.primary || '#1e2636';
  const secondary = colorClub?.secondary || '#131822';
  const stripe = colorClub?.stripe || '#A3E635';

  const cardRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '120px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [p.id]);

  const photoUrl = usePlayerPhoto(p.n, club?.name, inView, false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl, p.id]);

  const showPhoto = Boolean(photoUrl && !imgFailed);
  const staminaColor = p.f >= 75 ? '#10B981' : p.f >= 55 ? '#F59E0B' : '#EF4444';
  const playStyle = getPlayerPlayStyle(p);
  const formMod = getPlayerFormMod(p);
  const marketVal = playerValue(p);
  const askPrice = isFree ? 0 : getClubAskPrice(p);
  const clubLabel = isFree ? 'Wolny agent' : club?.name || clubId;

  return (
    <div
      ref={cardRef}
      className="fc-tile rounded-2xl bg-[#131822]/92 border border-white/10 hover:border-white/25 transition-colors px-3.5 py-3 flex flex-col gap-2.5"
    >
      {/* Main Info Row — Full Width for Un-truncated Player Name + Corner OVR */}
      <button
        type="button"
        onClick={onPreview}
        className="w-full flex items-start gap-3 text-left focus-visible:outline-2 focus-visible:outline-[#A3E635] rounded-xl"
      >
        {/* Cutout Photo or Jersey Fallback */}
        <div className="relative w-12 h-12 shrink-0 mt-0.5">
          {showPhoto && photoUrl ? (
            <div
              className="relative w-full h-full rounded-xl overflow-hidden border border-white/15 bg-gradient-to-b from-[#1f293b] to-[#0A0D12] shadow-md"
              style={{ borderBottomWidth: 3, borderBottomColor: stripe }}
            >
              <img
                src={photoUrl}
                alt={p.n}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => {
                  setImgFailed(true);
                  markPlayerPhotoBroken(p.n);
                }}
                className="w-full h-full object-contain object-bottom p-0.5"
              />
              <span className="absolute bottom-0.5 left-0.5 px-1 min-w-[16px] h-4 rounded-[5px] bg-[#0A0D12]/90 border border-white/25 font-display text-[11px] leading-none flex items-center justify-center text-white tabular-nums shadow">
                {p.num}
              </span>
            </div>
          ) : (
            <div
              className="w-full h-full grid place-items-center font-display text-xl rounded-t-lg rounded-b-2xl border-b-[3px] tabular-nums shadow-md"
              style={{
                background: `linear-gradient(120deg, ${primary} 52%, ${secondary} 52%)`,
                borderColor: stripe,
                color: '#ffffff',
                textShadow: '0 1px 4px #000, 0 0 2px #000',
              }}
            >
              {p.num}
            </div>
          )}
        </div>

        {/* Expanded Middle Column: Line 1 Name | Line 2 Pos/Age/Club/Value | Line 3 PlayStyle/Stamina */}
        <div className="flex-1 min-w-0 space-y-1">
          {/* Line 1: Full player name without 1-letter clipping */}
          <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 min-w-0">
            <span className="font-semibold text-[15px] leading-tight text-[#f4f7f5] break-words">
              {p.n}
            </span>
            {p.inj > 0 && (
              <span
                title={`Kontuzja: ${p.inj} tyg.`}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-red-400 shrink-0 tabular-nums"
              >
                <BriefcaseMedical size={12} />
                {p.inj}t
              </span>
            )}
            {Boolean(p.susp && p.susp > 0) && (
              <span
                title="Zawieszony na następny mecz"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-400 shrink-0"
              >
                <span className="inline-block w-2 h-3 rounded-[1px] bg-red-500" />
              </span>
            )}
          </div>

          {/* Line 2: Position · Age · Club badge + name · Bold Lime Market Value */}
          <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-[#9ca8ba] tabular-nums leading-snug">
            <span className="font-semibold text-[#e2e8f0]">{POS_LABEL[p.p]}</span>
            <span aria-hidden="true">·</span>
            <span>{p.a} l.</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[#cbd5e1] max-w-full">
              {!isFree && <ClubBadge id={clubId} size={14} />}
              <span>{clubLabel}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-bold text-[#A3E635]">
              {isFree || isExpiring ? '0 €' : formatMoney(marketVal)}
            </span>
          </div>

          {/* Line 3: PlayStyle icon + label & compact stamina bar */}
          <div className="flex items-center gap-2.5 pt-0.5">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 ${playStyle.colorClass}`}
            >
              <PlayStyleGlyph icon={playStyle.icon} size={12} />
              <span>{playStyle.label}</span>
            </span>

            <div className="flex items-center gap-1.5 flex-1 min-w-[54px] max-w-[110px]">
              <div className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full fc-bar-fill"
                  style={{
                    width: `${Math.max(0, Math.min(100, p.f))}%`,
                    backgroundColor: staminaColor,
                  }}
                />
              </div>
              <span className="text-[10px] text-[#9ca8ba] tabular-nums shrink-0">{p.f}%</span>
            </div>
          </div>
        </div>

        {/* Right OVR Column + Small Sky-Blue Lightning Icon when Release Clause exists */}
        <div className="text-right shrink-0 pl-1">
          <div className="flex items-start justify-end gap-1">
            <span className="font-display text-[30px] leading-none text-[#f4f7f5] tabular-nums">
              {p.o}
            </span>
            <FormArrowBadge p={p} compact />
          </div>
          <div className="flex items-center justify-end gap-1 text-[10px] font-semibold tracking-wider text-[#7b8799] mt-0.5 tabular-nums">
            <span>{formMod !== 0 ? `EF ${Math.max(40, Math.min(99, p.o + formMod))}` : 'OVR'}</span>
            {hasClause && (
              <span
                title={`Klauzula odstępnego: ${formatMoney(p.releaseClause!)}`}
                aria-label={`Klauzula odstępnego ${formatMoney(p.releaseClause!)}`}
                className="inline-flex text-sky-400"
              >
                <Zap size={11} fill="currentColor" />
              </span>
            )}
          </div>
        </div>
      </button>

      {/* Uniform Bottom Action Row: subtle status/price hint + Watchlist icon + Single Negocjuj button */}
      <div className="pt-2 border-t border-white/8 flex items-center justify-between gap-2">
        <div className="text-[11px] text-[#8f9db2] tabular-nums truncate min-w-0">
          {isFree ? (
            <span className="text-emerald-300 font-medium">Wolny transfer</span>
          ) : isExpiring ? (
            <span className="text-emerald-300 font-medium">
              Wolny kontrakt (Bosman) · wart. {formatMoney(marketVal)}
            </span>
          ) : (p.contractYears ?? 3) === 1 ? (
            <span className="text-amber-300 font-medium">
              Ostatni rok kontraktu · ok. {formatMoney(askPrice)}
            </span>
          ) : hasClause ? (
            <span className="inline-flex items-center gap-1 text-sky-300">
              <Zap size={11} fill="currentColor" className="shrink-0" />
              <span className="truncate">Klauzula {formatMoney(p.releaseClause!)}</span>
            </span>
          ) : p.transferListed ? (
            <span className="text-amber-300 font-medium">
              Na liście · ok. {formatMoney(askPrice)}
            </span>
          ) : (
            <span>Żądanie ok. {formatMoney(askPrice)}</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isFree && (
            <button
              type="button"
              aria-label={inShortlist ? 'Usuń z listy życzeń' : 'Dodaj do listy życzeń'}
              title={inShortlist ? 'Na liście życzeń' : 'Obserwuj'}
              onClick={onToggleShortlist}
              className={`w-9 h-9 rounded-xl border grid place-items-center transition-colors ${
                inShortlist
                  ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                  : 'bg-white/6 border-white/10 text-[#8793a6] hover:text-white'
              }`}
            >
              <Bookmark size={14} fill={inShortlist ? 'currentColor' : 'none'} />
            </button>
          )}
          <button
            type="button"
            onClick={onNegotiate}
            className="h-9 px-3.5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-xs font-bold transition-colors whitespace-nowrap"
          >
            {isFree ? 'Kontrakt' : isExpiring ? 'Za 0 €' : 'Negocjuj'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function MarketView({ state, onChange }: MarketViewProps) {
  const [posFilter, setPosFilter] = useState<'ALL' | 'FREE' | Position>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'ovr' | 'pot' | 'val' | 'age'>('ovr');
  const [previewTarget, setPreviewTarget] = useState<{
    player: Player;
    clubId: string | 'free';
  } | null>(null);
  const [negotiating, setNegotiating] = useState<{
    player: Player;
    clubId: string | 'free';
    mode?: 'negotiate' | 'clause' | 'expiring';
  } | null>(null);
  const [bannerMsg, setBannerMsg] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const open = isWindowOpen(state);
  const windowInfo = getWindowCountdown(state);
  const wages = totalWages(state);
  const wageLeft = (state.wageCap - wages) / 1000;
  const activeBuybacks = state.buybacks || [];
  const activeInstallments = state.installments || [];
  const shortlistIds = state.shortlistIds || [];
  const shortlistAlerts = state.shortlistAlerts || [];
  const totalInstDebt = activeInstallments
    .filter((i) => i.direction === 'pay')
    .reduce((sum, i) => sum + i.amountPerSeason * i.seasonsLeft, 0);

  const findPlayerEntry = (pid: number): { player: Player; clubId: string } | null => {
    for (const [cid, list] of Object.entries(state.squads)) {
      if (cid === state.club) continue;
      const found = (list || []).find((p) => p.id === pid);
      if (found) return { player: found, clubId: cid };
    }
    return null;
  };

  const players = useMemo(() => {
    const q = norm(query.trim());
    const shortlistSet = new Set(shortlistIds);
    const pool =
      posFilter === 'FREE'
        ? state.free.map((p) => ({ p, clubId: 'free' as const }))
        : [
            ...Object.keys(state.squads)
              .filter((id) => id !== state.club)
              .flatMap((id) =>
                (state.squads[id] || []).map((p) => ({ p, clubId: id as string }))
              ),
            ...state.free.map((p) => ({ p, clubId: 'free' as const })),
          ].filter((x) => posFilter === 'ALL' || x.p.p === posFilter);

    const filtered = pool.filter(({ p, clubId }) => {
      const isFree = clubId === 'free';
      const val = playerValue(p);
      if (statusFilter === 'bargains') {
        const isBargain =
          p.transferListed ||
          (!isFree && getClubAskPrice(p) <= val * 1.02) ||
          Boolean(p.releaseClause && p.releaseClause <= val * 1.35);
        if (!isBargain) return false;
      } else if (statusFilter === 'expiring') {
        if (!isFree && (p.contractYears ?? 3) > 1) return false;
      } else if (statusFilter === 'clause') {
        if (isFree || !p.releaseClause || p.releaseClause <= 0) return false;
      } else if (statusFilter === 'u21') {
        if (p.a > 21) return false;
      } else if (statusFilter === 'shortlist') {
        if (!shortlistSet.has(p.id)) return false;
      }
      if (!q) return true;
      const clubName = isFree ? 'wolny zawodnik' : CLUBS[clubId]?.name || '';
      return norm(`${p.n} ${clubName}`).includes(q);
    });

    return filtered
      .sort((a, b) => {
        if (sortBy === 'pot') return b.p.pot - a.p.pot;
        if (sortBy === 'val') return playerValue(a.p) - playerValue(b.p);
        if (sortBy === 'age') return a.p.a - b.p.a || b.p.o - a.p.o;
        return b.p.o - a.p.o;
      })
      .slice(0, 48);
  }, [state, posFilter, statusFilter, shortlistIds, query, sortBy]);

  const handleCompleteBuy = (
    offer: TransferOffer | null,
    contract: ContractOffer
  ) => {
    if (!negotiating) return;
    const next = finalizeBuyTransfer(
      state,
      negotiating.player,
      negotiating.clubId,
      offer,
      contract
    );
    onChange(next);
    setBannerMsg(next.news);
    setNegotiating(null);
  };

  const handleAttemptFailed = (playerId: number) => {
    onChange({
      ...state,
      tries: { ...state.tries, [playerId]: (state.tries[playerId] || 0) + 1 },
    });
  };

  const handleBuyback = (id: number) => {
    const next = triggerBuyback(state, id);
    if (!next) {
      setBannerMsg('Nie udało się wykupić zawodnika — sprawdź budżet transferowy.');
      return;
    }
    onChange(next);
    setBannerMsg(next.news);
  };

  const shortlistSet = useMemo(() => new Set(shortlistIds), [shortlistIds]);

  return (
    <div className="space-y-4 fc-view-enter">
      {/* Window Status Banner: Closed Lock Screen with Countdown vs Open Countdown */}
      {!open ? (
        <section className="fc-card rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#1b1a16] via-[#131822] to-[#0A0D12] p-5 sm:p-6 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-300 grid place-items-center">
            <Lock size={22} />
          </div>
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Okno transferowe zamknięte
            </div>
            <p className="text-xs sm:text-sm text-[#cbd5e1]">{windowInfo.title}</p>
            <div className="font-display text-3xl sm:text-4xl text-[#f4f7f5] tracking-wide tabular-nums">
              {windowInfo.longText}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                searchInputRef.current?.focus();
                searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="h-10 px-5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-sm font-bold flex items-center gap-2"
            >
              <Search size={15} />
              Szukaj i obserwuj
            </button>
            <button
              type="button"
              onClick={() => setPosFilter('FREE')}
              className="h-10 px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-semibold text-[#f4f7f5]"
            >
              Wolni agenci
            </button>
          </div>
        </section>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-3xl text-[#f4f7f5] leading-none">
                Rynek transferowy
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold tabular-nums">
                Otwarte · {windowInfo.shortBadge} do końca
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#9ca8ba] mt-1">
              Filtruj klauzule, wypożyczenia, opcje wypożyczenia zwrotnego i talenty U-21.
            </p>
          </div>

          <button
            type="button"
            disabled={Boolean(state.scout) || state.budget < 2}
            onClick={() =>
              onChange({
                ...state,
                scout: 2,
                budget: +(state.budget - 2).toFixed(1),
                news: 'Skaut wyruszył na obserwację młodych talentów (raport za 2 kolejki).',
              })
            }
            className="h-10 px-4 rounded-xl bg-[#131822] hover:bg-white/10 disabled:opacity-40 border border-white/10 text-xs sm:text-sm font-semibold text-[#f4f7f5] flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Compass size={16} className="text-[#A3E635]" />
            {state.scout
              ? `Skaut wraca za ${state.scout} kol.`
              : 'Wyślij skauta (2,0 mln €)'}
          </button>
        </div>
      )}

      {/* Budget strip */}
      <div className="fc-card rounded-2xl p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
        <div>
          <div className="text-xs text-[#7b8799]">Budżet transferowy</div>
          <div
            className={`font-display text-2xl mt-0.5 ${
              state.budget < 0 ? 'text-red-400' : 'text-[#A3E635]'
            }`}
          >
            {formatMoney(state.budget)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#7b8799]">Zapas płac / tydz.</div>
          <div
            className={`font-display text-2xl mt-0.5 ${
              wageLeft < 0 ? 'text-red-400' : 'text-[#f4f7f5]'
            }`}
          >
            {formatMoney(wageLeft)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#7b8799]">Raty do spłaty</div>
          <div className="font-display text-2xl mt-0.5 text-[#d5dde8]">
            {formatMoney(totalInstDebt)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#7b8799]">Lista życzeń</div>
          <div className="font-display text-2xl mt-0.5 text-amber-300">
            {shortlistIds.length} graczy
          </div>
        </div>
      </div>

      {/* Shortlist Watchlist Rival Alerts */}
      {shortlistAlerts.length > 0 && (
        <div className="fc-card border-amber-400/50 rounded-2xl p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-amber-300">
            <BellRing size={16} />
            <h3 className="font-display text-xl">Alerty z Listy Życzeń — rywal składa ofertę!</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {shortlistAlerts.map((al) => {
              const entry = findPlayerEntry(al.playerId);
              return (
                <div
                  key={al.id}
                  className="rounded-xl bg-[#0A0D12]/80 border border-amber-400/35 px-3.5 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#f4f7f5] truncate">
                      {al.playerName}
                    </div>
                    <div className="text-[#9ca8ba] mt-0.5 tabular-nums">
                      {CLUBS[al.rivalClubId]?.name} licytuje {formatMoney(al.rivalBid)} (z{' '}
                      {CLUBS[al.sellerClubId]?.name})
                    </div>
                  </div>
                  {entry && (
                    <button
                      type="button"
                      onClick={() =>
                        setNegotiating({
                          player: entry.player,
                          clubId: entry.clubId,
                          mode: 'negotiate',
                        })
                      }
                      className="h-10 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0A0D12] font-bold whitespace-nowrap shrink-0"
                    >
                      Przebij ofertę
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Buy-back clauses */}
      {activeBuybacks.length > 0 && (
        <div className="fc-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <RotateCcw size={16} className="text-[#A3E635]" />
            <h3 className="font-display text-xl text-[#f4f7f5]">
              Aktywne klauzule pierwokupu
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeBuybacks.map((bb) => (
              <div
                key={bb.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#0A0D12]/60 border border-white/10 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#f4f7f5] truncate">{bb.playerName}</div>
                  <div className="text-xs text-[#9ca8ba] tabular-nums">
                    {CLUBS[bb.buyerClubId]?.name} · ważne do {formatSeason(bb.expiresSeason)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={state.budget < bb.price}
                  onClick={() => handleBuyback(bb.id)}
                  className="h-10 px-3.5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] disabled:opacity-35 text-[#0A0D12] text-xs font-semibold whitespace-nowrap tabular-nums"
                >
                  Odkup ({formatMoney(bb.price)})
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {bannerMsg && (
        <div
          role="status"
          className="bg-[#112018] border border-[#A3E635]/60 rounded-2xl px-4 py-3 text-sm text-[#e6f1fe]"
        >
          {bannerMsg}
        </div>
      )}

      {/* Upgraded Top Filter Bar: Search + Horizontal Filter Pills + Position/Sort */}
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 relative">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7b8799] pointer-events-none"
            />
            <input
              ref={searchInputRef}
              aria-label="Szukaj po nazwisku"
              placeholder="Szukaj po nazwisku lub klubie..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full h-11 pl-10 pr-3 rounded-2xl bg-[#131822] border border-white/10 text-base sm:text-sm text-[#f4f7f5] placeholder:text-[#7b8799] focus:outline-none focus:border-[#A3E635]"
            />
          </div>

          <select
            aria-label="Sortuj rynek"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'ovr' | 'pot' | 'val' | 'age')}
            className="h-11 px-3.5 rounded-2xl bg-[#131822] border border-white/10 text-base sm:text-sm text-[#f4f7f5] shrink-0"
          >
            <option value="ovr">Sortuj: OVR</option>
            <option value="pot">Sortuj: potencjał</option>
            <option value="val">Sortuj: najtańsi</option>
            <option value="age">Sortuj: najmłodsi</option>
          </select>
        </div>

        {/* Horizontal Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {(
            [
              ['all', 'Wszystkie'],
              ['bargains', 'Okazje'],
              ['expiring', 'Wygasające kontrakty'],
              ['clause', 'Klauzula wykupu'],
              ['u21', 'Młode talenty U-21'],
              ['shortlist', `Obserwowane (${shortlistIds.length})`],
            ] as const
          ).map(([id, label]) => {
            const active = statusFilter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setStatusFilter(id);
                  if (id !== 'all' && id !== 'expiring' && posFilter === 'FREE') {
                    setPosFilter('ALL');
                  }
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#A3E635] border-[#A3E635] text-[#0A0D12]'
                    : 'bg-[#131822] border-white/10 text-[#cbd5e1] hover:border-white/25 hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Compact Position Tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#131822] border border-white/10 rounded-xl overflow-x-auto">
          {(['ALL', 'B', 'O', 'P', 'N', 'FREE'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setPosFilter(k)}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                posFilter === k
                  ? 'bg-emerald-500/20 text-[#A3E635] border border-[#A3E635]/40'
                  : 'text-[#9ca8ba] hover:text-white border border-transparent'
              }`}
            >
              {k === 'ALL' ? 'Wszystkie poz.' : k === 'FREE' ? 'Wolni agenci' : POS_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      {/* Uniform Responsive Market Cards */}
      {players.length === 0 ? (
        <div className="fc-card rounded-2xl p-8 text-center text-sm text-[#9ca8ba]">
          Brak zawodników spełniających wybrane kryteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {players.map(({ p, clubId }) => {
            const isFree = clubId === 'free';
            const isExpiring = !isFree && (p.contractYears ?? 3) <= 0;
            const hasClause = !isFree && Boolean(p.releaseClause && p.releaseClause > 0);
            const inShortlist = shortlistSet.has(p.id);

            return (
              <MarketPlayerCard
                key={p.id}
                p={p}
                clubId={clubId}
                fallbackClubId={state.club}
                inShortlist={inShortlist}
                isExpiring={isExpiring}
                hasClause={hasClause}
                onPreview={() => setPreviewTarget({ player: p, clubId })}
                onToggleShortlist={() => onChange(toggleShortlist(state, p.id))}
                onNegotiate={() => {
                  setBannerMsg('');
                  setNegotiating({
                    player: p,
                    clubId,
                    mode: isExpiring ? 'expiring' : 'negotiate',
                  });
                }}
              />
            );
          })}
        </div>
      )}

      {/* iOS Bottom Sheet Player Preview */}
      <PlayerDetailSheet
        player={previewTarget?.player || null}
        clubId={
          previewTarget
            ? previewTarget.clubId === 'free'
              ? state.club
              : previewTarget.clubId
            : state.club
        }
        clubNameOverride={
          previewTarget?.clubId === 'free' ? 'Wolny agent (bez klubu)' : undefined
        }
        onClose={() => setPreviewTarget(null)}
        actions={
          previewTarget ? (
            <div className="space-y-2">
              <div className="flex gap-2">
                {previewTarget.clubId !== 'free' && (
                  <button
                    type="button"
                    onClick={() => onChange(toggleShortlist(state, previewTarget.player.id))}
                    className={`h-11 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                      shortlistSet.has(previewTarget.player.id)
                        ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                        : 'bg-white/6 border-white/10 text-[#d5dde8]'
                    }`}
                  >
                    <Bookmark
                      size={14}
                      fill={shortlistSet.has(previewTarget.player.id) ? 'currentColor' : 'none'}
                    />
                    {shortlistSet.has(previewTarget.player.id) ? 'Obserwowany' : 'Lista życzeń'}
                  </button>
                )}

                {previewTarget.clubId !== 'free' &&
                  previewTarget.player.releaseClause &&
                  open && (
                    <button
                      type="button"
                      disabled={state.budget < previewTarget.player.releaseClause}
                      onClick={() => {
                        const picked = previewTarget;
                        setPreviewTarget(null);
                        setBannerMsg('');
                        setNegotiating({ ...picked, mode: 'clause' });
                      }}
                      className="flex-1 h-11 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-35 text-[#0A0D12] font-bold text-xs tabular-nums"
                    >
                      Wpłać klauzulę ({formatMoney(previewTarget.player.releaseClause)})
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => {
                    const picked = previewTarget;
                    const exp =
                      picked.clubId !== 'free' && (picked.player.contractYears ?? 3) <= 0;
                    setPreviewTarget(null);
                    setBannerMsg('');
                    setNegotiating({
                      ...picked,
                      mode: exp ? 'expiring' : 'negotiate',
                    });
                  }}
                  className="flex-1 h-11 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-bold text-sm"
                >
                  {previewTarget.clubId === 'free'
                    ? 'Zaproponuj kontrakt'
                    : (previewTarget.player.contractYears ?? 3) <= 0
                      ? 'Podpisz za 0 €'
                      : 'Negocjuj transfer'}
                </button>
              </div>
            </div>
          ) : undefined
        }
      />

      {negotiating && (
        <BuyNegotiationModal
          state={state}
          target={negotiating.player}
          sellerClubId={negotiating.clubId}
          windowOpen={open}
          initialMode={negotiating.mode}
          onAttemptFailed={handleAttemptFailed}
          onComplete={handleCompleteBuy}
          onClose={() => setNegotiating(null)}
        />
      )}
    </div>
  );
}

