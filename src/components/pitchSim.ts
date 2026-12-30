import { CLUBS, DEFAULT_LINE_INSTR, FORM_ROWS, getSlots, shortPlayerName } from '../game/data';
import { defaultKitsForClub } from '../game/kits';
import { getPlayerPlayStyle } from '../game/playstyles';
import {
  PLAYER_INSTRUCTION_MAP,
  detectRoleFromCoords,
  getDefLineMeta,
  getPlayerInstructions,
} from '../game/tactics';
import type {
  CareerState,
  FormKey,
  KitConfig,
  MatchEvent,
  MatchState,
  PitchCoord,
  Position,
} from '../game/types';

export type SensoryCue = 'goal' | 'woodwork' | 'foul';

export interface Anchor {
  x: number;
  y: number;
}

export interface SimPlayer {
  id: number | null;
  num: number;
  name: string;
  pos: Position;
  team: string;
  isHome: boolean;
  isGK: boolean;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  diveDir: number; // -1..1 lateral dive stretch for GK
  diveTimer: number;
  runTargetX: number | null;
  runTargetY: number | null;
  runTimer: number;
  hasPowerShot: boolean;
}

export type BallFlightMode =
  | 'pass'
  | 'lob'
  | 'cross'
  | 'shot'
  | 'finesse'
  | 'top_corner'
  | 'woodwork'
  | 'parried_corner'
  | 'rebound'
  | 'corner_kick';

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  peakZ: number;
  curve: number; // lateral Magnus bend amplitude
  t: number; // 0..1 parametric phase
  dur: number;
  mode: BallFlightMode;
  isShot: boolean;
  powerShot: boolean;
  physicsBounce: boolean; // free ballistic bounce (post rebound / clearance)
  spinAngle: number;
  trail: Array<{ x: number; y: number; z: number }>;
}

export interface WeatherParticle {
  x: number; // 0..1 normalized screen
  y: number; // 0..1 normalized screen
  speed: number;
  size: number;
  sway: number;
}

export interface ReplayFrame {
  players: Array<{ x: number; y: number; diveDir: number; diveTimer: number }>;
  ball: {
    x: number;
    y: number;
    z: number;
    isShot: boolean;
    powerShot: boolean;
    spinAngle: number;
    trail: Array<{ x: number; y: number; z: number }>;
  };
  netShakeLeft: number;
  netShakeRight: number;
  netImpactY: number;
}

export interface SimData {
  players: SimPlayer[];
  ball: BallState;
  lastPossessorTeam: string;
  ballCarrierId: number | null;
  ballCarrierName: string;
  ballCarrierTeam: string;
  predictedTarget: { x: number; y: number; isShot: boolean; curve: number } | null;
  goalFlash: number;
  goalSide: 'left' | 'right' | null;
  goalText: string;
  scorerId: number | null;
  scorerTeam: string;
  celebrationTimer: number;
  celebrationCornerX: number;
  celebrationCornerY: number;
  woodworkFlash: number;
  woodworkPoint: { x: number; y: number; z: number } | null;
  netShakeLeft: number;
  netShakeRight: number;
  netImpactY: number;
  passCooldown: number;
  time: number;
  // Broadcast 2.5D & 4D Camera + Slow-Mo Replay + Weather
  camX: number;
  camY: number;
  camZoom: number;
  camShake: number;
  replayBuffer: ReplayFrame[];
  replayPendingDelay: number;
  replayActive: boolean;
  replayCursor: number;
  replayGoalLabel: string;
  weatherParticles: WeatherParticle[];
  splashRipples: Array<{ x: number; y: number; age: number }>;
}

export function teamNameOf(m: MatchState, id: string): string {
  if (id === m.teams[0] && m.homeName) return m.homeName;
  if (id === m.teams[1] && m.awayName) return m.awayName;
  return CLUBS[id]?.name || id;
}

export function teamAbbrOf(m: MatchState, id: string): string {
  if (id === m.teams[0] && m.homeAbbr) return m.homeAbbr;
  if (id === m.teams[1] && m.awayAbbr) return m.awayAbbr;
  return CLUBS[id]?.abbr || '';
}

export function teamKitOf(m: MatchState, id: string): KitConfig {
  if (id === m.teams[0] && m.homeKit) return m.homeKit;
  if (id === m.teams[1] && m.awayKit) return m.awayKit;
  const club = CLUBS[id];
  if (club) return defaultKitsForClub(club).home;
  return {
    pattern: 'solid',
    primary: id === m.teams[0] ? '#dc2626' : '#1d4ed8',
    secondary: '#ffffff',
    shorts: '#0f172a',
  };
}

export function buildFormationAnchors(form: FormKey, isHome: boolean): Anchor[] {
  const rowPattern = FORM_ROWS[form] || FORM_ROWS['4-3-3'] || 'OOOO,PPP,NNN';
  const rows = rowPattern.split(',');
  const anchors: Anchor[] = [{ x: isHome ? 0.045 : 0.955, y: 0.5 }];

  rows.forEach((row, ri) => {
    const progress = (ri + 1) / (rows.length + 0.35);
    const xBase = 0.14 + progress * 0.44;
    const x = isHome ? xBase : 1 - xBase;
    const count = row.length;
    for (let k = 0; k < count; k++) {
      const y = count === 1 ? 0.5 : 0.13 + (k * 0.74) / (count - 1);
      anchors.push({ x, y });
    }
  });

  return anchors;
}

