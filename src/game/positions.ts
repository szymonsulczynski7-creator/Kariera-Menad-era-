import { FORM_ROWS } from './data';
import { detectRoleFromCoords } from './tactics';
import type { DetailedPosition, FormKey, PitchCoord, Player, Position } from './types';

export const ALL_DETAILED_POSITIONS: DetailedPosition[] = [
  'BR',
  'ŚO',
  'LO',
  'PO',
  'ŚPD',
  'ŚP',
  'ŚPO',
  'LS',
  'PS',
  'N',
];

export const DETAILED_POS_LABEL: Record<DetailedPosition, string> = {
  BR: 'Bramkarz',
  ŚO: 'Środkowy obrońca',
  LO: 'Wahadłowy / LO',
  PO: 'Wahadłowy / PO',
  ŚPD: 'Defensywny pomocnik',
  ŚP: 'Środkowy pomocnik',
  ŚPO: 'Ofensywny pomocnik',
  LS: 'Lewoskrzydłowy',
  PS: 'Prawoskrzydłowy',
  N: 'Napastnik',
};

export const DETAILED_POS_SHORT: Record<DetailedPosition, string> = {
  BR: 'BR',
  ŚO: 'ŚO',
  LO: 'LO',
  PO: 'PO',
  ŚPD: 'ŚPD',
  ŚP: 'ŚP',
  ŚPO: 'ŚPO',
  LS: 'LS',
  PS: 'PS',
  N: 'N',
};

export function detailedToBasePos(dp: DetailedPosition): Position {
  if (dp === 'BR') return 'B';
  if (dp === 'ŚO' || dp === 'LO' || dp === 'PO') return 'O';
  if (dp === 'ŚPD' || dp === 'ŚP' || dp === 'ŚPO') return 'P';
  return 'N';
}

export function getPrimaryDetailedPos(p: Player): DetailedPosition {
  if (p.posDetail) return p.posDetail;
  if (p.p === 'B') return 'BR';
  if (p.p === 'O') return 'ŚO';
  if (p.p === 'P') return 'ŚP';
  return 'N';
}

const DEFAULT_ALT_MAP: Record<DetailedPosition, DetailedPosition[]> = {
  BR: [],
  ŚO: ['ŚPD'],
  LO: ['ŚO'],
  PO: ['ŚO'],
  ŚPD: ['ŚP'],
  ŚP: ['ŚPD', 'ŚPO'],
  ŚPO: ['ŚP', 'PS'],
  LS: ['PS', 'ŚPO'],
  PS: ['LS', 'ŚPO'],
  N: ['LS'],
};

export function getKnownPositions(p: Player): DetailedPosition[] {
  const primary = getPrimaryDetailedPos(p);
  const rawAlts =
    Array.isArray(p.altPositions) && p.altPositions.length > 0
      ? p.altPositions
      : DEFAULT_ALT_MAP[primary] || [];
  const seen = new Set<DetailedPosition>([primary]);
  const out: DetailedPosition[] = [primary];
  rawAlts.forEach((ap) => {
    if (!seen.has(ap)) {
      seen.add(ap);
      out.push(ap);
    }
  });
  return out;
}

const POS_COORDS: Record<DetailedPosition, { x: number; y: number }> = {
  BR: { x: 0, y: 0 },
  ŚO: { x: 1, y: 0 },
  LO: { x: 1.1, y: -1.1 },
  PO: { x: 1.1, y: 1.1 },
  ŚPD: { x: 2.0, y: 0 },
  ŚP: { x: 2.7, y: 0 },
  ŚPO: { x: 3.4, y: 0 },
  LS: { x: 3.6, y: -1.0 },
  PS: { x: 3.6, y: 1.0 },
  N: { x: 4.1, y: 0 },
};

export interface DetailedPosPenalty {
  penalty: number;
  severity: 'none' | 'yellow' | 'red';
  label: string;
}

export function getDetailedPositionPenalty(
  p: Player,
  target: DetailedPosition
): DetailedPosPenalty {
  const known = getKnownPositions(p);
  if (known.includes(target)) {
    return { penalty: 0, severity: 'none', label: 'Naturalna pozycja' };
  }
  const primary = known[0];
  if (primary === 'BR' || target === 'BR') {
    return { penalty: 12, severity: 'red', label: 'Poza bramką (-12 OVR)' };
  }

  let bestDist = Infinity;
  for (const kp of known) {
    const a = POS_COORDS[kp];
    const b = POS_COORDS[target];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d < bestDist) bestDist = d;
  }

  if (bestDist <= 1.25) {
    return { penalty: 3, severity: 'yellow', label: 'Zbliżona pozycja (-3 OVR)' };
  }
  if (bestDist <= 1.85) {
    return { penalty: 5, severity: 'yellow', label: 'Obca pozycja (-5 OVR)' };
  }
  if (bestDist <= 2.45) {
    return { penalty: 6, severity: 'red', label: 'Zła pozycja (-6 OVR)' };
  }
  return { penalty: 8, severity: 'red', label: 'Bardzo zła pozycja (-8 OVR)' };
}

