import { useEffect, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, TouchEvent as ReactTouchEvent } from 'react';
import { BriefcaseMedical } from 'lucide-react';
import { CLUBS, POS_LABEL, getPreferredFoot, pitchPlayerName } from '../game/data';
import { getPlayerFormMod } from '../game/form';
import { markPlayerPhotoBroken, usePlayerPhoto } from '../game/mediaCache';
import { getNation, isNationId, nationCodeOf } from '../game/nations';
import { getPlayerPlayStyle } from '../game/playstyles';
import type { Player, Position } from '../game/types';
import { FormArrowBadge } from './MomentumBadge';
import { PlayStyleGlyph } from './PlayerDetailSheet';

export interface MiniPitchCardProps {
  player?: Player;
  slotPos?: Position;
  clubId: string;
  captainId?: number;
  viewMode: 'ovr' | 'condition';
  penalty?: number;
  outOfPosSeverity?: 'none' | 'yellow' | 'red';
  selected?: boolean;
  isDropHover?: boolean;
  isDragging?: boolean;
  compact?: boolean;
  onClick?: () => void;
  onTouchStart?: (e: ReactTouchEvent) => void;
  onMouseDown?: (e: ReactMouseEvent) => void;
  dataPitchSlot?: number;
  roleBadge?: string;
  instructionBadge?: string;
}

const POS_BADGE_COLORS: Record<Position, { label: string; cls: string }> = {
  B: { label: 'BR', cls: 'bg-amber-500/90 text-[#0A0D12]' },
  O: { label: 'OB', cls: 'bg-sky-400/90 text-[#0A0D12]' },
  P: { label: 'PO', cls: 'bg-emerald-400/90 text-[#0A0D12]' },
  N: { label: 'NA', cls: 'bg-rose-400/90 text-[#0A0D12]' },
};

