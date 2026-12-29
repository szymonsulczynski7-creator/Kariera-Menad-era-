import type { ClubInfo, ClubKits, KitConfig, KitPattern } from './types';

export const KIT_PATTERN_LABELS: Record<KitPattern, string> = {
  solid: 'Jednolity',
  stripes: 'Pionowe pasy',
  hoops: 'Poziome pasy',
  halves: 'Połowy',
};

export const KIT_COLOR_PRESETS = [
  '#ffffff',
  '#0f172a',
  '#dc2626',
  '#1d4ed8',
  '#0284c7',
  '#16a34a',
  '#eab308',
  '#f97316',
  '#7c3aed',
  '#881337',
  '#14b8a6',
  '#0a0a0a',
];

function expandHex(hex: string): string {
  const c = (hex || '#ffffff').replace('#', '').trim();
  if (c.length === 3) {
    return (
      '#' +
      c
        .split('')
        .map((ch) => ch + ch)
        .join('')
    );
  }
  return '#' + c.padEnd(6, '0').slice(0, 6);
}

function hexToRgb(hex: string): [number, number, number] {
  const h = expandHex(hex).slice(1);
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function colorLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function colorDistance(a: string, b: string): number {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

export function defaultKitsForClub(club: ClubInfo): ClubKits {
  const p = expandHex(club.primary);
  const s = expandHex(club.secondary);
  const isLight = colorLuminance(p) > 0.65;
  const isVeryDark = colorLuminance(p) < 0.22;

  const awayPrimary = isLight ? '#0f172a' : '#f8fafc';
  const awaySecondary = isLight ? p : p;
  const awayShorts = isLight ? p : '#0f172a';

  const thirdPrimary = isVeryDark
    ? '#f59e0b'
    : p.toLowerCase() === '#dc2626' || colorDistance(p, '#dc2626') < 90
      ? '#0ea5e9'
      : '#10b981';

  return {
    home: {
      pattern: colorDistance(p, s) > 100 && club.name.includes('Juventus') ? 'stripes' : 'solid',
      primary: p,
      secondary: s,
      shorts: s,
    },
    away: {
      pattern: 'solid',
      primary: awayPrimary,
      secondary: awaySecondary,
      shorts: awayShorts,
    },
    third: {
      pattern: 'halves',
      primary: thirdPrimary,
      secondary: '#0f172a',
      shorts: '#0f172a',
    },
  };
}

/**
 * Picks non-clashing home & away kits automatically before kickoff.
 * If the away team's home kit clashes with the home team's primary color,
 * falls back to away kit, then third kit.
 */
export function resolveMatchKits(
  homeClub: ClubInfo,
  awayClub: ClubInfo,
  meId: string,
  userKits?: ClubKits | null
): { homeKit: KitConfig; awayKit: KitConfig } {
  const homePool = homeClub.id === meId && userKits ? userKits : defaultKitsForClub(homeClub);
  const awayPool = awayClub.id === meId && userKits ? userKits : defaultKitsForClub(awayClub);

  const homeKit = homePool.home;
  const candidates: KitConfig[] = [awayPool.home, awayPool.away, awayPool.third];

  const minClash = 128;
  const chosen =
    candidates.find((k) => colorDistance(homeKit.primary, k.primary) >= minClash) ||
    candidates.reduce((best, cur) =>
      colorDistance(homeKit.primary, cur.primary) > colorDistance(homeKit.primary, best.primary)
        ? cur
        : best
    );

  return { homeKit, awayKit: chosen };
}