export function buildCustomAnchors(
  coords: Record<number, PitchCoord>,
  isHome: boolean
): Anchor[] {
  const anchors: Anchor[] = [];
  for (let i = 0; i < 11; i++) {
    if (i === 0) {
      anchors.push({ x: isHome ? 0.045 : 0.955, y: 0.5 });
      continue;
    }
    const c = coords[i];
    if (!c) {
      const xBase = 0.35;
      anchors.push({ x: isHome ? xBase : 1 - xBase, y: 0.5 });
      continue;
    }
    // Map pitch editor coords (x: 17..92, y: 9..91) to sim pitch own-side/attacking anchors
    const nx = Math.max(0.14, Math.min(0.68, 0.12 + ((c.x - 17) / 75) * 0.54));
    const ny = Math.max(0.08, Math.min(0.92, c.y / 100));
    anchors.push({ x: isHome ? nx : 1 - nx, y: ny });
  }
  return anchors;
}

export function readableTextColor(hex: string): string {
  const c = hex.replace('#', '');
  const full = c.length === 3 ? c.split('').map((ch) => ch + ch).join('') : c;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#090c10' : '#ffffff';
}

export function createWeatherParticles(): WeatherParticle[] {
  return Array.from({ length: 85 }, () => ({
    x: Math.random(),
    y: Math.random(),
    speed: 0.55 + Math.random() * 0.9,
    size: 0.8 + Math.random() * 1.4,
    sway: Math.random() * Math.PI * 2,
  }));
}

export function buildSimTeam(
  state: CareerState,
  match: MatchState,
  prevPlayers: SimPlayer[] | undefined,
  teamId: string,
  form: FormKey,
  anchors: Anchor[],
  isHome: boolean
): SimPlayer[] {
  const sq = state.squads[teamId] || [];
  const ids = match.on[teamId] || [];
  const slots = getSlots(form);
  const me = match.isIntl ? match.teams[0] : state.club;
  const isUserTeam = teamId === me;
  const defLineShift = isUserTeam ? getDefLineMeta(state.defLineLevel).xShift : 0;
  const isFreeform = isUserTeam && state.tacticMode === 'freeform' && state.customCoords;
  return anchors.map((anc, i) => {
    const pid = ids[i] ?? null;
    const p = sq.find((x) => x.id === pid);
    const existing = prevPlayers?.find(
      (ep) => ep.team === teamId && ep.isGK === (i === 0) && ep.id === pid && pid !== null
    );
    let baseX = anc.x;
    let baseY = anc.y;
    if (isUserTeam && i > 0) {
      const dir = isHome ? 1 : -1;
      baseX += defLineShift * dir;
      const instrs = getPlayerInstructions(state, pid ?? undefined);
      instrs.forEach((iid) => {
        const def = PLAYER_INSTRUCTION_MAP[iid];
        if (!def) return;
        baseX += def.dx * dir;
        if (def.dy !== 0) {
          // Positive dy pulls toward center (0.5); negative pushes wide toward nearest sideline
          const toCenter = anc.y < 0.5 ? 1 : -1;
          baseY += def.dy * toCenter;
        }
      });
      baseX = Math.max(0.11, Math.min(0.76, baseX));
      baseY = Math.max(0.07, Math.min(0.93, baseY));
    }
    const cc = isFreeform ? state.customCoords?.[i] : undefined;
    const pos: Position = cc
      ? detectRoleFromCoords(cc.x, cc.y, i === 0).basePos
      : slots[i] || 'P';
    const ps = p ? getPlayerPlayStyle(p) : null;
    const hasPowerShot = Boolean(
      ps && (ps.label === 'Snajper' || ps.label === 'Szybki Drybler' || ps.label === 'Dyrygent' || ps.label === 'Lider Ataku')
    );
    return {
      id: pid,
      num: p?.num ?? i + 1,
      name: p ? shortPlayerName(p.n) : `#${i + 1}`,
      pos,
      team: teamId,
      isHome,
      isGK: i === 0,
      baseX,
      baseY,
      x: existing?.x ?? baseX,
      y: existing?.y ?? baseY,
      vx: existing?.vx ?? 0,
      vy: existing?.vy ?? 0,
      phase: existing?.phase ?? Math.random() * Math.PI * 2,
      diveDir: existing?.diveDir ?? 0,
      diveTimer: existing?.diveTimer ?? 0,
      runTargetX: existing?.runTargetX ?? null,
      runTargetY: existing?.runTargetY ?? null,
      runTimer: existing?.runTimer ?? 0,
      hasPowerShot,
    };
  });
}

