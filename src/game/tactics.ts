import { CLUBS, PRESETS } from './data';
import { getClubMomentum } from './form';
import type {
  AttackFocus,
  CareerState,
  DefLineLevel,
  FormKey,
  InPossessionTactic,
  OutOfPossessionTactic,
  PassingStyle,
  PitchCoord,
  Player,
  PlayerInstructionGroup,
  PlayerInstructionId,
  Position,
  PresetStyle,
  PressLevel,
} from './types';
import { FORM_ROWS } from './data';

export interface TacticalPhaseOption<T extends string> {
  id: T;
  label: string;
  short: string;
  desc: string;
  attMod: number;
  defMod: number;
  tempoMod: number;
  widthMod: number;
  pressMod: number;
}

export const IN_POSSESSION_OPTS: TacticalPhaseOption<InPossessionTactic>[] = [
  {
    id: 'wide',
    label: 'Szerokie rozgrywanie',
    short: 'Szeroko',
    desc: 'Rozciąga obronę rywala skrzydłami i tworzy miejsce na dośrodkowania.',
    attMod: 1.1,
    defMod: -0.3,
    tempoMod: 0,
    widthMod: 1.2,
    pressMod: 0,
  },
  {
    id: 'wall',
    label: 'Gra na ścianę',
    short: 'Na ścianę',
    desc: 'Szybkie klepki z napastnikiem tyłem do bramki i utrzymanie piłki pod polem karnym.',
    attMod: 1.3,
    defMod: 0.2,
    tempoMod: -0.4,
    widthMod: -0.6,
    pressMod: 0,
  },
  {
    id: 'behind',
    label: 'Szybkie podania za plecy',
    short: 'Za plecy',
    desc: 'Bezpośrednie prostopadłe piłki za wysoką linię obrony — groźne na kontry.',
    attMod: 1.6,
    defMod: -0.8,
    tempoMod: 1.3,
    widthMod: 0.2,
    pressMod: 0,
  },
  {
    id: 'patient',
    label: 'Atak pozycyjny',
    short: 'Pozycyjny',
    desc: 'Cierpliwa wymiana podań, mniejsze ryzyko straty i oszczędność kondycji.',
    attMod: 0.6,
    defMod: 0.9,
    tempoMod: -1.0,
    widthMod: -0.2,
    pressMod: 0,
  },
];

export const OUT_OF_POSSESSION_OPTS: TacticalPhaseOption<OutOfPossessionTactic>[] = [
  {
    id: 'gegenpress',
    label: 'Gegenpressing po stracie',
    short: 'Gegenpress',
    desc: 'Natychmiastowy doskok po stracie piłki: więcej przechwytów, wyższe zmęczenie.',
    attMod: 0.9,
    defMod: 0.4,
    tempoMod: 0.5,
    widthMod: 0,
    pressMod: 1.4,
  },
  {
    id: 'midblock',
    label: 'Średni blok w centrum',
    short: 'Średni blok',
    desc: 'Zagęszczenie środka pola na własnej połowie i kontrola półprzestrzeni.',
    attMod: 0.2,
    defMod: 1.1,
    tempoMod: 0,
    widthMod: -0.5,
    pressMod: 0.2,
  },
  {
    id: 'lowblock',
    label: 'Cofnięcie pod pole karne',
    short: 'Niskie zasieki',
    desc: 'Maksymalna szczelność pod własną bramką, idealne do obrony wyniku.',
    attMod: -0.9,
    defMod: 2.1,
    tempoMod: -0.5,
    widthMod: 0,
    pressMod: -1.2,
  },
  {
    id: 'wingtrap',
    label: 'Pułapka na skrzydłach',
    short: 'Pułapka boczna',
    desc: 'Spchanie rywali do linii bocznej i agresywne podwajanie skrzydeł.',
    attMod: 0.3,
    defMod: 1.0,
    tempoMod: 0.2,
    widthMod: 0.6,
    pressMod: 0.7,
  },
];

export function getInPossessionMeta(key?: InPossessionTactic) {
  return IN_POSSESSION_OPTS.find((o) => o.id === key) || IN_POSSESSION_OPTS[0];
}

export function getOutOfPossessionMeta(key?: OutOfPossessionTactic) {
  return OUT_OF_POSSESSION_OPTS.find((o) => o.id === key) || OUT_OF_POSSESSION_OPTS[1];
}

export interface RoleFitInfo {
  bonus: -2 | 0 | 2;
  label: string;
  reason: string;
}

