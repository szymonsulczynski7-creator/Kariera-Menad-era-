import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  BriefcaseMedical,
  Compass,
  Crown,
  Flame,
  Hand,
  Hash,
  Shield,
  Target,
  Zap,
} from 'lucide-react';
import { CLUBS, POS_LABEL, formatMoney, playerValue } from '../game/data';
import { getEffectiveOvr, getPlayerFormMod } from '../game/form';
import { markPlayerPhotoBroken, usePlayerPhoto } from '../game/mediaCache';
import { getPlayerPlayStyle } from '../game/playstyles';
import type { PlayStyleIcon } from '../game/playstyles';
import {
  ALL_DETAILED_POSITIONS,
  DETAILED_POS_LABEL,
  getKnownPositions,
  getPositionTrainingWeeks,
  getPrimaryDetailedPos,
} from '../game/positions';
import {
  PLAYER_INSTRUCTIONS,
  getInstructionGroupForPlayer,
} from '../game/tactics';
import { SQUAD_ROLE_LABEL } from '../game/transfers';
import type {
  DetailedPosition,
  Player,
  PlayerInstructionGroup,
  PlayerInstructionId,
} from '../game/types';
import { BottomSheet } from './BottomSheet';
import { FormArrowBadge } from './MomentumBadge';

export function PlayStyleGlyph({
  icon,
  size = 14,
  className = '',
}: {
  icon: PlayStyleIcon;
  size?: number;
  className?: string;
}) {
  if (icon === 'flame') return <Flame size={size} className={className} />;
  if (icon === 'zap') return <Zap size={size} className={className} />;
  if (icon === 'compass') return <Compass size={size} className={className} />;
  if (icon === 'shield') return <Shield size={size} className={className} />;
  if (icon === 'target') return <Target size={size} className={className} />;
  if (icon === 'crown') return <Crown size={size} className={className} />;
  return <Hand size={size} className={className} />;
}

interface PlayerDetailSheetProps {
  player: Player | null;
  clubId: string;
  clubNameOverride?: string;
  onClose: () => void;
  onEditNumber?: (p: Player) => void;
  instructions?: PlayerInstructionId[];
  onChangeInstructions?: (ids: PlayerInstructionId[]) => void;
  onStartPosTraining?: (target: DetailedPosition) => void;
  onCancelPosTraining?: () => void;
  initialTab?: 'profile' | 'instructions';
  actions?: ReactNode;
}

const INSTR_GROUP_LABELS: Record<PlayerInstructionGroup, string> = {
  DEF: 'Obrońcy i wahadłowi',
  MID: 'Pomocnicy',
  ATT: 'Skrzydłowi i napastnicy',
};