export function applyMatchEventsToSim(
  sim: SimData,
  match: MatchState,
  addedEvents: MatchEvent[],
  onSensory?: (cue: SensoryCue) => void
): void {
  const [home] = match.teams;

  addedEvents.forEach((ev) => {
    const isHomeTeam = ev.t === home;
    const attackX = isHomeTeam ? 0.996 : 0.004;
    const defKeeper = sim.players.find((pl) => pl.isGK && pl.team !== ev.t);

    const setCarrierFromEvent = () => {
      if (!ev.pid) return;
      const actor = sim.players.find((pl) => pl.id === ev.pid);
      if (actor) {
        sim.ballCarrierId = actor.id;
        sim.ballCarrierName = actor.name;
        sim.ballCarrierTeam = actor.team;
      }
    };

    const triggerKeeperDive = (targetY: number) => {
      if (!defKeeper) return;
      const dy = targetY - defKeeper.y;
      defKeeper.diveDir = dy === 0 ? (Math.random() < 0.5 ? -1 : 1) : dy > 0 ? 1 : -1;
      defKeeper.diveTimer = 0.85;
    };

    if (ev.k === 'g') {
      const isTopCorner = ev.shotType === 'top_corner';
      const isRebound = ev.shotType === 'rebound_goal';
      const topYCorner = Math.random() < 0.5 ? 0.43 : 0.57;
      const targetY = isTopCorner ? topYCorner : 0.44 + Math.random() * 0.12;
      const targetZ = isTopCorner ? 0.08 : 0.03 + Math.random() * 0.04;

      const actor =
        (ev.pid ? sim.players.find((pl) => pl.id === ev.pid) : undefined) ||
        sim.players
          .filter((pl) => pl.team === ev.t && !pl.isGK)
          .sort(
            (a, b) =>
              Math.hypot(a.x - sim.ball.x, a.y - sim.ball.y) -
              Math.hypot(b.x - sim.ball.x, b.y - sim.ball.y)
          )[0];
      const shotDist = Math.hypot(attackX - sim.ball.x, targetY - sim.ball.y);
      const isPower = Boolean(
        isTopCorner || ev.curved || shotDist > 0.28 || actor?.hasPowerShot
      );

      sim.ball.startX = isRebound ? (isHomeTeam ? 0.91 : 0.09) : sim.ball.x;
      sim.ball.startY = isRebound ? 0.44 + Math.random() * 0.12 : sim.ball.y;
      sim.ball.startZ = sim.ball.z;
      sim.ball.targetX = attackX;
      sim.ball.targetY = targetY;
      sim.ball.targetZ = targetZ;
      sim.ball.peakZ = isTopCorner ? 0.05 : 0.08 + Math.random() * 0.08;
      sim.ball.curve =
        ev.curved || isTopCorner
          ? (Math.random() < 0.5 ? -1 : 1) * (0.045 + Math.random() * 0.035)
          : 0;
      sim.ball.t = 0;
      sim.ball.dur = isRebound ? 0.34 : 0.52;
      sim.ball.mode = isTopCorner ? 'top_corner' : ev.curved ? 'finesse' : 'shot';
      sim.ball.isShot = true;
      sim.ball.powerShot = isPower;
      sim.ball.physicsBounce = false;

      sim.goalFlash = 2.6;
      sim.goalSide = isHomeTeam ? 'right' : 'left';
      sim.goalText = `GOL! ${teamNameOf(match, ev.t)}`;
      sim.scorerId = actor?.id ?? null;
      sim.scorerTeam = ev.t;
      sim.celebrationTimer = 2.55;
      sim.celebrationCornerX = isHomeTeam ? 0.93 : 0.07;
      sim.celebrationCornerY = (actor?.y ?? 0.5) < 0.5 ? 0.08 : 0.92;
      sim.netImpactY = targetY;
      if (isHomeTeam) sim.netShakeRight = 1.9;
      else sim.netShakeLeft = 1.9;
      sim.camShake = Math.max(sim.camShake, 0.55);
      sim.lastPossessorTeam = ev.t;
      sim.replayPendingDelay = 0.72;
      sim.replayGoalLabel = `${ev.m}' ${teamAbbrOf(match, ev.t)}`;
      triggerKeeperDive(targetY);
      setCarrierFromEvent();
      onSensory?.('goal');
    } else if (ev.k === 's') {
      const outcome = ev.shotType || 'saved';
      const actor = ev.pid ? sim.players.find((pl) => pl.id === ev.pid) : undefined;
      if (outcome === 'woodwork') {
        const hitCrossbar = ev.txt.includes('poprzecz');
        const targetY = hitCrossbar ? 0.44 + Math.random() * 0.12 : Math.random() < 0.5 ? 0.422 : 0.578;
        const targetZ = hitCrossbar ? 0.092 : 0.04 + Math.random() * 0.04;
        const shotDist = Math.hypot((isHomeTeam ? 0.992 : 0.008) - sim.ball.x, targetY - sim.ball.y);
        sim.ball.startX = sim.ball.x;
        sim.ball.startY = sim.ball.y;
        sim.ball.startZ = sim.ball.z;
        sim.ball.targetX = isHomeTeam ? 0.992 : 0.008;
        sim.ball.targetY = targetY;
        sim.ball.targetZ = targetZ;
        sim.ball.peakZ = 0.06;
        sim.ball.curve = ev.curved ? (Math.random() < 0.5 ? -1 : 1) * 0.038 : 0;
        sim.ball.t = 0;
        sim.ball.dur = 0.46;
        sim.ball.mode = 'woodwork';
        sim.ball.isShot = true;
        sim.ball.powerShot = Boolean(ev.curved || shotDist > 0.25 || actor?.hasPowerShot);
        sim.ball.physicsBounce = false;
        triggerKeeperDive(targetY);
        setCarrierFromEvent();
        onSensory?.('woodwork');
      } else if (outcome === 'parried_corner') {
        const targetY = Math.random() < 0.5 ? 0.435 : 0.565;
        const shotDist = Math.hypot((isHomeTeam ? 0.96 : 0.04) - sim.ball.x, targetY - sim.ball.y);
        sim.ball.startX = sim.ball.x;
        sim.ball.startY = sim.ball.y;
        sim.ball.startZ = sim.ball.z;
        sim.ball.targetX = isHomeTeam ? 0.96 : 0.04;
        sim.ball.targetY = targetY;
        sim.ball.targetZ = 0.05;
        sim.ball.peakZ = 0.05;
        sim.ball.curve = ev.curved ? (Math.random() < 0.5 ? -1 : 1) * 0.035 : 0;
        sim.ball.t = 0;
        sim.ball.dur = 0.42;
        sim.ball.mode = 'parried_corner';
        sim.ball.isShot = true;
        sim.ball.powerShot = Boolean(ev.curved || shotDist > 0.25 || actor?.hasPowerShot);
        sim.ball.physicsBounce = false;
        triggerKeeperDive(targetY);
        setCarrierFromEvent();
      } else {
        const targetY = outcome === 'wide' ? (Math.random() < 0.5 ? 0.34 : 0.66) : 0.43 + Math.random() * 0.14;
        const shotDist = Math.hypot((isHomeTeam ? 0.955 : 0.045) - sim.ball.x, targetY - sim.ball.y);
        sim.ball.startX = sim.ball.x;
        sim.ball.startY = sim.ball.y;
        sim.ball.startZ = sim.ball.z;
        sim.ball.targetX = isHomeTeam ? 0.955 : 0.045;
        sim.ball.targetY = targetY;
        sim.ball.targetZ = outcome === 'wide' ? 0.08 : 0.03;
        sim.ball.peakZ = 0.07 + Math.random() * 0.1;
        sim.ball.curve = ev.curved ? (Math.random() < 0.5 ? -1 : 1) * 0.04 : 0;
        sim.ball.t = 0;
        sim.ball.dur = 0.5;
        sim.ball.mode = ev.curved ? 'finesse' : 'shot';
        sim.ball.isShot = true;
        sim.ball.powerShot = Boolean(ev.curved || shotDist > 0.26 || actor?.hasPowerShot);
        sim.ball.physicsBounce = false;
        triggerKeeperDive(targetY);
        setCarrierFromEvent();
      }
      sim.lastPossessorTeam = ev.t;
    } else if (ev.k === 'i2') {
      sim.ball.startX = sim.ball.x;
      sim.ball.startY = sim.ball.y;
      sim.ball.startZ = sim.ball.z;
      sim.ball.targetX = isHomeTeam ? 0.885 : 0.115;
      sim.ball.targetY = 0.5;
      sim.ball.targetZ = 0;
      sim.ball.peakZ = 0.03;
      sim.ball.curve = 0;
      sim.ball.t = 0;
      sim.ball.dur = 0.36;
      sim.ball.mode = 'pass';
      sim.ball.isShot = false;
      sim.ball.powerShot = false;
      sim.ball.physicsBounce = false;
    } else if (ev.k === 'o') {
      sim.ball.startX = sim.ball.x;
      sim.ball.startY = sim.ball.y;
      sim.ball.startZ = sim.ball.z;
      sim.ball.targetX = isHomeTeam ? 0.78 : 0.22;
      sim.ball.targetY = 0.2 + Math.random() * 0.6;
      sim.ball.targetZ = 0;
      sim.ball.peakZ = 0.22;
      sim.ball.curve = 0.025;
      sim.ball.t = 0;
      sim.ball.dur = 0.62;
      sim.ball.mode = 'lob';
      sim.ball.isShot = false;
      sim.ball.powerShot = false;
      sim.ball.physicsBounce = false;
    } else if (ev.k === 'y' || ev.k === 'r') {
      sim.camShake = Math.max(sim.camShake, ev.k === 'r' ? 0.75 : 0.45);
      onSensory?.('foul');
    }
  });
}