export function getRoleFit(p: Player | undefined, role: string): RoleFitInfo {
  if (!p) {
    return { bonus: 0, label: 'Neutralna', reason: 'Brak przypisanego piłkarza.' };
  }
  const pd = p.posDetail;
  // Perfect FC IQ matches (+2 OVR)
  if (role === 'Bramkarz-Libero') {
    if (p.p === 'B' && (p.a <= 30 || p.o >= 78)) {
      return { bonus: 2, label: '+2 Idealna rola', reason: 'Dobra gra nogami i refleks bramkarza.' };
    }
    return p.p === 'B'
      ? { bonus: 0, label: 'Standard (0)', reason: 'Poprawne wykonanie zadań bramkarza.' }
      : { bonus: -2, label: '-2 Słaba rola', reason: 'Zawodnik z pola nie zna zadań bramkarskich.' };
  }
  if (role === 'Bramkarz') {
    return p.p === 'B'
      ? { bonus: 2, label: '+2 Idealna rola', reason: 'Naturalna rola bramkarza.' }
      : { bonus: -2, label: '-2 Słaba rola', reason: 'Zawodnik poza bramką.' };
  }
  if (role === 'Stoper wyprowadzający piłkę') {
    if ((pd === 'ŚO' || pd === 'ŚPD') && (p.o >= 74 || p.a <= 27)) {
      return { bonus: 2, label: '+2 Idealna rola', reason: 'Świetny przegląd pola do wyprowadzenia akcji.' };
    }
    if (p.p === 'N') {
      return { bonus: -2, label: '-2 Złe dopasowanie', reason: 'Napastnik gubi krycie w linii obrony.' };
    }
    return { bonus: 0, label: 'Poprawna (0)', reason: 'Solidne rozegranie z tyłu.' };
  }
  if (role === 'Stoper') {
    if (pd === 'ŚO' || p.p === 'O') {
      return pd === 'ŚO' || !pd
        ? { bonus: 2, label: '+2 Idealna rola', reason: 'Naturalny profil środkowego obrońcy.' }
        : { bonus: 0, label: 'Poprawna (0)', reason: 'Boczny obrońca radzi sobie w bloku.' };
    }
    return { bonus: -2, label: '-2 Złe dopasowanie', reason: 'Brak nawyków stopera.' };
  }
  if (role === 'Boczny obrońca wahadłowy' || role === 'Odwrócony boczny obrońca') {
    if (pd === 'LO' || pd === 'PO' || pd === 'PS' || pd === 'LS') {
      return { bonus: 2, label: '+2 Idealna rola', reason: 'Dynamika i nawyki gry w bocznych sektorach.' };
    }
    if (pd === 'ŚO' && p.a > 29) {
      return { bonus: -2, label: '-2 Za wolny', reason: 'Klasyczny stoper traci dynamikę na wahadle.' };
    }
    return { bonus: 0, label: 'Poprawna (0)', reason: 'Uniwersalne wykonanie zadań bocznych.' };
  }
  if (role === 'Głęboko cofnięty rozgrywający' || role === 'Defensywny pomocnik') {
    if (pd === 'ŚPD' || pd === 'ŚP') {
      return { bonus: 2, label: '+2 Idealna rola', reason: 'Świetne ustawianie się między liniami.' };
    }
    if (p.p === 'N') {
      return { bonus: -2, label: '-2 Złe dopasowanie', reason: 'Brak gry w destrukcji przed obroną.' };
    }
    return { bonus: 0, label: 'Poprawna (0)', reason: 'Poprawne wsparcie drugiej linii.' };
  }
  if (role === 'Box-to-Box') {
    if ((pd === 'ŚP' || p.p === 'P') && p.a <= 31 && p.f >= 72) {
      return { bonus: 2, label: '+2 Idealna rola', reason: 'Wydolność pozwala biegać od pola do pola.' };
    }
    if (p.a >= 34 || p.f < 60) {
      return { bonus: -2, label: '-2 Brak sił', reason: 'Wiek lub zmęczenie ograniczają pressing w obu polach.' };
    }
    return { bonus: 0, label: 'Poprawna (0)', reason: 'Solidna praca w środku pola.' };
  }
  if (role === 'Rozgrywający') {
    if (pd === 'ŚPO' || pd === 'ŚP' || (p.p === 'P' && p.o >= 74)) {
      return { bonus: 2, label: '+2 Idealna rola', reason: 'Kreatywny profil do ostatniego podania.' };
    }
    return p.p === 'O'
      ? { bonus: -2, label: '-2 Złe dopasowanie', reason: 'Obrońca ma mniejszą swobodę kreacji.' }
      : { bonus: 0, label: 'Poprawna (0)', reason: 'Dobre utrzymanie piłki w ataku.' };
  }
  if (role === 'Schodzący napastnik') {
    if (pd === 'LS' || pd === 'PS' || (p.p === 'N' && p.a <= 28)) {
      return { bonus: 2, label: '+2 Idealna rola', reason: 'Szybkie zejścia z boku w pole karne.' };
    }
    if (pd === 'ŚPD' || p.p === 'O') {
      return { bonus: -2, label: '-2 Złe dopasowanie', reason: 'Gracz defensywny nie ma instynktu zejść w szesnastkę.' };
    }
    return { bonus: 0, label: 'Poprawna (0)', reason: 'Aktywne szukanie przestrzeni.' };
  }
  if (role === 'Fałszywa 9') {
    if (pd === 'ŚPO' || (p.p === 'N' && p.o >= 76) || pd === 'LS' || pd === 'PS') {
      return { bonus: 2, label: '+2 Idealna rola', reason: 'Technika pozwala schodzić głęboko i otwierać luki.' };
    }
    return p.p === 'O'
      ? { bonus: -2, label: '-2 Złe dopasowanie', reason: 'Brak zwrotności na pozycji fałszywej 9.' }
      : { bonus: 0, label: 'Poprawna (0)', reason: 'Poprawna gra kombinacyjna.' };
  }
  if (role === 'Odgrywający') {
    if (p.p === 'N' && (p.a >= 25 || p.o >= 74)) {
      return { bonus: 2, label: '+2 Idealna rola', reason: 'Silne zastawienie piłki i gra na ścianę.' };
    }
    return { bonus: 0, label: 'Poprawna (0)', reason: 'Utrzymuje piłkę w ofensywie.' };
  }
  if (role === 'Lis pola karnego') {
    if (p.p === 'N' && p.o >= 72) {
      return { bonus: 2, label: '+2 Idealna rola', reason: 'Instynkt strzelecki w polu karnym.' };
    }
    if (p.p === 'O') {
      return { bonus: -2, label: '-2 Złe dopasowanie', reason: 'Brak wykończenia pod bramką rywala.' };
    }
    return { bonus: 0, label: 'Poprawna (0)', reason: 'Wsparcie wykończenia akcji.' };
  }
  return { bonus: 0, label: 'Poprawna (0)', reason: 'Stabilna rola taktyczna.' };
}

