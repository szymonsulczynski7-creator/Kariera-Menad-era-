import { useEffect, useRef, useState } from 'react';
import type { ReactNode, TouchEvent as ReactTouchEvent } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface BottomSheetProps {
  open?: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  headerLeft?: ReactNode;
  maxWidthClass?: string;
  ariaLabel: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function BottomSheet({
  open = true,
  onClose,
  title,
  subtitle,
  headerLeft,
  maxWidthClass = 'sm:max-w-xl',
  ariaLabel,
  children,
  footer,
}: BottomSheetProps) {
  const [dragOffset, setDragOffset] = useState(0);
  const startYRef = useRef<number | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const canDragFromBodyRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const beginTouch = (clientY: number, fromHandle: boolean) => {
    const scrollTop = bodyRef.current?.scrollTop ?? 0;
    if (!fromHandle && scrollTop > 4) {
      canDragFromBodyRef.current = false;
      startYRef.current = null;
      return;
    }
    canDragFromBodyRef.current = true;
    startYRef.current = clientY;
  };

  const handleTouchStart = (e: ReactTouchEvent, fromHandle: boolean) => {
    const t = e.touches[0];
    if (!t) return;
    beginTouch(t.clientY, fromHandle);
  };

  const handleTouchMove = (e: ReactTouchEvent) => {
    if (startYRef.current === null || !canDragFromBodyRef.current) return;
    const t = e.touches[0];
    if (!t) return;
    const delta = t.clientY - startYRef.current;
    if (delta > 0) {
      setDragOffset(Math.min(delta, 360));
    } else {
      setDragOffset(0);
    }
  };

  const handleTouchEnd = () => {
    if (dragOffset > 90) {
      setDragOffset(0);
      startYRef.current = null;
      onClose();
      return;
    }
    setDragOffset(0);
    startYRef.current = null;
    canDragFromBodyRef.current = false;
  };

  const content = (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 overscroll-contain fc-fade-enter"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className={`w-full ${maxWidthClass} bg-[#131822] border-t sm:border border-white/12 rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden overscroll-contain fc-sheet-enter`}
        style={{
          transform: dragOffset > 0 ? `translate3d(0, ${dragOffset}px, 0)` : undefined,
          transition: dragOffset > 0 ? 'none' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* iOS Drag Handle (touch-action: none prevents Safari pull-to-refresh) */}
        <div
          onTouchStart={(e) => handleTouchStart(e, true)}
          className="pt-3 pb-1.5 flex justify-center shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <span aria-hidden="true" className="w-11 h-1.5 rounded-full bg-white/25" />
        </div>

        {(title || headerLeft) && (
          <div
            onTouchStart={(e) => handleTouchStart(e, true)}
            className="px-5 pt-1.5 pb-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0 touch-none select-none"
          >
            <div className="flex items-center gap-3 min-w-0">
              {headerLeft}
              <div className="min-w-0">
                {subtitle && (
                  <div className="text-xs text-[#9ca8ba] truncate">{subtitle}</div>
                )}
                {title && (
                  <h2 className="font-display text-2xl text-[#f4f7f5] leading-tight truncate">
                    {title}
                  </h2>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Zamknij panel"
              className="w-11 h-11 rounded-full bg-white/8 hover:bg-white/15 grid place-items-center text-[#d5dde8] shrink-0 transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        )}

        <div
          ref={bodyRef}
          onTouchStart={(e) => handleTouchStart(e, false)}
          className={`flex-1 overflow-y-auto px-5 pt-4 space-y-4 overscroll-contain ${
            footer ? 'pb-4' : 'pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]'
          }`}
        >
          {children}
        </div>

        {footer && (
          <div className="px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] border-t border-white/10 bg-[#0d1118]/90 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
