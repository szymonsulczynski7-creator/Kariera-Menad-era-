import { BriefcaseMedical, Building2, Dumbbell, Hand, UserCheck } from 'lucide-react';
import { CLUBS, formatMoney } from '../game/data';
import {
  DEFAULT_FACILITIES,
  DEFAULT_STAFF,
  getFacilityUpgradeCost,
  getStaffHireCost,
  hireStaffMember,
  upgradeFacility,
} from '../game/office_features';
import type { CareerState, StaffState } from '../game/types';
import { BottomSheet } from './BottomSheet';

interface FacilitiesSheetProps {
  open: boolean;
  state: CareerState;
  onChange: (next: CareerState) => void;
  onClose: () => void;
}

export function FacilitiesSheet({
  open,
  state,
  onChange,
  onClose,
}: FacilitiesSheetProps) {
  const clubBudget = CLUBS[state.club]?.budget ?? 15;
  const fac = state.facilities || DEFAULT_FACILITIES;
  const staff = state.staff || DEFAULT_STAFF;

  const stadiumCost = getFacilityUpgradeCost('stadium', fac.stadium, clubBudget);
  const trainingCost = getFacilityUpgradeCost('training', fac.training, clubBudget);

  const staffRows: Array<{
    key: keyof StaffState;
    title: string;
    desc: string;
    Icon: typeof UserCheck;
  }> = [
    {
      key: 'assistant',
      title: 'Asystent Trenera',
      desc: 'Głębsza analiza słabości rywala przed meczem oraz +1 morale po zwycięstwie.',
      Icon: UserCheck,
    },
    {
      key: 'gkCoach',
      title: 'Trener Bramkarzy',
      desc: '+2 efektywny OVR bramkarza w każdym meczu i szybszy rozwój golkiperów.',
      Icon: Hand,
    },
    {
      key: 'doctor',
      title: 'Lekarz Klubowy',
      desc: 'Skraca czas trwania każdej nowej kontuzji o połowę (np. z 4 do 2 tygodni).',
      Icon: BriefcaseMedical,
    },
  ];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      maxWidthClass="sm:max-w-2xl"
      ariaLabel="Klub i Obiekty"
      subtitle={`Dostępny budżet: ${formatMoney(state.budget)}`}
      title="Klub, Obiekty i Sztab"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="w-full h-11 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-bold text-sm"
        >
          Gotowe
        </button>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2.5">
          <h3 className="font-display text-xl text-[#f4f7f5]">Rozbudowa obiektów (poziom 1–5)</h3>

          {/* Stadium */}
          <div className="rounded-2xl bg-[#0A0D12]/80 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#A3E635]/15 text-[#A3E635] grid place-items-center shrink-0">
                <Building2 size={18} />
              </div>
              <div>
                <div className="font-semibold text-sm text-[#f4f7f5] tabular-nums">
                  Stadion · Poziom {fac.stadium}/5
                </div>
                <p className="text-xs text-[#9ca8ba] mt-0.5">
                  Zwiększa wpływy z biletów po każdym meczu domowym (+{formatMoney(0.25 + (fac.stadium - 1) * 0.35)} / mecz).
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={fac.stadium >= 5 || state.budget < stadiumCost}
              onClick={() => {
                const next = upgradeFacility(state, 'stadium');
                if (next) onChange(next);
              }}
              className="h-10 px-4 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] disabled:opacity-35 text-[#0A0D12] text-xs font-bold whitespace-nowrap shrink-0 tabular-nums"
            >
              {fac.stadium >= 5 ? 'Maksymalny' : `Rozbuduj (${formatMoney(stadiumCost)})`}
            </button>
          </div>

          {/* Training Ground */}
          <div className="rounded-2xl bg-[#0A0D12]/80 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 grid place-items-center shrink-0">
                <Dumbbell size={18} />
              </div>
              <div>
                <div className="font-semibold text-sm text-[#f4f7f5] tabular-nums">
                  Ośrodek Treningowy · Poziom {fac.training}/5
                </div>
                <p className="text-xs text-[#9ca8ba] mt-0.5">
                  Przyspiesza przyrost OVR w trakcie sezonu i podnosi jakość juniorów z Akademii.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={fac.training >= 5 || state.budget < trainingCost}
              onClick={() => {
                const next = upgradeFacility(state, 'training');
                if (next) onChange(next);
              }}
              className="h-10 px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-35 text-[#0A0D12] text-xs font-bold whitespace-nowrap shrink-0 tabular-nums"
            >
              {fac.training >= 5 ? 'Maksymalny' : `Ulepsz (${formatMoney(trainingCost)})`}
            </button>
          </div>
        </div>

        {/* Coaching & Medical Staff */}
        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <h3 className="font-display text-xl text-[#f4f7f5]">Sztab szkoleniowy i medyczny</h3>

          <div className="space-y-2.5">
            {staffRows.map(({ key, title, desc, Icon }) => {
              const hired = Boolean(staff[key]);
              const cost = getStaffHireCost(key, clubBudget);
              return (
                <div
                  key={key}
                  className="rounded-2xl bg-[#0A0D12]/80 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${
                        hired
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-white/8 text-[#9ca8ba]'
                      }`}
                    >
                      <Icon size={18} />
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-[#f4f7f5]">{title}</div>
                      <p className="text-xs text-[#9ca8ba] mt-0.5">{desc}</p>
                    </div>
                  </div>

                  {hired ? (
                    <span className="h-9 px-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-bold grid place-items-center shrink-0">
                      Zatrudniony
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={state.budget < cost}
                      onClick={() => {
                        const next = hireStaffMember(state, key);
                        if (next) onChange(next);
                      }}
                      className="h-10 px-4 rounded-xl bg-white/12 hover:bg-white/20 disabled:opacity-35 text-[#f4f7f5] text-xs font-bold whitespace-nowrap shrink-0 tabular-nums"
                    >
                      Zatrudnij ({formatMoney(cost)})
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