export function getPlannedOpponentStyle(state: CareerState, oppId: string): PresetStyle {
  const styles = Object.keys(PRESETS) as PresetStyle[];
  const oppOvr = CLUBS[oppId]?.ovr ?? 75;
  const myOvr = CLUBS[state.club]?.ovr ?? 75;
  const seed = (state.season * 31 + state.round * 17 + Number(oppId) * 13) % 100;

  if (oppOvr >= myOvr + 5) {
    return seed < 45 ? 'Gegenpressing' : seed < 80 ? 'Tiki-Taka' : 'Gra skrzydłami';
  }
  if (oppOvr <= myOvr - 5) {
    return seed < 45 ? 'Niski blok' : seed < 80 ? 'Kontratak' : 'Zrównoważony';
  }
  return styles[seed % styles.length];
}

export interface OpponentScoutingReport {
  oppStyle: PresetStyle;
  weaknessTitle: string;
  hint: string;
  recommendedCounter: string;
  detailedTip?: string;
}

export function analyzeNextOpponent(
  state: CareerState,
  oppId: string
): OpponentScoutingReport {
  const oppStyle = getPlannedOpponentStyle(state, oppId);
  const oppSquad = state.squads[oppId] || [];
  const oppCBs = oppSquad.filter((p) => p.p === 'O');
  const avgDefAge = oppCBs.length
    ? oppCBs.reduce((s, p) => s + p.a, 0) / oppCBs.length
    : 27;
  const oppMom = getClubMomentum(state, oppId);
  const hasAssistant = Boolean(state.staff?.assistant);

  if (oppStyle === 'Gegenpressing') {
    return {
      oppStyle,
      weaknessTitle: 'Bardzo wysoka linia obrony i agresywny pressing',
      hint: 'Rywal gra wysoką linią i agresywnym pressingiem — ustaw szybkie podania za plecy i kontry!',
      recommendedCounter: 'Z piłką: Za plecy · Tempo 4–5',
      detailedTip: hasAssistant
        ? 'Asystent radzi: daj napastnikom „Wbiegaj za plecy”, a w końcówce wykorzystaj zmęczenie ich pomocników.'
        : undefined,
    };
  }
  if (oppStyle === 'Tiki-Taka') {
    return {
      oppStyle,
      weaknessTitle: 'Wrażliwość na odbiór w centrum i szybkie przejście do ataku',
      hint: 'Rywal długo utrzymuje się przy piłce — zagęść środek lub włącz Gegenpressing po stracie.',
      recommendedCounter: 'Bez piłki: Gegenpressing lub Średni blok',
      detailedTip: hasAssistant
        ? 'Asystent radzi: odetnij rozgrywającego („Krycie ścisłe”) i szukaj szybkich kontr po przechwycie.'
        : undefined,
    };
  }
  if (oppStyle === 'Niski blok') {
    return {
      oppStyle,
      weaknessTitle: 'Głęboka obrona w polu karnym — mało miejsca w środku',
      hint: 'Rywal zamuruje dostęp do bramki — graj szeroko skrzydłami albo cierpliwym atakiem pozycyjnym na ścianę!',
      recommendedCounter: 'Z piłką: Szeroko lub Na ścianę · Kierunek: Skrzydła',
      detailedTip: hasAssistant
        ? 'Asystent radzi: ustaw „Bocznego obrońcę wahadłowego”, aby tworzyć przewagę 2 na 1 przy linii bocznej.'
        : undefined,
    };
  }
  if (oppStyle === 'Kontratak') {
    return {
      oppStyle,
      weaknessTitle: 'Groźne kontry po stracie, słabszy atak pozycyjny',
      hint: 'Uważaj na ich szybkie wyjścia po odbiorze — nie przesadzaj z wysoką linią obrony i kontroluj środek.',
      recommendedCounter: 'Linia obrony 2–3 · Bez piłki: Średni blok',
      detailedTip: hasAssistant
        ? 'Asystent radzi: zostaw obrońców z tyłu i ustaw „Defensywnego pomocnika” jako asekurację przed stoperami.'
        : undefined,
    };
  }
  if (avgDefAge >= 29.5 || oppStyle === 'Gra skrzydłami') {
    return {
      oppStyle,
      weaknessTitle:
        avgDefAge >= 29.5
          ? 'Wolniejsi, doświadczeni stoperzy rywala'
          : 'Otwarte boczne sektory po wyjściach skrzydeł',
      hint:
        avgDefAge >= 29.5
          ? 'Mają wolniejszych stoperów — graj skrzydłami, wrzutkami i dynamicznymi wejściami za plecy!'
          : 'Rywal atakuje szeroko — włącz pułapkę na skrzydłach i kontruj pustą przestrzeń za ich bocznymi.',
      recommendedCounter: 'Z piłką: Szeroko · Bez piłki: Pułapka boczna',
      detailedTip: hasAssistant
        ? oppMom.status === 'crisis'
          ? 'Asystent radzi: rywal jest w kryzysie — przyciśnij ich od 1. minuty wysokim pressingiem!'
          : 'Asystent radzi: użyj ról „Schodzący napastnik”, by atakować strefę między stoperem a bocznym obrońcą.'
        : undefined,
    };
  }

  return {
    oppStyle,
    weaknessTitle:
      oppMom.status === 'crisis'
        ? 'Zachwiana pewność siebie rywala w kryzysie'
        : 'Zrównoważone ustawienie bez wyraźnej przewagi',
    hint:
      oppMom.status === 'crisis'
        ? 'Rywal przechodzi kryzys — narzuć wysokie tempo od początku i poszukaj szybkiego gola!'
        : 'Słaby punkt to przejście rywala z ataku do obrony — wykorzystaj aktywne role Box-to-Box i szerokość gry.',
    recommendedCounter: 'Zrównoważone 3/5 lub Wybór z piłką pod formację',
    detailedTip: hasAssistant
      ? 'Asystent radzi: sprawdź dopasowanie ról FC IQ u zawodników w wyjściowej 11 (+2 OVR bonusu).'
      : undefined,
  };
}

