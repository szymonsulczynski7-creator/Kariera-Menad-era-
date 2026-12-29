import { useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, ReactNode, TouchEvent as ReactTouchEvent } from 'react';
import { BriefcaseMedical, GripVertical, Hash } from 'lucide-react';
import { CLUBS, POS_LABEL } from '../game/data';
import { getPlayerFormMod } from '../game/form';
import { markPlayerPhotoBroken, usePlayerPhoto } from '../game/mediaCache';
import { getPlayerPlayStyle } from '../game/playstyles';
import type { Player } from '../game/types';
import { FormArrowBadge } from './MomentumBadge';
import { PlayStyleGlyph } from './PlayerDetailSheet';

interface DragHandleProps {
  onTouchStart: (e: ReactTouchEvent) => void;
  onMouseDown?: (e: ReactMouseEvent) => void;
}

interface PlayerCardProps {
  p: Player;
  clubId: string;
  selected?: boolean;
  isDragging?: boolean;
  subtitleExtra?: string;
  subtitleLeft?: ReactNode;
  onClick?: () => void;
  onEditNumber?: () => void;
  dragHandleProps?: DragHandleProps;
  right?: ReactNode;
}

export function PlayerCard({
  p,
  clubId,
  selected = false,
  isDragging = false,
  subtitleExtra,
  subtitleLeft,
  onClick,
  onEditNumber,
  dragHandleProps,
  right,
}: PlayerCardProps) {
  const club = CLUBS[clubId];
  const primary = club?.primary || '#1e2636';
  const secondary = club?.secondary || '#131822';
  const stripe = club?.stripe || '#A3E635';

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

  const staminaColor =
    p.f >= 75 ? '#10B981' : p.f >= 55 ? '#F59E0B' : '#EF4444';
  const playStyle = getPlayerPlayStyle(p);
  const formMod = getPlayerFormMod(p);
  const InteractiveTag = onClick ? 'button' : 'div';

  const renderAvatarVisual = () => {
    if (showPhoto && photoUrl) {
      return (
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
          <span
            className="absolute bottom-0.5 left-0.5 px-1 min-w-[16px] h-4 rounded-[5px] bg-[#0A0D12]/90 border border-white/25 font-display text-[11px] leading-none flex items-center justify-center text-white tabular-nums shadow"
          >
            {p.num}
          </span>
        </div>
      );
    }
    return (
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
    );
  };

  return (
    <div
      ref={cardRef}
      className={`fc-tile relative flex items-center gap-3 rounded-2xl px-3.5 py-3 border ${
        isDragging
          ? 'bg-[#17261f] border-[#A3E635] opacity-60 scale-[0.98]'
          : selected
            ? 'bg-[#17212c] border-[#A3E635]/70'
            : 'bg-[#131822]/90 border-white/10 hover:border-white/25'
      }`}
    >
      {dragHandleProps && (
        <button
          type="button"
          aria-label={`Przeciągnij ${p.n} na boisko`}
          title="Chwyć i przeciągnij na boisko"
          onTouchStart={dragHandleProps.onTouchStart}
          onMouseDown={dragHandleProps.onMouseDown}
          className="touch-none select-none cursor-grab active:cursor-grabbing p-1.5 -ml-1.5 rounded-xl text-[#7b8799] hover:text-[#A3E635] shrink-0 min-h-[44px] flex items-center"
        >
          <GripVertical size={17} />
        </button>
      )}

      {/* Player Cutout Photo (or Jersey Fallback) + Squad Number */}
      {onEditNumber ? (
        <button
          type="button"
          title="Zmień numer na koszulce"
          onClick={onEditNumber}
          className="relative w-12 h-12 shrink-0 rounded-xl hover:ring-2 hover:ring-[#A3E635] transition-all"
        >
          {renderAvatarVisual()}
          <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#131822] border border-white/20 grid place-items-center text-[#c7d1de] shadow">
            <Hash size={9} />
          </span>
        </button>
      ) : (
        <div
          onTouchStart={dragHandleProps?.onTouchStart}
          onMouseDown={dragHandleProps?.onMouseDown}
          className={`relative w-12 h-12 shrink-0 ${
            dragHandleProps ? 'touch-none select-none cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          {renderAvatarVisual()}
        </div>
      )}

      {/* Main Simplified Player Info + Corner OVR */}
      <InteractiveTag
        type={onClick ? 'button' : undefined}
        onClick={onClick}
        className={`flex items-center gap-3 flex-1 min-w-0 text-left ${
          onClick ? 'focus-visible:outline-2 focus-visible:outline-[#A3E635] rounded-xl' : ''
        }`}
      >
        <div className="flex-1 min-w-0 space-y-1">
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
            {!p.susp && Boolean(p.yellows && p.yellows > 0) && (
              <span
                title={`Żółte kartki w sezonie: ${p.yellows} (4 = zawieszenie)`}
                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-300 shrink-0 tabular-nums"
              >
                <span className="inline-block w-1.5 h-2.5 rounded-[1px] bg-amber-400" />
                {p.yellows}
              </span>
            )}
          </div>

          <div className="text-xs text-[#9ca8ba] flex items-center flex-wrap gap-x-1.5 gap-y-0.5 tabular-nums leading-snug">
            <span className="font-semibold text-[#e2e8f0]">{POS_LABEL[p.p]}</span>
            <span aria-hidden="true">·</span>
            <span>{p.a} l.</span>
            {(subtitleLeft || subtitleExtra) && (
              <>
                <span aria-hidden="true">·</span>
                {subtitleLeft}
                {subtitleExtra && <span className="text-[#b8c6d8]">{subtitleExtra}</span>}
              </>
            )}
          </div>

          {p.loanBackTo && (
            <div className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/35 text-[10px] font-semibold text-sky-300 max-w-full truncate">
              Wypożyczony do {CLUBS[p.loanBackTo]?.name || 'klubu'}
            </div>
          )}
          {!p.loanBackTo && p.leavingTo && (
            <div className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-[10px] font-semibold text-amber-300 max-w-full truncate">
              Odchodzi po sezonie do {CLUBS[p.leavingTo]?.name || 'klubu'}
            </div>
          )}

          {/* Primary PlayStyle + Animated Stamina Bar */}
          <div className="flex items-center gap-2.5 pt-0.5">
            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 ${playStyle.colorClass}`}>
              <PlayStyleGlyph icon={playStyle.icon} size={12} />
              <span>{playStyle.label}</span>
            </span>

            <div className="flex items-center gap-1.5 flex-1 min-w-[60px] max-w-[115px]">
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

        {/* Large Corner OVR */}
        <div className="text-right shrink-0 pl-1">
          <div className="flex items-start justify-end gap-1">
            <span className="font-display text-3xl leading-none text-[#f4f7f5] tabular-nums">
              {p.o}
            </span>
            <FormArrowBadge p={p} compact />
          </div>
          <div className="text-[10px] font-semibold tracking-wider text-[#7b8799] mt-0.5 tabular-nums">
            {formMod !== 0 ? `EF ${Math.max(40, Math.min(99, p.o + formMod))}` : 'OVR'}
          </div>
        </div>
      </InteractiveTag>

      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

interface MeterBarProps {
  label: string;
  value: number;
  hint?: string;
}

export function MeterBar({ label, value, hint }: MeterBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const color = clamped >= 65 ? '#A3E635' : clamped >= 40 ? '#F59E0B' : '#EF4444';

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm mb-1.5">
        <span className="text-[#d5dde8] font-medium">{label}</span>
        <span className="tabular-nums font-semibold text-[#f4f7f5]">
          {clamped}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full rounded-full fc-bar-fill"
          style={{ width: `${clamped}%`, backgroundColor: color }}
        />
      </div>
      {hint && <p className="text-xs text-[#7b8799] mt-1">{hint}</p>}
    </div>
  );
}
