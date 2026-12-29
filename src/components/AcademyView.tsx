import { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { TRAINING_OPTS, ensureUniqueNumbers } from '../game/data';
import { fitBench } from '../game/engine';
import { generateTransferSocialPosts } from '../game/social';
import type { CareerState, Player, TrainingKey } from '../game/types';
import { PlayerCard } from './PlayerCard';
import { PlayerDetailSheet } from './PlayerDetailSheet';

interface AcademyViewProps {
  state: CareerState;
  onChange: (next: CareerState) => void;
}

export function AcademyView({ state, onChange }: AcademyViewProps) {
  const [previewPlayer, setPreviewPlayer] = useState<Player | null>(null);
  const nextReportIn = 4 - (state.round % 4);

  const promote = (p: Player) => {
    const next = structuredClone(state);
    next.squads[state.club] = ensureUniqueNumbers([...next.squads[state.club], p]);
    next.youth = next.youth.filter((x) => x.id !== p.id);
    next.bench = fitBench(next);
    next.socialFeed = [
      ...generateTransferSocialPosts(next, p, 'promote', 0),
      ...(next.socialFeed || []),
    ].slice(0, 60);
    next.news = `Awansowano z akademii do pierwszego zespołu: ${p.n}.`;
    onChange(next);
    setPreviewPlayer(null);
  };

  return (
    <div className="space-y-6 fc-view-enter">
      <div>
        <h2 className="font-display text-3xl text-[#f4f7f5]">Trening i akademia</h2>
        <p className="text-sm text-[#9ca8ba]">
          Wybierz główny kierunek treningu drużyny oraz monitoruj postępy juniorów.
        </p>
      </div>

      <section className="space-y-3">
        <h3 className="font-display text-2xl text-[#f4f7f5]">Plan treningowy</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {(Object.keys(TRAINING_OPTS) as TrainingKey[]).map((key) => {
            const opt = TRAINING_OPTS[key];
            const active = state.training === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChange({ ...state, training: key })}
                className={`fc-tile rounded-2xl p-4 text-left border ${
                  active
                    ? 'bg-[#17212c] border-[#A3E635]'
                    : 'bg-[#131822]/90 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xl text-[#f4f7f5]">{opt.name}</span>
                  <span
                    className={`text-xs font-semibold ${
                      active ? 'text-[#A3E635]' : 'text-[#7b8799]'
                    }`}
                  >
                    {active ? 'Aktywny' : 'Wybierz'}
                  </span>
                </div>
                <p className="text-xs text-[#9ca8ba] mt-2 leading-relaxed">{opt.desc}</p>
                <p className="text-[11px] text-[#7b8799] mt-2">
                  Fokus: {opt.positions}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-display text-2xl text-[#f4f7f5]">
            Akademia juniorów ({state.youth.length})
          </h3>
          <span className="text-xs text-[#9ca8ba] tabular-nums">
            {state.scout
              ? `Skaut wróci z raportem za ${state.scout} kol.`
              : `Kolejny raport z akademii za ${nextReportIn} kol.`}
          </span>
        </div>

        {state.youth.length === 0 ? (
          <div className="fc-card rounded-2xl p-8 text-center space-y-2">
            <GraduationCap size={32} className="mx-auto text-[#7b8799]" />
            <p className="font-semibold text-[#f4f7f5]">Brak juniorów w raporcie</p>
            <p className="text-sm text-[#9ca8ba]">
              Nowi wychowankowie pojawiają się co 4 kolejki albo po wysłaniu skauta z zakładki Transfery.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {state.youth.map((p) => (
              <PlayerCard
                key={p.id}
                p={p}
                clubId={state.club}
                subtitleExtra={`Potencjał ${p.pot}`}
                onClick={() => setPreviewPlayer(p)}
                right={
                  <button
                    type="button"
                    onClick={() => promote(p)}
                    className="h-10 px-3.5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    Awansuj
                  </button>
                }
              />
            ))}
          </div>
        )}
      </section>

      <PlayerDetailSheet
        player={previewPlayer}
        clubId={state.club}
        clubNameOverride="Akademia juniorów"
        onClose={() => setPreviewPlayer(null)}
        actions={
          previewPlayer ? (
            <button
              type="button"
              onClick={() => promote(previewPlayer)}
              className="w-full h-11 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-bold text-sm"
            >
              Awansuj do pierwszego zespołu
            </button>
          ) : undefined
        }
      />
    </div>
  );
}
