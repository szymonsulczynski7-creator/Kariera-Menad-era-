import type { Player } from './types';

export type PlayStyleIcon =
  | 'flame'
  | 'zap'
  | 'compass'
  | 'shield'
  | 'target'
  | 'crown'
  | 'hand';

export interface PlayerPlayStyle {
  label: string;
  shortLabel: string;
  desc: string;
  icon: PlayStyleIcon;
  colorClass: string;
}

export function getPlayerPlayStyle(p: Player): PlayerPlayStyle {
  const detail = (p.posDetail || '').toUpperCase();
  const seed = (p.id + p.o + p.a) % 3;

  if (p.p === 'B') {
    if (p.o >= 82 || seed === 0) {
      return {
        label: 'Koci Refleks',
        shortLabel: 'Refleks',
        desc: 'Błyskawicznie reaguje na strzały z bliskiej odległości i sytuacje sam na sam.',
        icon: 'hand',
        colorClass: 'text-[#A3E635]',
      };
    }
    return {
      label: 'Libero',
      shortLabel: 'Libero',
      desc: 'Pewnie gra na przedpolu, przerywa prostopadłe podania i otwiera kontratak.',
      icon: 'shield',
      colorClass: 'text-emerald-400',
    };
  }

  if (p.p === 'O') {
    if (detail === 'LO' || detail === 'PO' || detail === 'LB' || detail === 'RB') {
      return {
        label: 'Wahadłowy',
        shortLabel: 'Wahadło',
        desc: 'Dynamicznie podłącza się skrzydłem i posyła precyzyjne dośrodkowania.',
        icon: 'zap',
        colorClass: 'text-[#A3E635]',
      };
    }
    if (p.o >= 83 || seed === 1) {
      return {
        label: 'Przecinak',
        shortLabel: 'Przecinak',
        desc: 'Czyta grę przed polem karnym i wygrywa pojedynki w odbiorze bez faulu.',
        icon: 'shield',
        colorClass: 'text-emerald-400',
      };
    }
    return {
      label: 'Mur Obronny',
      shortLabel: 'Mur',
      desc: 'Dominuje w powietrzu i blokuje groźne uderzenia z dystansu.',
      icon: 'shield',
      colorClass: 'text-sky-300',
    };
  }

  if (p.p === 'P') {
    if (detail === 'ŚPD' || detail === 'CDM') {
      return {
        label: 'Przecinak',
        shortLabel: 'Przecinak',
        desc: 'Rygiel drugiej linii — przerywa akcje rywala i stabilizuje środek pola.',
        icon: 'shield',
        colorClass: 'text-emerald-400',
      };
    }
    if (detail === 'ŚPO' || detail === 'CAM' || p.o >= 83) {
      return {
        label: 'Dyrygent',
        shortLabel: 'Dyrygent',
        desc: 'Otwiera defensywę prostopadłymi podaniami i reguluje tempo gry.',
        icon: 'compass',
        colorClass: 'text-[#A3E635]',
      };
    }
    if (p.a <= 24 || seed === 2) {
      return {
        label: 'Szybki Bieg',
        shortLabel: 'Szybki',
        desc: 'Błyskawicznie przenosi ciężar gry i mija rywali na pierwszych metrach.',
        icon: 'zap',
        colorClass: 'text-amber-300',
      };
    }
    return {
      label: 'Silnik',
      shortLabel: 'Silnik',
      desc: 'Pracuje od pola karnego do pola karnego przez pełne 90 minut.',
      icon: 'flame',
      colorClass: 'text-emerald-400',
    };
  }

  // Forward ('N')
  if (detail === 'LS' || detail === 'PS' || detail === 'LW' || detail === 'RW') {
    return {
      label: 'Szybki Drybler',
      shortLabel: 'Drybler',
      desc: 'Rozrywa boczne sektory i ścina do środka z groźnym strzałem.',
      icon: 'zap',
      colorClass: 'text-[#A3E635]',
    };
  }
  if (p.o >= 84 || seed === 0) {
    return {
      label: 'Snajper',
      shortLabel: 'Snajper',
      desc: 'Zimna krew w polu karnym — zamienia półsytuacje na bramki.',
      icon: 'target',
      colorClass: 'text-[#A3E635]',
    };
  }
  if (seed === 1) {
    return {
      label: 'Lis Pola',
      shortLabel: 'Lis pola',
      desc: 'Idealnie odnajduje wolną przestrzeń na linii spalonego.',
      icon: 'flame',
      colorClass: 'text-amber-300',
    };
  }
  return {
    label: 'Lider Ataku',
    shortLabel: 'Lider',
    desc: 'Utrzymuje piłkę tyłem do bramki i napędza kolegów z formacji.',
    icon: 'crown',
    colorClass: 'text-emerald-400',
  };
}