export function getPositionTrainingWeeks(age: number): number {
  if (age <= 20) return 4;
  if (age <= 23) return 5;
  if (age <= 26) return 6;
  if (age <= 29) return 7;
  if (age <= 32) return 8;
  return 10;
}

export function startPositionTraining(
  player: Player,
  target: DetailedPosition
): Player {
  const known = getKnownPositions(player);
  if (known.includes(target)) return player;
  const total = getPositionTrainingWeeks(player.a);
  return {
    ...player,
    posTraining: {
      target,
      progress: 0,
      total,
    },
  };
}

export function cancelPositionTraining(player: Player): Player {
  return {
    ...player,
    posTraining: null,
  };
}

export function advancePositionTraining(squad: Player[]): {
  updated: Player[];
  completedNotes: string[];
} {
  const completedNotes: string[] = [];
  const updated = squad.map((p) => {
    if (!p.posTraining) return p;
    const nextProgress = p.posTraining.progress + 1;
    if (nextProgress >= p.posTraining.total) {
      const target = p.posTraining.target;
      const existing = getKnownPositions(p);
      const primary = getPrimaryDetailedPos(p);
      const nextAlts = Array.from(
        new Set([...existing.filter((x) => x !== primary), target])
      );
      completedNotes.push(`${p.n} opanował nową pozycję: ${target}!`);
      return {
        ...p,
        altPositions: nextAlts,
        posTraining: null,
      };
    }
    return {
      ...p,
      posTraining: {
        ...p.posTraining,
        progress: nextProgress,
      },
    };
  });
  return { updated, completedNotes };
}

/**
 * Resolve exact DetailedPosition for a formation slot (or freeform X/Y coords).
 */
export function getSlotDetailedPosition(
  form: FormKey,
  slotIdx: number,
  isFreeform?: boolean,
  customCoords?: Record<number, PitchCoord>
): DetailedPosition {
  if (slotIdx === 0) return 'BR';
  if (isFreeform && customCoords?.[slotIdx]) {
    const c = customCoords[slotIdx];
    const det = detectRoleFromCoords(c.x, c.y, false);
    if (det.code === 'WAH/L') return 'LO';
    if (det.code === 'WAH/P') return 'PO';
    if (det.code === 'LP') return 'LS';
    if (det.code === 'PP') return 'PS';
    if (det.code === 'LN' || det.code === 'PN') return 'N';
    if (
      det.code === 'ŚO' ||
      det.code === 'LO' ||
      det.code === 'PO' ||
      det.code === 'ŚPD' ||
      det.code === 'ŚP' ||
      det.code === 'ŚPO' ||
      det.code === 'LS' ||
      det.code === 'PS' ||
      det.code === 'N'
    ) {
      return det.code;
    }
  }

  const rowPattern = FORM_ROWS[form] || FORM_ROWS['4-3-3'] || 'OOOO,PPP,NNN';
  const rows = rowPattern.split(',');
  let cur = 1;
  for (let ri = 0; ri < rows.length; ri++) {
    const row = rows[ri];
    const len = row.length;
    for (let k = 0; k < len; k++) {
      if (cur === slotIdx) {
        const ch = row[k] as Position;
        if (ch === 'O') {
          if (len >= 4 && k === 0) return 'LO';
          if (len >= 4 && k === len - 1) return 'PO';
          return 'ŚO';
        }
        if (ch === 'P') {
          const isDeepRow = ri === 1 && rows.length >= 4;
          const isAdvRow = ri === rows.length - 2 && rows.length >= 4;
          if (len >= 4 && k === 0) return 'LS';
          if (len >= 4 && k === len - 1) return 'PS';
          if (isDeepRow) return 'ŚPD';
          if (isAdvRow) return 'ŚPO';
          return 'ŚP';
        }
        if (ch === 'N') {
          if (len >= 3 && k === 0) return 'LS';
          if (len >= 3 && k === len - 1) return 'PS';
          return 'N';
        }
        return 'ŚP';
      }
      cur++;
    }
  }
  return 'ŚP';
}