// ---------------------------------------------------------------------------
// Freeform Tactical Board (Drag & Drop), Role Detection & Formation Naming
// ---------------------------------------------------------------------------

export function getDefaultCoordsForFormation(form: FormKey): Record<number, PitchCoord> {
  const rowPattern = FORM_ROWS[form] || FORM_ROWS['4-3-3'] || 'OOOO,PPP,NNN';
  const rows = rowPattern.split(',');
  const cols = ['B', ...rows];
  const totalCols = cols.length;
  const out: Record<number, PitchCoord> = {};
  let idx = 0;
  cols.forEach((row, ci) => {
    const len = row.length;
    for (let k = 0; k < len; k++) {
      out[idx++] = {
        x: ci === 0 ? 7.5 : 23.5 + ((ci - 1) * 63.5) / Math.max(1, totalCols - 2),
        y: ((k + 1) * 100) / (len + 1),
      };
    }
  });
  return out;
}

export function clampPitchCoord(coord: PitchCoord, isGK: boolean): PitchCoord {
  if (isGK) {
    return { x: 7.5, y: 50 };
  }
  return {
    x: Math.max(17, Math.min(92, Math.round(coord.x * 10) / 10)),
    y: Math.max(9, Math.min(91, Math.round(coord.y * 10) / 10)),
  };
}