export function MiniPitchCard({
  player,
  slotPos,
  clubId,
  captainId,
  viewMode,
  penalty = 0,
  outOfPosSeverity = 'none',
  selected = false,
  isDropHover = false,
  isDragging = false,
  compact = false,
  onClick,
  onTouchStart,
  onMouseDown,
  dataPitchSlot,
  roleBadge,
  instructionBadge,
}: MiniPitchCardProps) {
  const club = CLUBS[clubId];
  const nat = isNationId(clubId) ? getNation(nationCodeOf(clubId)) : null;
  const primary = club?.primary || nat?.color1 || '#2563eb';
  const secondary = club?.secondary || nat?.color2 || '#0f172a';
  const stripe = club?.stripe || '#A3E635';

  const [imgFailed, setImgFailed] = useState(false);
  const photoUrl = usePlayerPhoto(player?.n, club?.name, Boolean(player), true);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl, player?.id]);

  if (!player) {
    const emptyPos = slotPos ? POS_BADGE_COLORS[slotPos] : POS_BADGE_COLORS.P;
    return (
      <button
        type="button"
        data-pitch-slot={dataPitchSlot}
        onClick={onClick}
        className={`group flex flex-col items-center select-none touch-none focus-visible:outline-none ${
          compact ? 'w-full' : 'w-[66px] sm:w-[78px]'
        }`}
      >
        <div
          className={`w-full rounded-xl border-2 border-dashed px-1.5 py-2 flex flex-col items-center justify-center gap-1 transition-all ${
            isDropHover
              ? 'border-[#A3E635] bg-[#A3E635]/20 scale-110'
              : selected
                ? 'border-amber-300 bg-amber-300/15 scale-105'
                : 'border-white/35 bg-[#0A0D12]/65 hover:border-white/60'
          }`}
          style={{ minHeight: compact ? 82 : 76 }}
        >
          <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold leading-none ${emptyPos.cls}`}>
            {emptyPos.label}
          </span>
          <span className="text-[10px] text-[#9ca8ba] font-medium">Wolne</span>
        </div>
      </button>
    );
  }

  const posInfo = POS_BADGE_COLORS[player.p] || POS_BADGE_COLORS.P;
  const foot = getPreferredFoot(player);
  const isCaptain = captainId !== undefined && player.id === captainId;
  const formMod = getPlayerFormMod(player);
  const playStyle = getPlayerPlayStyle(player);
  const effectiveOvr = Math.max(40, Math.min(99, player.o + formMod - penalty));
  const staminaPct = Math.max(0, Math.min(100, player.f));
  const staminaColor =
    staminaPct >= 75 ? '#10B981' : staminaPct >= 50 ? '#F59E0B' : '#EF4444';

  const goals = player.goals || 0;
  const assists = player.assists || 0;
  const yellows = player.yellows || 0;
  const hasCardAlert = (player.susp ?? 0) > 0 || yellows > 0;
  const displayName = pitchPlayerName(player.n);
  const nameSizeClass =
    displayName.length > 11
      ? 'text-[8px] sm:text-[8.5px] tracking-tighter'
      : displayName.length > 9
        ? 'text-[8.5px] sm:text-[9px] tracking-tight'
        : 'text-[9px] sm:text-[10px]';

  return (
    <button
      type="button"
      data-pitch-slot={dataPitchSlot}
      onClick={onClick}
      onTouchStart={onTouchStart}
      onMouseDown={onMouseDown}
      className={`group flex flex-col items-center select-none touch-none cursor-grab active:cursor-grabbing focus-visible:outline-none transition-transform duration-150 ${
        compact ? 'w-full' : 'w-[66px] sm:w-[78px]'
      } ${
        isDragging
          ? 'opacity-35 scale-90'
          : isDropHover
            ? 'scale-115 z-30'
            : selected
              ? 'scale-105 z-20'
              : 'hover:scale-105'
      }`}
    >
      {/* Main Mini-Card Frame */}
      <div
        className={`relative w-full rounded-xl overflow-hidden border shadow-lg transition-colors ${
          isDropHover
            ? 'bg-[#17281d] border-[#A3E635] ring-2 ring-[#A3E635]/70'
            : selected
              ? 'bg-[#17212e] border-amber-300 ring-2 ring-amber-300/45'
              : 'bg-gradient-to-b from-[#161d29] to-[#0b0f17] border-white/22 group-hover:border-white/45'
        }`}
      >
        {/* Top Row: Colored Position Badge + Foot on Left, OVR + Form Arrow on Right */}
        <div className="flex items-start justify-between px-1 pt-0.5 gap-0.5">
          <div className="flex items-center gap-0.5 shrink-0">
            <span
              className={`px-1 py-[1px] rounded text-[8px] font-extrabold leading-tight tracking-tight ${posInfo.cls}`}
              title={`Pozycja: ${POS_LABEL[player.p]}`}
            >
              {posInfo.label}
            </span>
            <span
              className={`px-1 py-[1px] rounded text-[8px] font-bold leading-tight border ${
                foot === 'L'
                  ? 'bg-violet-500/25 border-violet-300/40 text-violet-200'
                  : 'bg-white/10 border-white/15 text-[#d5dde8]'
              }`}
              title={foot === 'L' ? 'Lepsza noga: Lewa' : 'Lepsza noga: Prawa'}
            >
              {foot}
            </span>
          </div>

          <div className="text-right leading-none shrink-0">
            {viewMode === 'ovr' ? (
              <div className="flex flex-col items-end">
                <div className="flex items-center gap-0.5">
                  <span
                    className={`font-display text-[15px] sm:text-base leading-none tabular-nums ${
                      penalty > 0 ? 'text-amber-300' : 'text-[#f4f7f5]'
                    }`}
                  >
                    {effectiveOvr}
                  </span>
                  {formMod !== 0 && <FormArrowBadge p={player} compact />}
                </div>
                {penalty > 0 && (
                  <span
                    className={`inline-flex items-center gap-[1px] px-1 rounded text-[7px] font-black leading-tight tabular-nums ${
                      outOfPosSeverity === 'red'
                        ? 'bg-red-500 text-white'
                        : 'bg-amber-400 text-[#0A0D12]'
                    }`}
                    title={
                      outOfPosSeverity === 'red'
                        ? `Obca pozycja: -${penalty} OVR`
                        : `Zbliżona pozycja: -${penalty} OVR`
                    }
                  >
                    <span>!</span>
                    <span>-{penalty}</span>
                  </span>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-end">
                <span
                  className="font-display text-[13px] leading-none tabular-nums"
                  style={{ color: staminaColor }}
                >
                  {staminaPct}%
                </span>
                <FormArrowBadge p={player} compact />
              </div>
            )}
          </div>
        </div>

        {/* Center: Player Cutout Photo (or Stylized Silhouette & Kit Fallback) */}
        <div className="relative flex items-center justify-center pt-[1px]">
          {photoUrl && !imgFailed ? (
            <div
              className={`relative overflow-hidden rounded-lg bg-[#0d1420]/70 border border-white/10 ${
                compact ? 'w-8 h-8' : 'w-[30px] h-[30px] sm:w-9 sm:h-9'
              }`}
            >
              <img
                src={photoUrl}
                alt={player.n}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => {
                  setImgFailed(true);
                  markPlayerPhotoBroken(player.n);
                }}
                className="w-full h-full object-contain object-bottom"
              />
              <span className="absolute bottom-0 right-0 px-1 py-[0.5px] rounded-tl-md bg-[#0A0D12]/65 backdrop-blur-[2px] border-t border-l border-white/25 text-[7.5px] font-extrabold text-white leading-tight tabular-nums shadow-sm">
                {player.num}
              </span>
            </div>
          ) : (
            <svg
              viewBox="0 0 48 32"
              className={compact ? 'w-10 h-7' : 'w-9 h-[25px] sm:w-10 sm:h-7'}
              aria-hidden="true"
            >
              {/* Shoulders / Jersey */}
              <path
                d="M9 31 C10 20 16 17.5 24 17.5 C32 17.5 38 20 39 31 Z"
                fill={primary}
                stroke={secondary}
                strokeWidth="1.4"
              />
              {/* Jersey Collar / Stripe accent */}
              <path
                d="M19 18 L24 22.5 L29 18"
                fill="none"
                stroke={stripe}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              {/* Neck + Head Silhouette */}
              <rect x="21.5" y="12.5" width="5" height="5" rx="2" fill="#d7b497" />
              <circle cx="24" cy="8.2" r="5.8" fill="#d7b497" />
              {/* Hair cap */}
              <path
                d="M18.2 7.8 C18.2 3.8 21 2.2 24 2.2 C27 2.2 29.8 3.8 29.8 7.8 C28.4 5.8 26 5.2 24 5.2 C22 5.2 19.6 5.8 18.2 7.8 Z"
                fill="#1f2937"
              />
              {/* Subtle Kit Number */}
              <text
                x="24"
                y="29.5"
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="800"
                fill="#ffffff"
                stroke="#000000"
                strokeWidth="1.8"
                paintOrder="stroke"
                style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
              >
                {player.num}
              </text>
            </svg>
          )}

          {/* Left Overlay Micro-Icons: Captain Armband + Injury/Cards */}
          <div className="absolute left-1 bottom-0.5 flex flex-col items-start gap-0.5">
            {isCaptain && (
              <span
                title="Kapitan drużyny"
                className="px-1 py-[0.5px] rounded-[4px] bg-amber-400 text-[#0A0D12] text-[8px] font-black leading-tight shadow"
              >
                C
              </span>
            )}
            {player.inj > 0 && (
              <span
                title={`Kontuzja: ${player.inj} tyg.`}
                className="px-0.5 rounded bg-red-600/90 text-white text-[8px] font-bold flex items-center"
              >
                <BriefcaseMedical size={8} />
              </span>
            )}
            {hasCardAlert && (
              <span
                title={
                  (player.susp ?? 0) > 0
                    ? 'Zawieszony na kolejny mecz'
                    : `Żółte kartki: ${yellows}`
                }
                className="inline-flex items-center gap-[1px] bg-[#0A0D12]/80 px-0.5 rounded"
              >
                <span
                  className={`inline-block w-1.5 h-2.5 rounded-[1px] ${
                    (player.susp ?? 0) > 0 ? 'bg-red-500' : 'bg-amber-400'
                  }`}
                />
                {(player.susp ?? 0) === 0 && yellows > 1 && (
                  <span className="text-[7px] font-bold text-amber-300 leading-none">
                    {yellows}
                  </span>
                )}
              </span>
            )}
          </div>

          {/* Right Overlay Micro-Icons: Goals & Assists */}
          {(goals > 0 || assists > 0) && (
            <div className="absolute right-1 bottom-0.5 flex items-center gap-0.5">
              {goals > 0 && (
                <span
                  title={`Gole: ${goals}`}
                  className="inline-flex items-center gap-[1px] px-1 py-[0.5px] rounded bg-[#0A0D12]/85 text-[#A3E635] text-[7.5px] font-bold leading-none tabular-nums"
                >
                  ⚽{goals}
                </span>
              )}
              {assists > 0 && (
                <span
                  title={`Asysty: ${assists}`}
                  className="inline-flex items-center gap-[1px] px-1 py-[0.5px] rounded bg-[#0A0D12]/85 text-sky-300 text-[7.5px] font-bold leading-none tabular-nums"
                >
                  A{assists}
                </span>
              )}
            </div>
          )}
        </div>

        {/* 1 Main PlayStyle Strip */}
        <div
          className={`w-full px-0.5 py-[1px] flex items-center justify-center gap-0.5 border-t border-white/8 bg-[#0b1018]/90 ${playStyle.colorClass}`}
          title={`PlayStyle: ${playStyle.label} — ${playStyle.desc}`}
        >
          <PlayStyleGlyph icon={playStyle.icon} size={8} className="shrink-0" />
          <span className="text-[7.5px] sm:text-[8px] font-semibold leading-none whitespace-nowrap">
            {playStyle.shortLabel}
          </span>
        </div>

        {/* Bottom Surname Bar */}
        <div
          className={`w-full px-0.5 py-[1.5px] text-center border-t border-white/10 ${
            isDropHover
              ? 'bg-[#A3E635] text-[#0A0D12]'
              : selected
                ? 'bg-amber-300/90 text-[#0A0D12]'
                : 'bg-[#070a10]/95 text-[#f4f7f5]'
          }`}
        >
          <div className={`${nameSizeClass} font-bold leading-tight whitespace-nowrap`}>
            {displayName}
          </div>
        </div>
      </div>

      {/* Stamina Bar Directly Below Card */}
      <div
        className="w-[88%] h-1 mt-0.5 rounded-full bg-[#0A0D12]/85 border border-white/15 overflow-hidden shadow-sm"
        title={`Kondycja: ${staminaPct}%`}
      >
        <div
          className="h-full rounded-full fc-bar-fill"
          style={{
            width: `${staminaPct}%`,
            backgroundColor: staminaColor,
          }}
        />
      </div>

      {/* Compact Tactical Role & Instruction Badge (freeform / assigned instructions) */}
      {(roleBadge || instructionBadge) && (
        <div className="mt-0.5 flex flex-col items-center gap-[1px] max-w-[88px] pointer-events-none">
          {roleBadge && (
            <span className="px-1.5 py-[0.5px] rounded bg-[#0A0D12]/90 border border-[#A3E635]/50 text-[#A3E635] text-[7.5px] font-extrabold leading-tight whitespace-nowrap shadow-sm">
              {roleBadge}
            </span>
          )}
          {instructionBadge && (
            <span
              className="px-1.5 py-[0.5px] rounded bg-[#131822]/95 border border-emerald-400/45 text-emerald-300 text-[7px] font-bold leading-tight whitespace-nowrap max-w-[92px] truncate shadow-sm"
              title={instructionBadge}
            >
              {instructionBadge}
            </span>
          )}
        </div>
      )}
    </button>
  );
}