export function PlayerDetailSheet({
  player,
  clubId,
  clubNameOverride,
  onClose,
  onEditNumber,
  instructions = [],
  onChangeInstructions,
  onStartPosTraining,
  onCancelPosTraining,
  initialTab = 'profile',
  actions,
}: PlayerDetailSheetProps) {
  const club = CLUBS[clubId];
  const [imgFailed, setImgFailed] = useState(false);
  const [tab, setTab] = useState<'profile' | 'instructions'>(initialTab);
  const [posPickerOpen, setPosPickerOpen] = useState(false);
  const photoUrl = usePlayerPhoto(
    player?.n,
    clubNameOverride ? undefined : club?.name,
    Boolean(player),
    true
  );

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl, player?.id]);

  useEffect(() => {
    setTab(initialTab);
    setPosPickerOpen(false);
  }, [player?.id, initialTab]);

  if (!player) return null;

  const canShowInstrTab = Boolean(onChangeInstructions) && player.p !== 'B';
  const defaultGroup = getInstructionGroupForPlayer(player);
  const orderedGroups: PlayerInstructionGroup[] = [
    defaultGroup,
    ...(['DEF', 'MID', 'ATT'] as PlayerInstructionGroup[]).filter((g) => g !== defaultGroup),
  ];

  const toggleInstruction = (id: PlayerInstructionId) => {
    if (!onChangeInstructions) return;
    if (instructions.includes(id)) {
      onChangeInstructions(instructions.filter((x) => x !== id));
    } else if (instructions.length < 2) {
      onChangeInstructions([...instructions, id]);
    } else {
      // Replace the oldest task so tapping stays frictionless
      onChangeInstructions([instructions[1], id]);
    }
  };

  const primary = club?.primary || '#1e2636';
  const secondary = club?.secondary || '#131822';
  const stripe = club?.stripe || '#A3E635';
  const playStyle = getPlayerPlayStyle(player);
  const effOvr = getEffectiveOvr(player);
  const formMod = getPlayerFormMod(player);
  const val = playerValue(player);
  const staminaColor =
    player.f >= 75 ? '#10B981' : player.f >= 55 ? '#F59E0B' : '#EF4444';

  const headerVisual =
    photoUrl && !imgFailed ? (
      <div
        className="relative w-14 h-14 shrink-0 rounded-xl overflow-hidden border border-white/15 bg-gradient-to-b from-[#1f293b] to-[#0A0D12] shadow-lg"
        style={{ borderBottomWidth: 3, borderBottomColor: stripe }}
      >
        <img
          src={photoUrl}
          alt={player.n}
          referrerPolicy="no-referrer"
          onError={() => {
            setImgFailed(true);
            markPlayerPhotoBroken(player.n);
          }}
          className="w-full h-full object-contain object-bottom p-0.5"
        />
        <span className="absolute bottom-0.5 left-0.5 px-1.5 min-w-[18px] h-4 rounded-[5px] bg-[#0A0D12]/90 border border-white/25 font-display text-[11px] leading-none flex items-center justify-center text-white tabular-nums shadow">
          {player.num}
        </span>
      </div>
    ) : (
      <div
        className="font-display w-12 h-13 shrink-0 grid place-items-center text-2xl rounded-t-lg rounded-b-2xl border-b-[3px] tabular-nums shadow-lg"
        style={{
          background: `linear-gradient(120deg, ${primary} 52%, ${secondary} 52%)`,
          borderColor: stripe,
          color: '#ffffff',
          textShadow: '0 2px 4px rgba(0,0,0,0.9)',
        }}
      >
        {player.num}
      </div>
    );

  return (
    <BottomSheet
      open={Boolean(player)}
      onClose={onClose}
      ariaLabel={`Karta zawodnika ${player.n}`}
      subtitle={clubNameOverride || club?.name || 'Zawodnik'}
      title={player.n}
      headerLeft={headerVisual}
      footer={actions}
    >
      {/* Optional Segmented Control when Individual Instructions are enabled */}
      {canShowInstrTab && (
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#0A0D12]/80 border border-white/10">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors ${
              tab === 'profile'
                ? 'bg-[#A3E635] text-[#0A0D12]'
                : 'text-[#9ca8ba] hover:text-white'
            }`}
          >
            Profil i statystyki
          </button>
          <button
            type="button"
            onClick={() => setTab('instructions')}
            className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'instructions'
                ? 'bg-[#A3E635] text-[#0A0D12]'
                : 'text-[#9ca8ba] hover:text-white'
            }`}
          >
            Instrukcje indywidualne ({instructions.length}/2)
          </button>
        </div>
      )}

      {canShowInstrTab && tab === 'instructions' ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#0A0D12]/70 border border-white/10 px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[#f4f7f5]">
                Wybierz do 2 zadań taktycznych
              </div>
              <p className="text-[11px] text-[#9ca8ba] mt-0.5">
                Instrukcje wpływają na poruszanie się na murawie 2D/3D i symulację meczu.
              </p>
            </div>
            {instructions.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeInstructions?.([])}
                className="h-8 px-2.5 rounded-lg bg-white/8 hover:bg-white/14 text-[11px] font-semibold text-[#c7d1de] shrink-0"
              >
                Wyczyść
              </button>
            )}
          </div>

          {orderedGroups.map((group) => {
            const opts = PLAYER_INSTRUCTIONS.filter((o) => o.group === group);
            const isPrimary = group === defaultGroup;
            return (
              <div key={group} className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={`font-bold ${isPrimary ? 'text-[#A3E635]' : 'text-[#9ca8ba]'}`}
                  >
                    {INSTR_GROUP_LABELS[group]}
                  </span>
                  {isPrimary && (
                    <span className="text-[10px] font-semibold text-emerald-400">
                      Zalecane dla pozycji
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  {opts.map((opt) => {
                    const active = instructions.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleInstruction(opt.id)}
                        className={`w-full text-left rounded-xl px-3.5 py-2.5 border transition-colors ${
                          active
                            ? 'bg-[#A3E635]/16 border-[#A3E635] text-[#f4f7f5]'
                            : 'bg-[#0A0D12]/60 border-white/10 text-[#c7d1de] hover:bg-white/8'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{opt.label}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                              active
                                ? 'bg-[#A3E635] text-[#0A0D12]'
                                : 'bg-white/8 text-[#9ca8ba]'
                            }`}
                          >
                            {active ? 'Aktywne' : opt.short}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9ca8ba] mt-0.5 leading-snug">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
      <>
      {/* Top OVR + PlayStyle Showcase */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[#0A0D12]/80 border border-white/10 p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-[#9ca8ba] uppercase tracking-wider">Ocena OVR</div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-display text-5xl leading-none text-[#f4f7f5] tabular-nums">
                {player.o}
              </span>
              <FormArrowBadge p={player} />
            </div>
            <div className="text-xs text-[#9ca8ba] mt-1 tabular-nums">
              {formMod !== 0 ? `Efektywny: ${effOvr}` : `Potencjał: ${player.pot}`}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-semibold text-[#A3E635]">
              {player.posDetail || POS_LABEL[player.p]}
            </div>
            <div className="text-xs text-[#9ca8ba] mt-1 tabular-nums">{player.a} lat</div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0A0D12]/80 border border-white/10 p-4 flex flex-col justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-white/8 grid place-items-center shrink-0">
              <PlayStyleGlyph icon={playStyle.icon} size={17} className={playStyle.colorClass} />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] text-[#9ca8ba] uppercase tracking-wider">PlayStyle</div>
              <div className={`font-display text-xl leading-none truncate ${playStyle.colorClass}`}>
                {playStyle.label}
              </div>
            </div>
          </div>
          <p className="text-[11px] text-[#9ca8ba] leading-snug mt-2 line-clamp-2">
            {playStyle.desc}
          </p>
        </div>
      </div>

      {/* Stamina Bar */}
      <div className="rounded-2xl bg-[#0A0D12]/60 border border-white/8 p-4 space-y-2">
        <div className="flex items-center justify-between text-xs tabular-nums">
          <span className="text-[#c7d1de] font-medium">Kondycja meczowa</span>
          <span className="font-semibold text-[#f4f7f5]">{player.f}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full fc-bar-fill"
            style={{
              width: `${Math.max(0, Math.min(100, player.f))}%`,
              backgroundColor: staminaColor,
            }}
          />
        </div>
      </div>

      {/* Positions & EA FC-style Position Retraining */}
      {(() => {
        const primaryPos = getPrimaryDetailedPos(player);
        const knownPositions = getKnownPositions(player);
        const altPositions = knownPositions.filter((kp) => kp !== primaryPos);
        const trainableTargets = ALL_DETAILED_POSITIONS.filter(
          (dp) => dp !== 'BR' && !knownPositions.includes(dp)
        );
        const trainingWeeks = getPositionTrainingWeeks(player.a);
        const activeTrain = player.posTraining;

        return (
          <div className="rounded-2xl bg-[#0A0D12]/70 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#f4f7f5]">
                Pozycje i Trening Zmiany Pozycji
              </div>
              <span className="text-[11px] text-[#9ca8ba] tabular-nums">
                Czas nauki: ~{trainingWeeks} kol.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="px-2.5 py-1 rounded-lg bg-[#A3E635] text-[#0A0D12] text-xs font-extrabold"
                title="Główna pozycja (bez kary do OVR)"
              >
                {primaryPos} · Główna
              </span>
              {altPositions.map((ap) => (
                <span
                  key={ap}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 text-xs font-bold"
                  title="Pozycja alternatywna (bez kary do OVR)"
                >
                  {ap}
                </span>
              ))}
            </div>

            {activeTrain && (
              <div className="rounded-xl bg-[#131822] border border-[#A3E635]/40 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#A3E635]">
                    Trening pozycji {activeTrain.target}: {activeTrain.progress}/{activeTrain.total}{' '}
                    tygodni
                  </span>
                  {onCancelPosTraining && (
                    <button
                      type="button"
                      onClick={onCancelPosTraining}
                      className="text-[11px] font-semibold text-[#9ca8ba] hover:text-red-400"
                    >
                      Anuluj
                    </button>
                  )}
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#A3E635] transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.round((activeTrain.progress / Math.max(1, activeTrain.total)) * 100))}%`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-[#9ca8ba]">
                  Po ukończeniu {activeTrain.target} ({DETAILED_POS_LABEL[activeTrain.target]}) zostanie
                  na stałe dodana do profilu bez kary do OVR.
                </p>
              </div>
            )}

            {onStartPosTraining && player.p !== 'B' && trainableTargets.length > 0 && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setPosPickerOpen((v) => !v)}
                  className="w-full h-10 px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-bold text-[#f4f7f5] transition-colors"
                >
                  {posPickerOpen
                    ? 'Zamknij wybór pozycji'
                    : activeTrain
                      ? 'Zmień cel treningu pozycji'
                      : 'Trenuj nową pozycję'}
                </button>

                {posPickerOpen && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 pt-1">
                    {trainableTargets.map((dp) => (
                      <button
                        key={dp}
                        type="button"
                        onClick={() => {
                          onStartPosTraining(dp);
                          setPosPickerOpen(false);
                        }}
                        className="rounded-xl px-2 py-2 bg-[#131822] hover:bg-[#A3E635]/20 border border-white/12 hover:border-[#A3E635] text-center transition-colors"
                      >
                        <div className="text-xs font-extrabold text-[#f4f7f5]">{dp}</div>
                        <div className="text-[9.5px] text-[#9ca8ba] leading-tight truncate">
                          {DETAILED_POS_LABEL[dp]}
                        </div>
                        <div className="text-[9px] text-[#A3E635] font-semibold mt-0.5 tabular-nums">
                          {trainingWeeks} kol.
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Key Stats Grid */}
      <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
        <div className="rounded-xl bg-[#0A0D12]/60 border border-white/8 p-3">
          <div className="text-[11px] text-[#9ca8ba]">Wartość</div>
          <div className="font-display text-xl text-[#f4f7f5] mt-0.5">{formatMoney(val)}</div>
        </div>
        <div className="rounded-xl bg-[#0A0D12]/60 border border-white/8 p-3">
          <div className="text-[11px] text-[#9ca8ba]">Bramki / Mecze</div>
          <div className="font-display text-xl text-[#f4f7f5] mt-0.5">
            {player.goals || 0} / {player.apps || 0}
          </div>
        </div>
        <div className="rounded-xl bg-[#0A0D12]/60 border border-white/8 p-3">
          <div className="text-[11px] text-[#9ca8ba]">Ostatnia ocena</div>
          <div className="font-display text-xl text-[#A3E635] mt-0.5">
            {player.lastRating !== undefined ? player.lastRating.toFixed(1) : '—'}
          </div>
        </div>
      </div>

      {/* Contract, Discipline & Number */}
      <div className="rounded-2xl bg-[#0A0D12]/60 border border-white/8 divide-y divide-white/8 text-xs">
        {player.wage !== undefined && (
          <div className="px-4 py-2.5 flex items-center justify-between tabular-nums">
            <span className="text-[#9ca8ba]">Kontrakt</span>
            <span className="text-[#f4f7f5] font-medium">
              {player.wage} tys. €/tydz. · {player.contractYears || 1}{' '}
              {(player.contractYears || 1) === 1 ? 'rok (wygasa!)' : 'l.'}
            </span>
          </div>
        )}
        {player.releaseClause != null && player.releaseClause > 0 && (
          <div className="px-4 py-2.5 flex items-center justify-between tabular-nums">
            <span className="text-[#9ca8ba]">Klauzula odstępnego</span>
            <span className="text-sky-400 font-semibold">{formatMoney(player.releaseClause)}</span>
          </div>
        )}
        {(player.transferListed || player.loanListed) && (
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-[#9ca8ba]">Status rynkowy</span>
            <span className="text-[#A3E635] font-semibold">
              {player.transferListed ? 'Lista transferowa (promocja)' : 'Lista wypożyczeń'}
            </span>
          </div>
        )}
        {player.squadRole && (
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-[#9ca8ba]">Rola w drużynie</span>
            <span className="text-[#f4f7f5] font-medium">{SQUAD_ROLE_LABEL[player.squadRole]}</span>
          </div>
        )}
        {player.inj > 0 && (
          <div className="px-4 py-2.5 flex items-center justify-between text-red-400">
            <span className="flex items-center gap-1.5 font-medium">
              <BriefcaseMedical size={14} /> Kontuzja
            </span>
            <span className="font-semibold tabular-nums">Powrót za {player.inj} tyg.</span>
          </div>
        )}
        {(player.susp || 0) > 0 && (
          <div className="px-4 py-2.5 flex items-center justify-between text-red-400">
            <span>Zawieszenie dyscyplinarne</span>
            <span className="font-semibold tabular-nums">{player.susp} mecz</span>
          </div>
        )}
        {onEditNumber && (
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-[#9ca8ba]">Numer na koszulce</span>
            <button
              type="button"
              onClick={() => onEditNumber(player)}
              className="h-8 px-3 rounded-lg bg-white/8 hover:bg-white/15 text-[#A3E635] font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Hash size={13} /> Zmiana (#{player.num})
            </button>
          </div>
        )}
      </div>
      </>
      )}
    </BottomSheet>
  );
}