export function detectRoleFromCoords(x: number, y: number, isGK: boolean): {
  code: string;
  label: string;
  basePos: Position;
} {
  if (isGK) return { code: 'BR', label: 'Bramkarz', basePos: 'B' };
  const isLeft = y < 29;
  const isRight = y > 71;
  const isCenter = !isLeft && !isRight;

  if (x < 34) {
    if (isLeft) return { code: 'LO', label: 'Lewy obr.', basePos: 'O' };
    if (isRight) return { code: 'PO', label: 'Prawy obr.', basePos: 'O' };
    return { code: 'ŚO', label: 'Środkowy obr.', basePos: 'O' };
  }
  if (x < 47) {
    if (isLeft) return { code: 'WAH/L', label: 'Wahadłowy/LO', basePos: 'O' };
    if (isRight) return { code: 'WAH/P', label: 'Wahadłowy/PO', basePos: 'O' };
    return { code: 'ŚPD', label: 'Def. pomocnik', basePos: 'P' };
  }
  if (x < 61) {
    if (isLeft) return { code: 'LP', label: 'Lewy pom.', basePos: 'P' };
    if (isRight) return { code: 'PP', label: 'Prawy pom.', basePos: 'P' };
    return { code: 'ŚP', label: 'Środkowy pom.', basePos: 'P' };
  }
  if (x < 75) {
    if (isLeft) return { code: 'LS', label: 'Lewoskrzydłowy', basePos: 'N' };
    if (isRight) return { code: 'PS', label: 'Prawoskrzydłowy', basePos: 'N' };
    return { code: 'ŚPO', label: 'Ofens. pomocnik', basePos: 'P' };
  }
  if (isLeft) return { code: 'LN', label: 'Lewy nap.', basePos: 'N' };
  if (isRight) return { code: 'PN', label: 'Prawy nap.', basePos: 'N' };
  return { code: 'N', label: 'Napastnik', basePos: isCenter ? 'N' : 'N' };
}

export function detectFormationName(coords: Record<number, PitchCoord>): string {
  const outfield: PitchCoord[] = [];
  for (let i = 1; i <= 10; i++) {
    const c = coords[i];
    if (c) outfield.push(c);
  }
  if (outfield.length === 0) return 'Własna';

  const defs = outfield.filter((c) => c.x < 35).length;
  const dm = outfield.filter((c) => c.x >= 35 && c.x < 49).length;
  const cm = outfield.filter((c) => c.x >= 49 && c.x < 63).length;
  const am = outfield.filter((c) => c.x >= 63 && c.x < 77).length;
  const st = outfield.filter((c) => c.x >= 77).length;

  const bands = [defs, dm, cm, am, st].filter((n) => n > 0);
  if (bands.length === 0) return 'Własna';
  return `Własna ${bands.join('-')}`;
}

