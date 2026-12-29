import { Mic } from 'lucide-react';
import type { PressConference, PressOption } from '../game/types';
import { BottomSheet } from './BottomSheet';

interface PressConferenceSheetProps {
  conference: PressConference | null;
  onAnswer: (option: PressOption) => void;
  onClose: () => void;
}

export function PressConferenceSheet({
  conference,
  onAnswer,
  onClose,
}: PressConferenceSheetProps) {
  if (!conference) return null;

  return (
    <BottomSheet
      open={Boolean(conference)}
      onClose={onClose}
      maxWidthClass="sm:max-w-xl"
      ariaLabel="Konferencja prasowa"
      headerLeft={
        <div className="w-10 h-10 rounded-xl bg-[#A3E635]/15 text-[#A3E635] grid place-items-center shrink-0">
          <Mic size={19} />
        </div>
      }
      subtitle={`${conference.reporter} · ${conference.outlet}`}
      title="Konferencja prasowa"
    >
      <div className="rounded-2xl bg-[#0A0D12]/80 border border-white/10 p-4 text-sm text-[#f4f7f5] leading-relaxed italic">
        „{conference.question}”
      </div>

      <div className="space-y-2.5">
        <div className="text-xs text-[#9ca8ba]">Wybierz odpowiedź przed kamerami:</div>
        {conference.options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onAnswer(opt)}
            className="fc-tile w-full text-left rounded-2xl bg-[#0A0D12]/70 hover:bg-[#182230] border border-white/10 hover:border-[#A3E635]/60 p-4 space-y-1.5 transition-colors"
          >
            <div className="font-semibold text-sm text-[#f4f7f5]">{opt.label}</div>
            <p className="text-xs text-[#9ca8ba]">„{opt.quote}”</p>
            <div className="text-[11px] font-semibold text-[#A3E635] tabular-nums pt-0.5">
              Morale {opt.moraleDelta >= 0 ? `+${opt.moraleDelta}` : opt.moraleDelta}% · Zaufanie{' '}
              {opt.trustDelta >= 0 ? `+${opt.trustDelta}` : opt.trustDelta}%
            </div>
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}