export function stepSimPhysics(
  sim: SimData,
  s: CareerState,
  m: MatchState,
  dt: number,
  isBroadcastZoom: boolean,
  is4D: boolean
): void {
  sim.time += dt;
  if (sim.goalFlash > 0) sim.goalFlash = Math.max(0, sim.goalFlash - dt);
  if (sim.celebrationTimer > 0) {
    sim.celebrationTimer = Math.max(0, sim.celebrationTimer - dt);
    if (sim.celebrationTimer === 0) sim.scorerId = null;
  }
  if (sim.woodworkFlash > 0) sim.woodworkFlash = Math.max(0, sim.woodworkFlash - dt);
  if (sim.netShakeLeft > 0) sim.netShakeLeft = Math.max(0, sim.netShakeLeft - dt);
  if (sim.netShakeRight > 0) sim.netShakeRight = Math.max(0, sim.netShakeRight - dt);
  if (sim.camShake > 0) sim.camShake = Math.max(0, sim.camShake - dt * 2.1);

  // Weather particle update
  const weather = m.weather || 'clear';
  sim.weatherParticles.forEach((pt) => {
    if (weather === 'rain') {
      pt.y += dt * pt.speed * 1.45;
      pt.x -= dt * 0.16;
      if (pt.y > 1) {
        pt.y = -0.04;
        pt.x = Math.random() * 1.1;
        if (Math.random() < 0.18 && sim.splashRipples.length < 18) {
          sim.splashRipples.push({ x: pt.x, y: 0.25 + Math.random() * 0.65, age: 0 });
        }
      }
      if (pt.x < -0.05) pt.x = 1.04;
    } else if (weather === 'snow') {
      pt.y += dt * pt.speed * 0.24;
      pt.x += Math.sin(sim.time * 1.8 + pt.sway) * dt * 0.04;
      if (pt.y > 1) {
        pt.y = -0.03;
        pt.x = Math.random();
      }
    }
  });
  for (let i = sim.splashRipples.length - 1; i >= 0; i--) {
    sim.splashRipples[i].age += dt;
    if (sim.splashRipples[i].age > 0.45) sim.splashRipples.splice(i, 1);
  }

  // Slow-Mo replay pending countdown in 4D mode
  if (is4D && sim.replayPendingDelay > 0) {
    sim.replayPendingDelay -= dt;
    if (sim.replayPendingDelay <= 0 && sim.replayBuffer.length > 18) {
      sim.replayActive = true;
      sim.replayCursor = Math.max(0, sim.replayBuffer.length - 72);
    }
  }

  const b = sim.ball;
  b.spinAngle += dt * (b.curve !== 0 ? 18 : b.isShot ? 12 : 6);

  // 1. 3D Ball Trajectory + Magnus Spin + Woodwork Rebound + Bounce Physics
  if (b.physicsBounce) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vz -= 0.72 * dt; // gravity
    b.z += b.vz * dt;
    b.vx *= 1 - Math.min(0.4, dt * 1.4);
    b.vy *= 1 - Math.min(0.4, dt * 1.4);

    if (b.z <= 0) {
      b.z = 0;
      if (Math.abs(b.vz) > 0.045) {
        b.vz = -b.vz * 0.52;
      } else {
        b.vz = 0;
        if (Math.hypot(b.vx, b.vy) < 0.06) {
          b.physicsBounce = false;
          sim.passCooldown = 0.25;
        }
      }
    }
    b.x = Math.max(0.01, Math.min(0.99, b.x));
    b.y = Math.max(0.02, Math.min(0.98, b.y));
  } else if (b.t < 1) {
    b.t = Math.min(1, b.t + dt / Math.max(0.16, b.dur));
    const ease = b.isShot ? 1 - Math.pow(1 - b.t, 1.85) : b.t;
    const baseX = b.startX + (b.targetX - b.startX) * ease;
    const baseY = b.startY + (b.targetY - b.startY) * ease;

    // Perpendicular vector for Magnus curve
    const dx = b.targetX - b.startX;
    const dy = b.targetY - b.startY;
    const len = Math.max(0.001, Math.hypot(dx, dy));
    const perpX = -dy / len;
    const perpY = dx / len;
    const bend = Math.sin(b.t * Math.PI) * b.curve;

    b.x = baseX + perpX * bend;
    b.y = baseY + perpY * bend;
    const linearZ = b.startZ * (1 - b.t) + b.targetZ * b.t;
    b.z = Math.max(0, linearZ + Math.sin(b.t * Math.PI) * b.peakZ);

    // Keeper deflection when parried to corner
    if (b.mode === 'parried_corner' && b.t >= 0.85) {
      b.physicsBounce = true;
      const onRight = b.targetX > 0.5;
      b.vx = onRight ? 0.04 : -0.04;
      b.vy = (b.y >= 0.5 ? 1 : -1) * (0.28 + Math.random() * 0.14);
      b.vz = 0.22;
      b.mode = 'corner_kick';
      b.isShot = false;
      sim.passCooldown = 0.65;
    }

    // Post / crossbar collision rebound back into penalty box
    if (b.mode === 'woodwork' && b.t >= 1) {
      b.physicsBounce = true;
      const onRight = b.targetX > 0.5;
      b.vx = onRight ? -(0.22 + Math.random() * 0.12) : 0.22 + Math.random() * 0.12;
      b.vy = (Math.random() - 0.5) * 0.28;
      b.vz = 0.18 + Math.random() * 0.12;
      b.mode = 'rebound';
      b.isShot = false;
      sim.woodworkFlash = 1.15;
      sim.woodworkPoint = { x: b.x, y: b.y, z: b.z };
      sim.camShake = Math.max(sim.camShake, 1.0);
      sim.passCooldown = 0.75;
    }
  }
  const [home] = m.teams;
  const me = m.isIntl ? home : s.club;
  const meIsHome = home === me;
  const [defLine, pressing, , width] = s.ins;
  const cmd = m.cmd;

  const isTikiTaka = s.passingStyle === 'short' || s.style === 'Tiki-Taka';
  const isCounter = s.passingStyle === 'counter' || s.style === 'Kontratak';
  const isGegen =
    s.pressLevel === 'gegenpress' ||
    s.outOfPossession === 'gegenpress' ||
    s.style === 'Gegenpressing' ||
    cmd === 'press';

  const myGoalsNow = m.ev.filter((e) => e.k === 'g' && e.t === me).length;
  const oppGoalsNow = m.ev.filter((e) => e.k === 'g' && e.t !== me).length;
  const isVaBanqueCBActive = cmd === 'all' && m.min >= 80 && myGoalsNow < oppGoalsNow;
  const vaBanqueCBId = isVaBanqueCBActive
    ? sim.players.find((pl) => pl.team === me && !pl.isGK && pl.pos === 'O' && (pl.id === null || !m.off.includes(pl.id)))?.id ?? null
    : null;

  if (b.t >= 1 && !b.isShot) {
    b.z = Math.max(0, b.z - dt * 0.35);
    b.isShot = false;
    sim.passCooldown -= dt;
    if (sim.passCooldown <= 0 && sim.goalFlash < 0.7) {
      const myHasBall = sim.lastPossessorTeam === me;
      // Higher possession retention in Tiki-taka & Time-wasting; higher turnover risk when opponent presses
      const switchChance = myHasBall
        ? isTikiTaka
          ? 0.11
          : cmd === 'time'
            ? 0.13
            : isCounter
              ? 0.25
              : 0.21
        : isGegen
          ? 0.34
          : cmd === 'time'
            ? 0.15
            : 0.22;

      const justFlipped = Math.random() < switchChance;
      if (justFlipped) {
        const other = m.teams.find((t) => t !== sim.lastPossessorTeam);
        if (other) sim.lastPossessorTeam = other;
      }

      const teamHasBallNow = sim.lastPossessorTeam === me;
      const carrier = sim.players.find(
        (pl) => pl.id === sim.ballCarrierId && pl.team === sim.lastPossessorTeam
      );
      const candidates = sim.players.filter(
        (pl) =>
          pl.team === sim.lastPossessorTeam &&
          pl.id !== sim.ballCarrierId &&
          (pl.id === null || !m.off.includes(pl.id))
      );

      let target = candidates[0] || sim.players[0];
      if (candidates.length > 0) {
        // Counter-attack: immediately launch long ball behind defense to fastest forward/winger after turnover!
        if (teamHasBallNow && isCounter && justFlipped) {
          const forwardRunners = [...candidates].sort((a, z) =>
            a.isHome ? z.x - a.x : a.x - z.x
          );
          target = forwardRunners[0] || candidates[0];
        } else {
          const runner = candidates.find((pl) => pl.runTimer > 0.15);
          if (runner && Math.random() < (isCounter ? 0.72 : 0.52)) {
            target = runner;
          } else {
            const scored = candidates
              .map((pl) => {
                const d = Math.hypot(pl.x - b.x, pl.y - b.y);
                const forwardBonus = (pl.isHome ? pl.x - b.x : b.x - pl.x) * (isTikiTaka ? 0.15 : cmd === 'time' ? -0.18 : 0.45);
                const tikiMidBonus =
                  teamHasBallNow && isTikiTaka
                    ? (pl.pos === 'P' || pl.pos === 'O' ? 0.35 : 0) + (d > 0.06 && d < 0.24 ? 0.45 : -0.25)
                    : d > 0.08 && d < 0.44
                      ? 0.25
                      : 0;
                const safeBackBonus =
                  teamHasBallNow && cmd === 'time' && d < 0.26 ? 0.35 : 0;
                return { pl, score: forwardBonus + tikiMidBonus + safeBackBonus + Math.random() * 0.4 };
              })
              .sort((u, v) => v.score - u.score);
            target = scored[0].pl;
          }
        }
      }

      if (target) {
        const isCounterLongBall = teamHasBallNow && isCounter && justFlipped;
        const leadX =
          target.runTargetX !== null
            ? target.runTargetX
            : target.x + (target.isHome ? (isCounterLongBall ? 0.09 : 0.04) : isCounterLongBall ? -0.09 : -0.04);
        const leadY =
          target.runTargetY !== null ? target.runTargetY : target.y + (Math.random() - 0.5) * 0.04;
        const tx = Math.max(0.05, Math.min(0.95, leadX));
        const ty = Math.max(0.06, Math.min(0.94, leadY));
        const dist = Math.hypot(tx - b.x, ty - b.y);

        b.startX = b.x;
        b.startY = b.y;
        b.startZ = b.z;
        b.targetX = tx;
        b.targetY = ty;
        b.targetZ = 0;

        const isWingCross =
          dist > 0.25 && Math.abs(ty - b.y) > 0.22 && (tx > 0.72 || tx < 0.28);
        b.peakZ = isCounterLongBall
          ? Math.min(0.26, Math.max(0.12, dist * 0.5))
          : isWingCross
            ? Math.min(0.32, dist * 0.65)
            : dist > 0.22 && !isTikiTaka
              ? Math.min(0.24, dist * 0.48)
              : dist > 0.13
                ? 0.035
                : 0.01;
        b.curve = isWingCross ? (ty > 0.5 ? -0.03 : 0.03) : dist > 0.26 ? (Math.random() - 0.5) * 0.03 : 0;
        b.mode = isWingCross ? 'cross' : b.peakZ > 0.08 ? 'lob' : 'pass';
        b.powerShot = false;
        b.t = 0;
        b.dur = teamHasBallNow && isTikiTaka
          ? Math.max(0.26, Math.min(0.68, dist * 1.35))
          : teamHasBallNow && cmd === 'time'
            ? Math.max(0.48, Math.min(1.15, dist * 2.0))
            : Math.max(0.34, Math.min(1.0, dist * 1.65));

        sim.ballCarrierId = target.id;
        sim.ballCarrierName = target.name;
        sim.ballCarrierTeam = target.team;
        sim.predictedTarget = {
          x: tx,
          y: ty,
          isShot: false,
          curve: b.curve,
        };
        sim.passCooldown =
          teamHasBallNow && isTikiTaka
            ? 0.14 + Math.random() * 0.24
            : teamHasBallNow && cmd === 'time'
              ? 0.55 + Math.random() * 0.5
              : carrier && carrier.pos === 'P'
                ? 0.22 + Math.random() * 0.4
                : 0.3 + Math.random() * 0.5;
      }
    }
  }

  b.trail.push({ x: b.x, y: b.y, z: b.z });
  if (b.trail.length > 14) b.trail.shift();

  // 2. Smart Line-Based Tactical Movement (Anti-Swarming + Through-Ball Runs + GK Dives + Va banque)
  const getTeamTac = (isMe: boolean) => {
    if (!isMe) return { lineShift: 0, pressFactor: 0.24, widthScale: 1.0 };
    let lineShift = (defLine - 3) * 0.05;
    let pressFactor = 0.16 + pressing * 0.06;
    const widthScale = 0.84 + (width - 1) * 0.085;
    if (isCounter) {
      lineShift -= 0.07;
    } else if (isTikiTaka) {
      lineShift += 0.04;
    }
    if (isGegen) {
      pressFactor = Math.max(pressFactor, 0.56);
      lineShift += 0.06;
    }
    if (cmd === 'bus') {
      lineShift = -0.19;
      pressFactor = 0.12;
    } else if (cmd === 'all') {
      lineShift = 0.22;
      pressFactor = 0.48;
    } else if (cmd === 'press') {
      lineShift += 0.08;
      pressFactor = 0.6;
    } else if (cmd === 'time') {
      lineShift -= 0.1;
      pressFactor = 0.14;
    }
    return { lineShift, pressFactor, widthScale };
  };

  const myTac = getTeamTac(true);
  const oppTac = getTeamTac(false);

  // Pick up to 2 pressers in Gegenpressing (1 otherwise) so team hunts aggressively without 10-man swarm
  const activePressers = new Map<string, Set<number | null>>();
  m.teams.forEach((teamId) => {
    const set = new Set<number | null>();
    if (teamId === sim.lastPossessorTeam) {
      activePressers.set(teamId, set);
      return;
    }
    const maxPressers = teamId === me && isGegen ? 2 : 1;
    const maxDist = teamId === me && isGegen ? 0.36 : 0.24;
    const sorted = sim.players
      .filter((pl) => pl.team === teamId && !pl.isGK && (pl.id === null || !m.off.includes(pl.id)))
      .map((pl) => ({ id: pl.id, d: Math.hypot(pl.x - b.x, pl.y - b.y) }))
      .filter((x) => x.d < maxDist)
      .sort((a, z) => a.d - z.d)
      .slice(0, maxPressers);
    sorted.forEach((x) => set.add(x.id));
    activePressers.set(teamId, set);
  });

  // Trigger periodic forward sprint behind opponent line for attacking runners
  sim.players.forEach((pl) => {
    if (pl.isGK) return;
    if (pl.runTimer > 0) {
      pl.runTimer = Math.max(0, pl.runTimer - dt);
      if (pl.runTimer === 0) {
        pl.runTargetX = null;
        pl.runTargetY = null;
      }
    } else if (
      pl.team === sim.lastPossessorTeam &&
      (pl.pos === 'N' || (pl.pos === 'P' && Math.abs(pl.baseY - 0.5) > 0.22)) &&
      pl.id !== sim.ballCarrierId &&
      Math.random() < dt * (pl.team === me && isCounter ? 0.7 : 0.42)
    ) {
      const dir = pl.isHome ? 1 : -1;
      const oppDefs = sim.players.filter((x) => x.team !== pl.team && x.pos === 'O');
      const oppLineX = oppDefs.length
        ? pl.isHome
          ? Math.max(...oppDefs.map((x) => x.x))
          : Math.min(...oppDefs.map((x) => x.x))
        : 0.5 + dir * 0.25;
      pl.runTargetX = Math.max(0.08, Math.min(0.92, oppLineX + dir * 0.065));
      pl.runTargetY = Math.max(0.12, Math.min(0.88, pl.baseY + (Math.random() - 0.5) * 0.14));
      pl.runTimer = 1.9;
    }
  });

  // Compute converging teammates during goal celebration (scorer + 4 closest outfield teammates)
  const celebrationMates = new Set<number | null>();
  let scorerObj: SimPlayer | undefined;
  if (sim.celebrationTimer > 0 && sim.scorerTeam) {
    scorerObj =
      (sim.scorerId !== null
        ? sim.players.find((pl) => pl.id === sim.scorerId && pl.team === sim.scorerTeam)
        : undefined) ||
      sim.players.find((pl) => pl.team === sim.scorerTeam && !pl.isGK);
    if (scorerObj) {
      sim.players
        .filter((pl) => pl.team === sim.scorerTeam && !pl.isGK && pl !== scorerObj)
        .sort(
          (a, z) =>
            Math.hypot(a.x - scorerObj!.x, a.y - scorerObj!.y) -
            Math.hypot(z.x - scorerObj!.x, z.y - scorerObj!.y)
        )
        .slice(0, 4)
        .forEach((pl) => celebrationMates.add(pl.id));
    }
  }

  // Compute desired targets with strict line compactness + smooth acceleration/deceleration interpolation
  sim.players.forEach((pl) => {
    if (pl.diveTimer > 0) {
      pl.diveTimer = Math.max(0, pl.diveTimer - dt);
      if (pl.diveTimer === 0) pl.diveDir = 0;
    }

    if (pl.isGK) {
      const targetY = 0.41 + b.y * 0.18;
      const gkAdvance = b.x > 0.35 && b.x < 0.65 ? 0.024 : 0.006;
      const targetX = pl.isHome ? 0.038 + gkAdvance : 0.962 - gkAdvance;
      const dvx = (targetX - pl.x) * 3.8;
      const dvy = (targetY - pl.y) * 4.8;
      const accel = Math.min(1, dt * 8.5);
      pl.vx += (dvx - pl.vx) * accel;
      pl.vy += (dvy - pl.vy) * accel;
      pl.x += pl.vx * dt;
      pl.y += pl.vy * dt;
      return;
    }

    // Goal celebration choreography: scorer sprints toward corner flag & teammates converge
    if (sim.celebrationTimer > 0 && scorerObj && pl === scorerObj) {
      const tx = sim.celebrationCornerX;
      const ty = sim.celebrationCornerY;
      const dvx = (tx - pl.x) * 4.2;
      const dvy = (ty - pl.y) * 4.2;
      const accel = Math.min(1, dt * 7.5);
      pl.vx += (dvx - pl.vx) * accel;
      pl.vy += (dvy - pl.vy) * accel;
      pl.x = Math.max(0.05, Math.min(0.95, pl.x + pl.vx * dt));
      pl.y = Math.max(0.05, Math.min(0.95, pl.y + pl.vy * dt));
      return;
    }

    const isMe = pl.team === me;
    const tac = isMe ? myTac : oppTac;
    const dir = pl.isHome ? 1 : -1;
    const hasTeamPoss = sim.lastPossessorTeam === pl.team;

    const ballPhaseX = (b.x - 0.5) * (isMe && isTikiTaka ? 0.38 : 0.48);
    const ballPhaseY = (b.y - 0.5) * 0.22;
    const possOffset = hasTeamPoss ? 0.11 * dir : isMe && isCounter ? -0.11 * dir : -0.07 * dir;
    const lineDepthMod =
      pl.pos === 'O' ? (hasTeamPoss ? -0.03 * dir : -0.05 * dir) : pl.pos === 'N' ? 0.05 * dir : 0;

    let lineInstrOffset = 0;
    if (isMe) {
      const li = s.lineInstr || DEFAULT_LINE_INSTR;
      if (pl.pos === 'O') {
        lineInstrOffset += (li.def === 'join' ? 0.065 : -0.04) * dir;
        if (s.offsideTrap) lineInstrOffset += 0.055 * dir;
      } else if (pl.pos === 'N') {
        lineInstrOffset += (li.att === 'run' ? 0.06 : -0.05) * dir;
      } else if (pl.pos === 'P' && li.mid === 'free') {
        lineInstrOffset += Math.sin(sim.time * 0.9 + pl.phase) * 0.035 * dir;
      }
    }

    let targetX =
      pl.baseX + possOffset + tac.lineShift * dir + lineDepthMod + lineInstrOffset + ballPhaseX;
    let targetY =
      0.5 +
      (pl.baseY - 0.5) * tac.widthScale +
      ballPhaseY +
      Math.cos(sim.time * 1.1 + pl.phase) * 0.012;

    if (sim.celebrationTimer > 0 && scorerObj && celebrationMates.has(pl.id)) {
      const ang = pl.phase;
      targetX = sim.celebrationCornerX * 0.55 + scorerObj.x * 0.45 + Math.cos(ang) * 0.045;
      targetY = sim.celebrationCornerY * 0.55 + scorerObj.y * 0.45 + Math.sin(ang) * 0.045;
    }

    // Va banque: send one center-back into the opponent penalty box in the last 10 minutes when trailing!
    if (isMe && vaBanqueCBId !== null && pl.id === vaBanqueCBId) {
      targetX = pl.isHome ? 0.87 : 0.13;
      targetY = 0.5 + Math.sin(sim.time * 1.4) * 0.08;
    }

    if (pl.runTimer > 0 && pl.runTargetX !== null && pl.runTargetY !== null) {
      targetX = pl.runTargetX;
      targetY = pl.runTargetY;
    }

    if (!hasTeamPoss && activePressers.get(pl.team)?.has(pl.id)) {
      const pressWeight = 0.58 + tac.pressFactor * 0.42;
      targetX += (b.x - targetX) * pressWeight;
      targetY += (b.y - targetY) * pressWeight;
    }

    if (pl.id !== null && pl.id === sim.ballCarrierId && b.t >= 0.92) {
      targetX = b.x + dir * 0.02;
      targetY = b.y;
    }

    for (const mate of sim.players) {
      if (mate === pl || mate.team !== pl.team || mate.isGK) continue;
      if (sim.celebrationTimer > 0 && (mate === scorerObj || celebrationMates.has(pl.id))) continue;
      const sx = pl.x - mate.x;
      const sy = pl.y - mate.y;
      const sd = Math.hypot(sx, sy);
      if (sd > 0.001 && sd < 0.058) {
        const push = (0.058 - sd) * 0.7;
        targetX += (sx / sd) * push;
        targetY += (sy / sd) * push;
      }
    }

    if (isMe && cmd === 'bus') {
      targetX = meIsHome ? Math.min(0.43, targetX) : Math.max(0.57, targetX);
    }

    targetX = Math.max(0.06, Math.min(0.94, targetX));
    targetY = Math.max(0.06, Math.min(0.94, targetY));

    const isReceiving = pl.id !== null && pl.id === sim.ballCarrierId && b.t > 0.65 && b.t < 1;
    const isSprinting = pl.runTimer > 0 || (sim.celebrationTimer > 0 && celebrationMates.has(pl.id));
    const speed = isReceiving
      ? 1.55
      : isSprinting
        ? 3.7
        : isMe && (isGegen || s.tackle === 'aggressive')
          ? 3.15
          : 2.3;

    // Smooth acceleration / deceleration velocity lerp (eliminates snapping & teleportation)
    const desiredVx = (targetX - pl.x) * speed;
    const desiredVy = (targetY - pl.y) * speed;
    const maxSpeed = isSprinting ? 0.36 : 0.27;
    const dvMag = Math.hypot(desiredVx, desiredVy);
    const clampedVx = dvMag > maxSpeed ? (desiredVx / dvMag) * maxSpeed : desiredVx;
    const clampedVy = dvMag > maxSpeed ? (desiredVy / dvMag) * maxSpeed : desiredVy;
    const lerpRate = isReceiving ? 5.2 : isSprinting ? 7.8 : 6.2;
    const accel = Math.min(1, dt * lerpRate);
    pl.vx += (clampedVx - pl.vx) * accel;
    pl.vy += (clampedVy - pl.vy) * accel;
    pl.x = Math.max(0.04, Math.min(0.96, pl.x + pl.vx * dt));
    pl.y = Math.max(0.04, Math.min(0.96, pl.y + pl.vy * dt));
  });

  // 3. Smooth Broadcast 2.5D & 4D Dynamic Camera (1.16x-1.24x play, auto-zoom in penalty box)
  const inBoxDanger = b.x > 0.72 || b.x < 0.28 || b.isShot || sim.goalFlash > 0 || sim.woodworkFlash > 0;
  const focusX = sim.celebrationTimer > 0 && scorerObj ? scorerObj.x : b.x;
  const focusY = sim.celebrationTimer > 0 && scorerObj ? scorerObj.y : b.y;
  const targetZoom = isBroadcastZoom
    ? sim.goalFlash > 0
      ? is4D
        ? 1.48
        : 1.38
      : b.isShot || sim.woodworkFlash > 0
        ? is4D
          ? 1.42
          : 1.36
        : inBoxDanger
          ? is4D
            ? 1.32
            : 1.30
          : is4D
            ? 1.2
            : 1.18
    : 1;
  const targetCamX = isBroadcastZoom ? Math.max(0.18, Math.min(0.82, focusX)) : 0.5;
  const targetCamY = isBroadcastZoom ? Math.max(0.24, Math.min(0.76, focusY)) : 0.5;

  sim.camZoom += (targetZoom - sim.camZoom) * Math.min(1, dt * 3.1);
  sim.camX += (targetCamX - sim.camX) * Math.min(1, dt * 3.6);
  sim.camY += (targetCamY - sim.camY) * Math.min(1, dt * 3.6);

  // Capture frame into Slow-Mo Replay buffer (~30 Hz)
  if (!sim.replayActive && Math.floor(sim.time * 60) % 2 === 0) {
    sim.replayBuffer.push({
      players: sim.players.map((pl) => ({
        x: pl.x,
        y: pl.y,
        diveDir: pl.diveDir,
        diveTimer: pl.diveTimer,
      })),
      ball: {
        x: b.x,
        y: b.y,
        z: b.z,
        isShot: b.isShot,
        powerShot: b.powerShot,
        spinAngle: b.spinAngle,
        trail: b.trail.map((tp) => ({ ...tp })),
      },
      netShakeLeft: sim.netShakeLeft,
      netShakeRight: sim.netShakeRight,
      netImpactY: sim.netImpactY,
    });
    if (sim.replayBuffer.length > 96) {
      sim.replayBuffer.shift();
    }
  }
}