export function validateFreeformLineup(
  xi: Array<number | null>,
  coords: Record<number, PitchCoord>
): { ok: boolean; reason?: string } {
  const outfieldIds = xi.slice(1).filter((id): id is number => id !== null);
  if (outfieldIds.length > 10) {
    return { ok: false, reason: 'Maksymalnie 10 zawodników z pola na boisku.' };
  }
  const gkCoord = coords[0];
  if (gkCoord && (gkCoord.x > 16 || gkCoord.y < 30 || gkCoord.y > 70)) {
    return { ok: false, reason: 'Bramkarz musi pozostać w polu bramkowym.' };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Individual Player Instructions (up to 2 per player)
// ---------------------------------------------------------------------------

export interface PlayerInstructionDef {
  id: PlayerInstructionId;
  group: PlayerInstructionGroup;
  label: string;
  short: string;
  desc: string;
  dx: number; // pitch X offset (-0.1..0.1 normalized for home attacking right)
  dy: number; // pitch Y offset toward center (>0 pulls inward)
  attMod: number;
  defMod: number;
  staDrain: number;
  scoreWeight: number;
  assistWeight: number;
}

export const PLAYER_INSTRUCTIONS: PlayerInstructionDef[] = [
  // Defenders / Wingbacks
  {
    id: 'stay_back',
    group: 'DEF',
    label: 'Zostawaj z tyłu przy atakach',
    short: 'Z tyłu',
    desc: 'Asekuruje kontry rywala i rzadziej wychodzi ponad linię środkową.',
    dx: -0.045,
    dy: 0,
    attMod: -0.3,
    defMod: 0.75,
    staDrain: -0.015,
    scoreWeight: -1,
    assistWeight: 0,
  },
  {
    id: 'overlap',
    group: 'DEF',
    label: 'Obiegaj skrzydłem',
    short: 'Obieg',
    desc: 'Dynamicznie wychodzi na obieg wzdłuż linii bocznej i dośrodkowuje.',
    dx: 0.065,
    dy: -0.03,
    attMod: 0.65,
    defMod: -0.35,
    staDrain: 0.025,
    scoreWeight: 0,
    assistWeight: 2,
  },
  {
    id: 'box_setpieces',
    group: 'DEF',
    label: 'Wchodź w pole karne przy stałych fragmentach',
    short: 'Stałe frag.',
    desc: 'Podczas rzutów rożnych i wolnych szuka strzału głową w polu karnym.',
    dx: 0.015,
    dy: 0,
    attMod: 0.35,
    defMod: -0.15,
    staDrain: 0.005,
    scoreWeight: 2,
    assistWeight: 0,
  },
  // Midfielders
  {
    id: 'dl_playmaker',
    group: 'MID',
    label: 'Głęboko cofnięty rozgrywający',
    short: 'Cofn. rozgr.',
    desc: 'Reguluje tempo z głębi pola, uruchamia ataki precyzyjnym podaniem.',
    dx: -0.055,
    dy: 0.015,
    attMod: 0.45,
    defMod: 0.35,
    staDrain: -0.01,
    scoreWeight: -1,
    assistWeight: 3,
  },
  {
    id: 'box_to_box',
    group: 'MID',
    label: 'Box-to-box (od pola do pola)',
    short: 'Box-to-box',
    desc: 'Wspiera zarówno defensywę, jak i finalizację akcji w szesnastce rywala.',
    dx: 0.025,
    dy: 0,
    attMod: 0.6,
    defMod: 0.4,
    staDrain: 0.035,
    scoreWeight: 2,
    assistWeight: 1,
  },
  {
    id: 'free_roam',
    group: 'MID',
    label: 'Wolny elektron (szukaj wolnej przestrzeni)',
    short: 'Wolny el.',
    desc: 'Swobodnie opuszcza swoją strefę, tworząc przewagę liczebną.',
    dx: 0.035,
    dy: 0.03,
    attMod: 0.85,
    defMod: -0.45,
    staDrain: 0.02,
    scoreWeight: 1,
    assistWeight: 3,
  },
  {
    id: 'hold_center',
    group: 'MID',
    label: 'Trzymaj środek',
    short: 'Środek',
    desc: 'Zabezpiecza centrum boiska i przecina podania prostopadłe.',
    dx: -0.015,
    dy: 0.045,
    attMod: -0.1,
    defMod: 0.65,
    staDrain: -0.005,
    scoreWeight: 0,
    assistWeight: 0,
  },
  // Wingers / Forwards
  {
    id: 'cut_inside',
    group: 'ATT',
    label: 'Schodź do środka (odwrócony skrzydłowy)',
    short: 'Do środka',
    desc: 'Zbiega z boku w półprzestrzeń, aby oddać strzał lepszą nogą.',
    dx: 0.025,
    dy: 0.09,
    attMod: 0.75,
    defMod: -0.2,
    staDrain: 0.01,
    scoreWeight: 3,
    assistWeight: 0,
  },
  {
    id: 'stay_wide',
    group: 'ATT',
    label: 'Trzymaj się linii bocznej',
    short: 'Szeroko',
    desc: 'Rozciąga obronę rywala i szuka okazji do dokładnej wrzutki.',
    dx: 0.01,
    dy: -0.06,
    attMod: 0.45,
    defMod: -0.1,
    staDrain: 0.01,
    scoreWeight: 0,
    assistWeight: 3,
  },
  {
    id: 'get_in_behind',
    group: 'ATT',
    label: 'Wychodź na wolne pole (za plecy obrońców)',
    short: 'Za plecy',
    desc: 'Urywa się linii spalonego i sprintuje do piłek prostopadłych.',
    dx: 0.065,
    dy: 0,
    attMod: 0.85,
    defMod: -0.35,
    staDrain: 0.025,
    scoreWeight: 3,
    assistWeight: 0,
  },
  {
    id: 'false_nine',
    group: 'ATT',
    label: 'Fałszywa dziewiątka (cofaj się po piłkę)',
    short: 'Fałszywa 9',
    desc: 'Cofa się między linie pomocy, wyciąga stoperów i kreuje kolegów.',
    dx: -0.065,
    dy: 0,
    attMod: 0.4,
    defMod: 0.25,
    staDrain: 0.005,
    scoreWeight: -2,
    assistWeight: 4,
  },
];

export const PLAYER_INSTRUCTION_MAP: Record<PlayerInstructionId, PlayerInstructionDef> =
  PLAYER_INSTRUCTIONS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<PlayerInstructionId, PlayerInstructionDef>
  );

export function getInstructionGroupForPlayer(p: Player): PlayerInstructionGroup {
  if (p.p === 'O') return 'DEF';
  if (p.p === 'N' || p.posDetail === 'LS' || p.posDetail === 'PS') return 'ATT';
  return 'MID';
}

export function getInstructionsForGroup(group: PlayerInstructionGroup): PlayerInstructionDef[] {
  return PLAYER_INSTRUCTIONS.filter((i) => i.group === group);
}

export function getPlayerInstructions(
  state: Pick<CareerState, 'playerInstructions'>,
  playerId?: number
): PlayerInstructionId[] {
  if (!playerId || !state.playerInstructions) return [];
  const raw = state.playerInstructions[playerId];
  return Array.isArray(raw) ? raw.slice(0, 2) : [];
}

export function getInstructionBadgeText(ids: PlayerInstructionId[]): string | undefined {
  if (!ids.length) return undefined;
  const labels = ids
    .map((id) => PLAYER_INSTRUCTION_MAP[id]?.short)
    .filter((s): s is string => Boolean(s));
  if (!labels.length) return undefined;
  return labels.slice(0, 2).join(' · ');
}

// ---------------------------------------------------------------------------
// Advanced Team Tactics (Passing Style, Attack Focus, Def Line, Pressing)
// ---------------------------------------------------------------------------

export interface TeamTacticOption<T extends string> {
  id: T;
  label: string;
  short: string;
  desc: string;
  attMod: number;
  defMod: number;
  tempoMod: number;
  widthMod: number;
  lineMod: number;
  pressMod: number;
  staDrain: number;
  turnoverMult?: number;
}

export const PASSING_STYLE_OPTS: TeamTacticOption<PassingStyle>[] = [
  {
    id: 'short',
    label: 'Krótkie podania (Tiki-taka)',
    short: 'Tiki-taka',
    desc: 'Cierpliwa wymiana podań, wyższa kontrola i mniejsze zmęczenie.',
    attMod: 0.7,
    defMod: 0.8,
    tempoMod: -1,
    widthMod: -0.4,
    lineMod: 0.3,
    pressMod: 0,
    staDrain: -0.02,
  },
  {
    id: 'balanced',
    label: 'Zrównoważony',
    short: 'Zrównoważony',
    desc: 'Elastyczne łączenie krótkich podań z grą bezpośrednią.',
    attMod: 0.2,
    defMod: 0.2,
    tempoMod: 0,
    widthMod: 0,
    lineMod: 0,
    pressMod: 0,
    staDrain: 0,
  },
  {
    id: 'long',
    label: 'Długie piłki na napastnika',
    short: 'Długie piłki',
    desc: 'Szybkie przerzuty z pominięciem drugiej linii na wysoką „9”.',
    attMod: 1.0,
    defMod: -0.3,
    tempoMod: 0.8,
    widthMod: -0.3,
    lineMod: -0.3,
    pressMod: -0.2,
    staDrain: -0.005,
  },
  {
    id: 'counter',
    label: 'Kontratak po odbiorze',
    short: 'Kontratak',
    desc: 'Błyskawiczne wyjście w kilka sekund po przechwycie piłki.',
    attMod: 1.35,
    defMod: 0.45,
    tempoMod: 1.2,
    widthMod: 0.4,
    lineMod: -0.8,
    pressMod: 0.3,
    staDrain: 0.015,
    turnoverMult: 1.28,
  },
];

export const ATTACK_FOCUS_OPTS: TeamTacticOption<AttackFocus>[] = [
  {
    id: 'center',
    label: 'Środkiem pola',
    short: 'Środek',
    desc: 'Kombinacje w centrum i prostopadłe podania między stoperów.',
    attMod: 0.55,
    defMod: 0.3,
    tempoMod: 0,
    widthMod: -1.1,
    lineMod: 0,
    pressMod: 0,
    staDrain: 0,
  },
  {
    id: 'left',
    label: 'Lewym skrzydłem',
    short: 'Lewe skr.',
    desc: 'Przeciążenie lewej strony i wrzutki z lewego sektora.',
    attMod: 0.5,
    defMod: -0.1,
    tempoMod: 0.2,
    widthMod: 0.7,
    lineMod: 0,
    pressMod: 0,
    staDrain: 0.005,
  },
  {
    id: 'right',
    label: 'Prawym skrzydłem',
    short: 'Prawe skr.',
    desc: 'Przeciążenie prawej strony i dynamiczne akcje prawego wahadła.',
    attMod: 0.5,
    defMod: -0.1,
    tempoMod: 0.2,
    widthMod: 0.7,
    lineMod: 0,
    pressMod: 0,
    staDrain: 0.005,
  },
  {
    id: 'wings',
    label: 'Oboma skrzydłami',
    short: 'Skrzydła',
    desc: 'Maksymalna szerokość gry i ciągłe dośrodkowania z obu boków.',
    attMod: 0.85,
    defMod: -0.45,
    tempoMod: 0.3,
    widthMod: 1.2,
    lineMod: 0,
    pressMod: 0,
    staDrain: 0.012,
  },
];

export const DEF_LINE_OPTS: Array<{
  id: DefLineLevel;
  value: number;
  label: string;
  desc: string;
  lineVal: number;
  attMod: number;
  defMod: number;
  xShift: number;
}> = [
  {
    id: 'low',
    value: 1,
    label: 'Niska',
    desc: 'Bezpieczna obrona blisko własnego pola karnego, mniej miejsca za plecami.',
    lineVal: 1,
    attMod: -0.8,
    defMod: 1.45,
    xShift: -0.055,
  },
  {
    id: 'mid',
    value: 2,
    label: 'Średnia',
    desc: 'Zbalansowana wysokość linii obrony i kompaktowy blok.',
    lineVal: 3,
    attMod: 0.1,
    defMod: 0.3,
    xShift: 0,
  },
  {
    id: 'high',
    value: 3,
    label: 'Wysoka',
    desc: 'Skrócenie pola gry i częstsze spalone rywala — ryzyko piłek za plecy.',
    lineVal: 5,
    attMod: 1.15,
    defMod: -0.85,
    xShift: 0.06,
  },
];

export const PRESS_LEVEL_OPTS: TeamTacticOption<PressLevel>[] = [
  {
    id: 'save',
    label: 'Oszczędzanie sił',
    short: 'Oszczędzanie',
    desc: 'Spokojniejszy doskok w obronie — znacznie wolniejsza utrata kondycji.',
    attMod: -0.4,
    defMod: 0.2,
    tempoMod: -0.4,
    widthMod: 0,
    lineMod: -0.6,
    pressMod: -1.4,
    staDrain: -0.04,
    turnoverMult: 0.72,
  },
  {
    id: 'balanced',
    label: 'Zrównoważony',
    short: 'Zrównoważony',
    desc: 'Umiarkowany pressing dostosowany do fazy meczu.',
    attMod: 0.1,
    defMod: 0.3,
    tempoMod: 0,
    widthMod: 0,
    lineMod: 0,
    pressMod: 0,
    staDrain: 0,
    turnoverMult: 1,
  },
  {
    id: 'gegenpress',
    label: 'Gegenpressing',
    short: 'Gegenpress',
    desc: 'Natychmiastowy odbiór po stracie — więcej przechwytów i szybsze zmęczenie.',
    attMod: 1.1,
    defMod: 0.35,
    tempoMod: 0.6,
    widthMod: 0,
    lineMod: 0.8,
    pressMod: 1.8,
    staDrain: 0.065,
    turnoverMult: 1.65,
  },
];

export function getPassingStyleMeta(key?: PassingStyle) {
  return PASSING_STYLE_OPTS.find((o) => o.id === key) || PASSING_STYLE_OPTS[1];
}

export function getAttackFocusMeta(key?: AttackFocus) {
  return ATTACK_FOCUS_OPTS.find((o) => o.id === key) || ATTACK_FOCUS_OPTS[0];
}

export function getDefLineMeta(key?: DefLineLevel) {
  return DEF_LINE_OPTS.find((o) => o.id === key) || DEF_LINE_OPTS[1];
}

export function getPressLevelMeta(key?: PressLevel) {
  return PRESS_LEVEL_OPTS.find((o) => o.id === key) || PRESS_LEVEL_OPTS[1];
}
