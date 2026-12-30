import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { LEAGUES } from '../game/data';
import type { CareerState, FormKey, MatchState, MatchViewMode } from '../game/types';
import {
  applyMatchEventsToSim,
  buildCustomAnchors,
  buildFormationAnchors,
  buildSimTeam,
  createWeatherParticles,
  readableTextColor,
  stepSimPhysics,
  teamAbbrOf,
  teamKitOf,
  teamNameOf,
} from './pitchSim';
import type { Anchor, SensoryCue, SimData, SimPlayer } from './pitchSim';

interface PitchCanvasProps {
  mode: Exclude<MatchViewMode, 'text'>;
  state: CareerState;
  match: MatchState;
  paused: boolean;
  highlightPlayerId?: number | null;
  showStaminaHint?: boolean;
  onRegisterHitTest?: (fn: ((clientX: number, clientY: number) => number | null) | null) => void;
  onSwitchMode?: (next: Exclude<MatchViewMode, 'text'>) => void;
}

const WEATHER_LABELS: Record<NonNullable<MatchState['weather']>, string> = {
  clear: 'Wieczór',
  rain: 'Deszcz',
  snow: 'Śnieg',
  sun: 'Słońce',
};

function triggerHaptic(cue: SensoryCue) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (cue === 'goal') navigator.vibrate([80, 40, 140, 40, 220]);
    else if (cue === 'woodwork') navigator.vibrate([90, 35, 70]);
    else if (cue === 'foul') navigator.vibrate([55]);
  } catch {
    // Ignore unsupported or blocked vibration calls
  }
}

export function PitchCanvas({
  mode,
  state,
  match,
  paused,
  highlightPlayerId = null,
  showStaminaHint = false,
  onRegisterHitTest,
  onSwitchMode,
}: PitchCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const turfPatternRef = useRef<CanvasPattern | null>(null);
  const carrierElRef = useRef<HTMLSpanElement | null>(null);
  const lastCarrierTextRef = useRef<string>('');
  const screenPlayersRef = useRef<Array<{ id: number; x: number; y: number }>>([]);
  const latestPropsRef = useRef({ mode, state, match, paused, highlightPlayerId, showStaminaHint });
  latestPropsRef.current = { mode, state, match, paused, highlightPlayerId, showStaminaHint };

  const lastEvLenRef = useRef(match.ev.length);
  const simRef = useRef<SimData | null>(null);
  const [replayVisible, setReplayVisible] = useState(false);
  const replayVisibleRef = useRef(false);

  useEffect(() => {
    if (!onRegisterHitTest) return;
    const hitTest = (clientX: number, clientY: number): number | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (
        clientX < rect.left - 16 ||
        clientX > rect.right + 16 ||
        clientY < rect.top - 16 ||
        clientY > rect.bottom + 16
      ) {
        return null;
      }
      const lx = clientX - rect.left;
      const ly = clientY - rect.top;
      let bestId: number | null = null;
      let bestDist = Infinity;
      for (const sp of screenPlayersRef.current) {
        const d = Math.hypot(lx - sp.x, ly - sp.y);
        if (d < bestDist && d <= 68) {
          bestDist = d;
          bestId = sp.id;
        }
      }
      return bestId;
    };
    onRegisterHitTest(hitTest);
    return () => onRegisterHitTest(null);
  }, [onRegisterHitTest]);

  // Sync player roster when lineups or formations change
  useEffect(() => {
    const [home, away] = match.teams;
    const me = match.isIntl ? home : state.club;
    const homeForm: FormKey = home === me ? state.form : '4-3-3';
    const awayForm: FormKey = away === me ? state.form : '4-3-3';
    const homeAnchors: Anchor[] =
      home === me && state.tacticMode === 'freeform' && state.customCoords
        ? buildCustomAnchors(state.customCoords, true)
        : buildFormationAnchors(homeForm, true);
    const awayAnchors: Anchor[] =
      away === me && state.tacticMode === 'freeform' && state.customCoords
        ? buildCustomAnchors(state.customCoords, false)
        : buildFormationAnchors(awayForm, false);

    const prevPlayers = simRef.current?.players;
    const nextPlayers: SimPlayer[] = [
      ...buildSimTeam(state, match, prevPlayers, home, homeForm, homeAnchors, true),
      ...buildSimTeam(state, match, prevPlayers, away, awayForm, awayAnchors, false),
    ];

    if (!simRef.current) {
      const starter = nextPlayers.find((p) => p.team === home && p.pos === 'P') || nextPlayers[0];
      simRef.current = {
        players: nextPlayers,
        ball: {
          x: 0.5,
          y: 0.5,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          startX: 0.5,
          startY: 0.5,
          startZ: 0,
          targetX: 0.5,
          targetY: 0.5,
          targetZ: 0,
          peakZ: 0,
          curve: 0,
          t: 1,
          dur: 0.8,
          mode: 'pass',
          isShot: false,
          powerShot: false,
          physicsBounce: false,
          spinAngle: 0,
          trail: [],
        },
        lastPossessorTeam: home,
        ballCarrierId: starter?.id ?? null,
        ballCarrierName: starter?.name ?? '',
        ballCarrierTeam: starter?.team ?? home,
        predictedTarget: null,
        goalFlash: 0,
        goalSide: null,
        goalText: '',
        scorerId: null,
        scorerTeam: '',
        celebrationTimer: 0,
        celebrationCornerX: 0.93,
        celebrationCornerY: 0.08,
        woodworkFlash: 0,
        woodworkPoint: null,
        netShakeLeft: 0,
        netShakeRight: 0,
        netImpactY: 0.5,
        passCooldown: 0.4,
        time: 0,
        camX: 0.5,
        camY: 0.5,
        camZoom: 1.18,
        camShake: 0,
        replayBuffer: [],
        replayPendingDelay: 0,
        replayActive: false,
        replayCursor: 0,
        replayGoalLabel: '',
        weatherParticles: createWeatherParticles(),
        splashRipples: [],
      };
    } else {
      simRef.current.players = nextPlayers;
    }
  }, [match, state]);

  // Trigger live animations & sensory feedback on match events
  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;
    if (match.ev.length > lastEvLenRef.current) {
      const added = match.ev.slice(lastEvLenRef.current);
      applyMatchEventsToSim(sim, match, added, (cue) => {
        if (latestPropsRef.current.mode === '4d') {
          triggerHaptic(cue);
        }
      });
    }
    lastEvLenRef.current = match.ev.length;
  }, [match]);

  // Clear replay if user leaves 4D mode
  useEffect(() => {
    if (mode !== '4d' && simRef.current?.replayActive) {
      simRef.current.replayActive = false;
      simRef.current.replayPendingDelay = 0;
      if (replayVisibleRef.current) {
        replayVisibleRef.current = false;
        setReplayVisible(false);
      }
    }
  }, [mode]);

  // Main 60 FPS animation & rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!turfPatternRef.current) {
      turfPatternRef.current = createTurfNoisePattern(ctx);
    }

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const {
        mode: viewMode,
        state: s,
        match: m,
        paused: isPaused,
        highlightPlayerId: hlId,
        showStaminaHint: staHint,
      } = latestPropsRef.current;
      const sim = simRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const W = Math.max(300, Math.round(rect.width));
      const H = Math.max(220, Math.round(rect.height));

      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      if (sim) {
        const is4D = viewMode === '4d';
        const isBroadcastZoom = viewMode === '3d' || is4D;
        const maxMin = m.extraTime ? 120 : 90;

        if (is4D && sim.replayActive && sim.replayBuffer.length > 0) {
          // Slow-Mo Replay playback (~0.35x speed relative to 30Hz buffer)
          sim.time += dt * 0.35;
          sim.replayCursor += dt * 10.5;
          if (sim.replayCursor >= sim.replayBuffer.length - 1) {
            sim.replayActive = false;
            sim.replayPendingDelay = 0;
          }
        } else if (!isPaused && m.min < maxMin) {
          try {
            stepSimPhysics(sim, s, m, dt, isBroadcastZoom, is4D);
          } catch (simErr) {
            console.error('Simulation physics step error:', simErr);
          }
        }

        if (replayVisibleRef.current !== sim.replayActive) {
          replayVisibleRef.current = sim.replayActive;
          setReplayVisible(sim.replayActive);
        }

        // Update ball carrier label directly without re-rendering React tree
        if (carrierElRef.current) {
          const teamAbbr = teamAbbrOf(m, sim.ballCarrierTeam);
          const nextTxt = sim.ballCarrierName
            ? `Przy piłce: ${sim.ballCarrierName}${teamAbbr ? ` (${teamAbbr})` : ''}`
            : '';
          if (nextTxt !== lastCarrierTextRef.current) {
            carrierElRef.current.textContent = nextTxt;
            lastCarrierTextRef.current = nextTxt;
          }
        }

        // Build snapshot during 4D Slow-Mo Replay so live sim state stays intact
        let renderSim: SimData = sim;
        if (is4D && sim.replayActive && sim.replayBuffer.length > 0) {
          const idx = Math.min(sim.replayBuffer.length - 1, Math.max(0, Math.floor(sim.replayCursor)));
          const rf = sim.replayBuffer[idx];
          renderSim = {
            ...sim,
            players: sim.players.map((pl, pi) => {
              const rp = rf.players[pi];
              return rp
                ? { ...pl, x: rp.x, y: rp.y, diveDir: rp.diveDir, diveTimer: rp.diveTimer }
                : pl;
            }),
            ball: {
              ...sim.ball,
              x: rf.ball.x,
              y: rf.ball.y,
              z: rf.ball.z,
              isShot: rf.ball.isShot,
              powerShot: rf.ball.powerShot,
              spinAngle: rf.ball.spinAngle,
              trail: rf.ball.trail,
            },
            netShakeLeft: rf.netShakeLeft,
            netShakeRight: rf.netShakeRight,
            netImpactY: rf.netImpactY,
            camX: Math.max(0.16, Math.min(0.84, rf.ball.x)),
            camY: Math.max(0.24, Math.min(0.76, rf.ball.y)),
            camZoom: 1.48,
            camShake: 0,
          };
        }

        screenPlayersRef.current = [];
        const shakeX =
          renderSim.camShake > 0 ? (Math.random() - 0.5) * 10 * renderSim.camShake : 0;
        const shakeY =
          renderSim.camShake > 0 ? (Math.random() - 0.5) * 10 * renderSim.camShake : 0;
        const focusDefenders = getFocusDefenderIds(renderSim, m);

        if (viewMode === '2d') {
          ctx.save();
          if (shakeX !== 0 || shakeY !== 0) ctx.translate(shakeX, shakeY);
          render2D(
            ctx,
            W,
            H,
            s,
            m,
            renderSim,
            screenPlayersRef.current,
            hlId,
            staHint,
            focusDefenders,
            turfPatternRef.current
          );
          ctx.restore();
        } else {
          // Apply Broadcast 2.5D & 4D Camera Zoom + Shake transform around projected action point
          const camZoom = renderSim.camZoom;
          const focal = proj3D(W, H, renderSim.camX, renderSim.camY, 0);
          const focusPx = focal.x;
          const focusPy = focal.y;

          const rawScreenPlayers: Array<{ id: number; x: number; y: number }> = [];
          ctx.save();
          ctx.translate(W * 0.5 + shakeX, H * 0.5 + shakeY);
          ctx.scale(camZoom, camZoom);
          ctx.translate(-focusPx, -focusPy);

          render3D(
            ctx,
            W,
            H,
            s,
            m,
            renderSim,
            rawScreenPlayers,
            hlId,
            staHint,
            is4D,
            focusDefenders,
            turfPatternRef.current
          );
          ctx.restore();

          for (const sp of rawScreenPlayers) {
            screenPlayersRef.current.push({
              id: sp.id,
              x: (sp.x - focusPx) * camZoom + W * 0.5 + shakeX,
              y: (sp.y - focusPy) * camZoom + H * 0.5 + shakeY,
            });
          }

          if (is4D) {
            render4DOverlay(ctx, W, H, m, renderSim);
          } else {
            renderBroadcastVignette(ctx, W, H);
          }
        }

        // Goal celebration canvas flash (suppressed slightly during slow-mo replay)
        if (sim.goalFlash > 0 && !sim.replayActive) {
          const alpha = Math.min(1, sim.goalFlash);
          ctx.save();
          ctx.globalAlpha = Math.min(0.22, alpha * 0.22);
          ctx.fillStyle = '#A3E635';
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }

        // Brief woodwork impact flash border
        if (sim.woodworkFlash > 0.7) {
          ctx.save();
          ctx.globalAlpha = (sim.woodworkFlash - 0.7) * 0.45;
          ctx.strokeStyle = '#fb923c';
          ctx.lineWidth = 6;
          ctx.strokeRect(3, 3, W - 6, H - 6);
          ctx.restore();
        }
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const skipReplay = () => {
    if (!simRef.current) return;
    simRef.current.replayActive = false;
    simRef.current.replayPendingDelay = 0;
    replayVisibleRef.current = false;
    setReplayVisible(false);
  };

  const weatherLabel = WEATHER_LABELS[match.weather || 'clear'];
  const isTopDown = mode === '2d';

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-white/15 bg-[#0A0D12] shadow-xl">
      <canvas
        ref={canvasRef}
        className="block w-full"
        style={{ height: mode === '2d' ? 340 : 385 }}
        aria-label={
          mode === '4d'
            ? 'Kinowy widok meczu 4D'
            : mode === '3d'
              ? 'Kamera TV Broadcast 2.5D'
              : 'Tablica taktyczna 2D z góry'
        }
      />

      {/* Top overlay: mode badge + replay skip + one-click camera switch */}
      <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
        <span className="px-2.5 py-1 rounded-lg bg-[#0A0D12]/80 border border-white/12 text-[10px] font-bold text-[#d5dde8] tracking-wide uppercase backdrop-blur-sm">
          {mode === '4d'
            ? `4D Kino · ${weatherLabel}`
            : mode === '3d'
              ? `Kamera TV (2.5D) · ${weatherLabel}`
              : 'Tablica Taktyczna (2D)'}
        </span>

        <div className="flex items-center gap-1.5">
          {replayVisible && (
            <button
              type="button"
              onClick={skipReplay}
              className="pointer-events-auto px-2.5 py-1 rounded-lg bg-red-600/90 hover:bg-red-500 border border-white/25 text-[10px] font-bold text-white tracking-wider uppercase transition-colors"
            >
              Powtórka 0.35x · Pomiń
            </button>
          )}
          {onSwitchMode && (
            <button
              type="button"
              onClick={() => onSwitchMode(isTopDown ? '3d' : '2d')}
              className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#131822]/90 hover:bg-[#1d2534] border border-[#A3E635]/50 text-[10px] font-bold text-[#A3E635] transition-colors backdrop-blur-sm"
            >
              <Camera size={12} />
              <span>{isTopDown ? 'Kamera TV (2.5D)' : 'Tablica Taktyczna (2D z góry)'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[11px] pointer-events-none">
        <span className="px-2 py-0.5 rounded-md bg-[#0A0D12]/82 border border-white/10 text-[#d5dde8] font-medium truncate max-w-[32%] backdrop-blur-sm">
          {teamNameOf(match, match.teams[0])} (←)
        </span>
        <span
          ref={carrierElRef}
          className="px-2.5 py-0.5 rounded-md bg-[#0A0D12]/90 border border-[#A3E635]/55 text-[#f4f7f5] font-semibold truncate max-w-[38%] backdrop-blur-sm"
        />
        <span className="px-2 py-0.5 rounded-md bg-[#0A0D12]/82 border border-white/10 text-[#d5dde8] font-medium truncate max-w-[32%] text-right backdrop-blur-sm">
          (→) {teamNameOf(match, match.teams[1])}
        </span>
      </div>
    </div>
  );
}

function createTurfNoisePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 64;
  tile.height = 64;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  for (let i = 0; i < 420; i++) {
    const x = (i * 37) % 64;
    const y = (i * 53 + Math.floor(i / 7) * 11) % 64;
    const light = i % 3 === 0;
    tctx.fillStyle = light ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.045)';
    tctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, 1);
  }
  return ctx.createPattern(tile, 'repeat');
}

function getFocusDefenderIds(sim: SimData, m: MatchState): Set<number> {
  const ids = new Set<number>();
  const carrierTeam = sim.ballCarrierTeam || sim.lastPossessorTeam;
  sim.players
    .filter(
      (pl) =>
        pl.id !== null &&
        pl.team !== carrierTeam &&
        !pl.isGK &&
        !m.off.includes(pl.id)
    )
    .map((pl) => ({ id: pl.id as number, d: Math.hypot(pl.x - sim.ball.x, pl.y - sim.ball.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 2)
    .forEach((x) => ids.add(x.id));
  return ids;
}

function renderBroadcastVignette(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.save();
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.52, W * 0.28, W * 0.5, H * 0.52, W * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function proj3D(W: number, H: number, nx: number, ny: number, nz = 0) {
  const topY = H * 0.255;
  const botY = H * 0.895;
  const topHalfW = W * 0.365;
  const botHalfW = W * 0.485;
  const cx = W * 0.5;
  const depth = Math.pow(Math.max(0, Math.min(1.15, ny)), 1.08);
  const yGround = topY + (botY - topY) * depth;
  const halfW = topHalfW + (botHalfW - topHalfW) * depth;
  const x = cx + (nx - 0.5) * 2 * halfW;
  const scale = 0.72 + depth * 0.46;
  const y = yGround - nz * (H * 0.42) * scale;
  return { x, y, scale, yGround };
}

function drawFootballPattern(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  spinAngle: number
) {
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(0.8, r * 0.16);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating panel seams for spin cue
  if (r >= 4) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.52)';
    ctx.lineWidth = Math.max(0.6, r * 0.13);
    for (let k = 0; k < 3; k++) {
      const a = spinAngle + (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.25, cy + Math.sin(a) * r * 0.25);
      ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(spinAngle) * r * 0.16, cy + Math.sin(spinAngle) * r * 0.16, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function render2D(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  s: CareerState,
  m: MatchState,
  sim: SimData,
  outScreenPlayers: Array<{ id: number; x: number; y: number }>,
  highlightPlayerId: number | null,
  showStaminaHint: boolean,
  focusDefenderIds: Set<number>,
  turfPattern: CanvasPattern | null
) {
  // Surrounding apron
  ctx.fillStyle = '#092e1c';
  ctx.fillRect(0, 0, W, H);

  const padX = Math.max(18, W * 0.045);
  const padY = Math.max(18, H * 0.085);
  const pw = W - padX * 2;
  const ph = H - padY * 2;
  const px = (nx: number) => padX + nx * pw;
  const py = (ny: number) => padY + ny * ph;

  // Mowed grass stripes
  const stripes = 12;
  const sw = pw / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#14693c' : '#187844';
    ctx.fillRect(padX + i * sw, padY, sw + 0.5, ph);
  }
  if (turfPattern) {
    ctx.fillStyle = turfPattern;
    ctx.fillRect(padX, padY, pw, ph);
  }
  // Subtle corner floodlight shadow vignette on 2D pitch
  const vig2 = ctx.createRadialGradient(W * 0.5, H * 0.5, pw * 0.25, W * 0.5, H * 0.5, pw * 0.65);
  vig2.addColorStop(0, 'rgba(255,255,255,0.04)');
  vig2.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vig2;
  ctx.fillRect(0, 0, W, H);

  // Crisp pitch lines
  ctx.strokeStyle = 'rgba(255,255,255,0.82)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(padX, padY, pw, ph);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(px(0.5), py(0));
  ctx.lineTo(px(0.5), py(1));
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(px(0.5), py(0.5), ph * 0.145, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(0.5), py(0.5), 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes & 6-yard boxes
  const boxW = pw * 0.155;
  const boxH = ph * 0.54;
  ctx.strokeRect(padX, py(0.5) - boxH / 2, boxW, boxH);
  ctx.strokeRect(padX + pw - boxW, py(0.5) - boxH / 2, boxW, boxH);

  const smallW = pw * 0.055;
  const smallH = ph * 0.25;
  ctx.strokeRect(padX, py(0.5) - smallH / 2, smallW, smallH);
  ctx.strokeRect(padX + pw - smallW, py(0.5) - smallH / 2, smallW, smallH);

  // Penalty spots & penalty arcs ("D")
  const penSpotOffset = pw * 0.11;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(padX + penSpotOffset, py(0.5), 2.2, 0, Math.PI * 2);
  ctx.arc(padX + pw - penSpotOffset, py(0.5), 2.2, 0, Math.PI * 2);
  ctx.fill();

  const arcR = ph * 0.135;
  ctx.beginPath();
  ctx.arc(padX + penSpotOffset, py(0.5), arcR, -0.68, 0.68);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + pw - penSpotOffset, py(0.5), arcR, Math.PI - 0.68, Math.PI + 0.68);
  ctx.stroke();

  // Corner arcs
  const cRad = Math.max(7, ph * 0.045);
  ctx.beginPath();
  ctx.arc(padX, padY, cRad, 0, Math.PI * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + pw, padY, cRad, Math.PI * 0.5, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + pw, padY + ph, cRad, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, padY + ph, cRad, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  // Goals
  const goalW = 8;
  const goalH = ph * 0.16;
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(padX - goalW, py(0.5) - goalH / 2, goalW, goalH);
  ctx.strokeRect(padX - goalW, py(0.5) - goalH / 2, goalW, goalH);
  ctx.fillRect(padX + pw, py(0.5) - goalH / 2, goalW, goalH);
  ctx.strokeRect(padX + pw, py(0.5) - goalH / 2, goalW, goalH);

  // Pressing zone halo around ball / active pressing area
  const b = sim.ball;
  const pressRadius = Math.min(pw, ph) * (0.12 + s.ins[1] * 0.018);
  const pressGrad = ctx.createRadialGradient(px(b.x), py(b.y), 4, px(b.x), py(b.y), pressRadius);
  pressGrad.addColorStop(0, 'rgba(163, 230, 53, 0.14)');
  pressGrad.addColorStop(1, 'rgba(163, 230, 53, 0)');
  ctx.fillStyle = pressGrad;
  ctx.beginPath();
  ctx.arc(px(b.x), py(b.y), pressRadius, 0, Math.PI * 2);
  ctx.fill();

  // Offside trap guide line when active
  const meTeamId = m.isIntl ? m.teams[0] : s.club;
  if (s.offsideTrap) {
    const myDef = sim.players.filter((p) => p.team === meTeamId && p.pos === 'O');
    if (myDef.length > 0) {
      const myHome = myDef[0].isHome;
      const lineX = myHome ? Math.max(...myDef.map((p) => p.x)) : Math.min(...myDef.map((p) => p.x));
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px(lineX), py(0));
      ctx.lineTo(px(lineX), py(1));
      ctx.stroke();
      ctx.restore();
    }
  }

  // Predicted pass / shot trajectory line (2D tactical vector preview)
  if ((b.t < 1 && !b.physicsBounce) || sim.predictedTarget) {
    const sx = px(b.x);
    const sy = py(b.y);
    const tx = b.t < 1 ? px(b.targetX) : px(sim.predictedTarget!.x);
    const ty = b.t < 1 ? py(b.targetY) : py(sim.predictedTarget!.y);
    const bend = b.t < 1 ? b.curve : sim.predictedTarget?.curve ?? 0;
    const dx = tx - sx;
    const dy = ty - sy;
    const dist = Math.hypot(dx, dy);

    if (dist > 14) {
      const mx = (sx + tx) * 0.5 - (dy / dist) * bend * pw;
      const my = (sy + ty) * 0.5 + (dx / dist) * bend * ph;
      ctx.save();
      ctx.strokeStyle = b.isShot ? 'rgba(250, 204, 21, 0.75)' : 'rgba(163, 230, 53, 0.52)';
      ctx.lineWidth = b.isShot ? 2 : 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target marker & directional arrowhead
      const ang = Math.atan2(ty - my, tx - mx);
      ctx.fillStyle = b.isShot ? 'rgba(250, 204, 21, 0.85)' : 'rgba(163, 230, 53, 0.78)';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - Math.cos(ang - 0.45) * 7, ty - Math.sin(ang - 0.45) * 7);
      ctx.lineTo(tx - Math.cos(ang + 0.45) * 7, ty - Math.sin(ang + 0.45) * 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Players
  const [home] = m.teams;
  sim.players.forEach((pl) => {
    const offPitch = pl.id !== null && m.off.includes(pl.id);
    if (offPitch) return;

    const kit = teamKitOf(m, pl.team);
    const x = px(pl.x);
    const y = py(pl.y);
    const r = Math.max(8, Math.min(11, Math.min(W, H) * 0.031));
    const hasBall = sim.ballCarrierId !== null && pl.id === sim.ballCarrierId;
    const isMe = pl.team === meTeamId;
    const isDropTarget = highlightPlayerId !== null && pl.id === highlightPlayerId;

    if (isMe && pl.id !== null) {
      outScreenPlayers.push({ id: pl.id, x, y });
    }

    if (isDropTarget) {
      ctx.save();
      ctx.fillStyle = 'rgba(163, 230, 53, 0.24)';
      ctx.strokeStyle = '#A3E635';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (hasBall || (sim.celebrationTimer > 0 && pl.id !== null && pl.id === sim.scorerId)) {
      const pulse = 0.5 + 0.5 * Math.sin(sim.time * 8.5);
      ctx.save();
      ctx.strokeStyle = `rgba(163, 230, 53, ${0.58 + pulse * 0.42})`;
      ctx.lineWidth = 2.1 + pulse * 0.9;
      ctx.beginPath();
      ctx.arc(x, y, r + 4.2 + pulse * 3.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Soft turf shadow
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 3.5, r * 1.15, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();

    // Miniature jersey silhouette in Tactical 2D with sleeves/shoulders & kit pattern
    const diveShiftY = pl.isGK && pl.diveTimer > 0 ? pl.diveDir * 7 * (pl.diveTimer / 0.85) : 0;
    const pxDraw = x;
    const pyDraw = y + diveShiftY;
    const fill = pl.isGK
      ? pl.team === home
        ? '#facc15'
        : '#38bdf8'
      : kit.primary;
    const stroke = isDropTarget ? '#A3E635' : pl.isGK ? '#0f172a' : kit.secondary;
    const drawJerseyPath = (cx: number, cy: number, rad: number) => {
      ctx.beginPath();
      ctx.moveTo(cx - rad * 0.58, cy - rad * 0.85);
      ctx.lineTo(cx - rad * 1.16, cy - rad * 0.42);
      ctx.lineTo(cx - rad * 0.92, cy + rad * 0.1);
      ctx.lineTo(cx - rad * 0.68, cy - rad * 0.08);
      ctx.lineTo(cx - rad * 0.68, cy + rad * 0.88);
      ctx.lineTo(cx + rad * 0.68, cy + rad * 0.88);
      ctx.lineTo(cx + rad * 0.68, cy - rad * 0.08);
      ctx.lineTo(cx + rad * 0.92, cy + rad * 0.1);
      ctx.lineTo(cx + rad * 1.16, cy - rad * 0.42);
      ctx.lineTo(cx + rad * 0.58, cy - rad * 0.85);
      ctx.quadraticCurveTo(cx, cy - rad * 0.52, cx - rad * 0.58, cy - rad * 0.85);
      ctx.closePath();
    };

    ctx.save();
    drawJerseyPath(pxDraw, pyDraw, r);
    ctx.clip();
    ctx.fillStyle = fill;
    ctx.fillRect(pxDraw - r * 1.3, pyDraw - r, r * 2.6, r * 2.1);
    if (!pl.isGK && kit.pattern !== 'solid') {
      ctx.fillStyle = kit.secondary;
      if (kit.pattern === 'stripes') {
        ctx.fillRect(pxDraw - r * 0.46, pyDraw - r, r * 0.24, r * 2);
        ctx.fillRect(pxDraw + r * 0.22, pyDraw - r, r * 0.24, r * 2);
      } else if (kit.pattern === 'hoops') {
        ctx.fillRect(pxDraw - r * 1.2, pyDraw - r * 0.42, r * 2.4, r * 0.3);
        ctx.fillRect(pxDraw - r * 1.2, pyDraw + r * 0.18, r * 2.4, r * 0.3);
      } else if (kit.pattern === 'halves') {
        ctx.fillRect(pxDraw, pyDraw - r, r * 1.2, r * 2);
      }
    }
    ctx.restore();

    ctx.strokeStyle = stroke;
    ctx.lineWidth = isDropTarget ? 2.4 : 1.5;
    drawJerseyPath(pxDraw, pyDraw, r);
    ctx.stroke();

    // Jersey number on back
    ctx.fillStyle = kit.pattern !== 'solid' && !pl.isGK ? '#ffffff' : readableTextColor(fill);
    ctx.font = `700 ${Math.round(r * 0.92)}px "Barlow Condensed", Barlow, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (kit.pattern !== 'solid' && !pl.isGK) {
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(0,0,0,0.82)';
      ctx.strokeText(String(pl.num), pxDraw, pyDraw + 1.2);
    }
    ctx.fillText(String(pl.num), pxDraw, pyDraw + 1.2);

    // Readable surname beneath player
    const labelFontSize = Math.max(8.5, Math.min(10, W * 0.0145));
    ctx.font = `600 ${labelFontSize.toFixed(1)}px Barlow, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(4, 16, 31, 0.88)';
    ctx.strokeText(pl.name, pxDraw, pyDraw + r + 2);
    ctx.fillStyle = isDropTarget ? '#A3E635' : hasBall ? '#bef264' : '#f4f7f5';
    ctx.fillText(pl.name, pxDraw, pyDraw + r + 2);

    // Compact stamina bar under ball carrier, 2 nearest defenders, or all user players during sub drag
    const isFocusDef = pl.id !== null && focusDefenderIds.has(pl.id);
    if (pl.id !== null && (hasBall || isFocusDef || (showStaminaHint && isMe))) {
      const sta = Math.round(m.sta[pl.id] ?? 100);
      const barW = 24;
      const barX = pxDraw - barW / 2;
      const barY = pyDraw + r + 13;
      ctx.fillStyle = 'rgba(7, 17, 11, 0.88)';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, 4.5);
      ctx.fillStyle = sta >= 70 ? '#A3E635' : sta >= 50 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(barX, barY, (barW * Math.max(0, Math.min(100, sta))) / 100, 2.5);
      if (showStaminaHint && isDropTarget) {
        const tag = `${sta}% ZMIANA`;
        ctx.font = '700 9px Barlow, sans-serif';
        ctx.fillStyle = '#07110b';
        ctx.fillRect(pxDraw - 28, pyDraw - r - 18, 56, 14);
        ctx.fillStyle = '#A3E635';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, pxDraw, pyDraw - r - 11);
      }
    }
  });

  // Ball trail (tapered speed streak on power shots, finesses & high lobs)
  if ((b.isShot || b.powerShot || b.curve !== 0 || b.peakZ > 0.12) && b.trail.length > 1) {
    for (let i = 1; i < b.trail.length; i++) {
      const prev = b.trail[i - 1];
      const tp = b.trail[i];
      const frac = i / b.trail.length;
      ctx.strokeStyle = b.powerShot
        ? `rgba(163, 230, 53, ${frac * 0.72})`
        : b.isShot
          ? `rgba(250, 204, 21, ${frac * 0.58})`
          : `rgba(255, 255, 255, ${frac * 0.34})`;
      ctx.lineWidth = (b.powerShot ? 6.2 : b.isShot ? 4.4 : 2.6) * frac;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px(prev.x), py(prev.y) - prev.z * 16);
      ctx.lineTo(px(tp.x), py(tp.y) - tp.z * 16);
      ctx.stroke();
    }
  }

  // Woodwork spark ring when ball strikes post or crossbar
  if (sim.woodworkFlash > 0 && sim.woodworkPoint) {
    const wp = sim.woodworkPoint;
    ctx.save();
    ctx.strokeStyle = `rgba(251, 146, 60, ${Math.min(1, sim.woodworkFlash)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px(wp.x), py(wp.y), (1.15 - sim.woodworkFlash) * 24 + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ball ground shadow & elevated ball
  const bx = px(b.x);
  const by = py(b.y);
  const lift = b.z * 44;
  const heightRatio = Math.min(1, b.z / 0.28);
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.16, 0.48 - heightRatio * 0.28)})`;
  ctx.beginPath();
  ctx.ellipse(
    bx + lift * 0.3,
    by + 3 + lift * 0.26,
    4.8 - heightRatio * 1.6,
    3.1 - heightRatio * 0.9,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const br = 4.6 + b.z * 9.5;
  drawFootballPattern(ctx, bx, by - lift * 0.52, br, b.spinAngle);
}

function render3D(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  s: CareerState,
  m: MatchState,
  sim: SimData,
  outScreenPlayers: Array<{ id: number; x: number; y: number }>,
  highlightPlayerId: number | null,
  showStaminaHint: boolean,
  is4D: boolean,
  focusDefenderIds: Set<number>,
  turfPattern: CanvasPattern | null
) {
  const weather = m.weather || 'clear';
  const [homeId, awayId] = m.teams;
  const homeKit = teamKitOf(m, homeId);
  const awayKit = teamKitOf(m, awayId);
  const leagueLabel = (LEAGUES[s.league]?.name || 'LIGA FC 27').toUpperCase();
  const homeTag = (teamAbbrOf(m, homeId) || teamNameOf(m, homeId).slice(0, 8)).toUpperCase();
  const awayTag = (teamAbbrOf(m, awayId) || teamNameOf(m, awayId).slice(0, 8)).toUpperCase();

  // Stadium sky / lighting atmosphere adjusted by weather
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  if (weather === 'sun') {
    bg.addColorStop(0, '#1e1b2e');
    bg.addColorStop(0.26, '#3a2b36');
    bg.addColorStop(0.34, '#0f3d23');
    bg.addColorStop(1, '#092a18');
  } else if (weather === 'rain') {
    bg.addColorStop(0, '#070b12');
    bg.addColorStop(0.28, '#131d2c');
    bg.addColorStop(0.34, '#0a2f1d');
    bg.addColorStop(1, '#062013');
  } else if (weather === 'snow') {
    bg.addColorStop(0, '#0e1726');
    bg.addColorStop(0.28, '#1e2c40');
    bg.addColorStop(0.34, '#123e2a');
    bg.addColorStop(1, '#0a2a1b');
  } else {
    bg.addColorStop(0, '#090c10');
    bg.addColorStop(0.28, '#10151d');
    bg.addColorStop(0.32, '#0b3520');
    bg.addColorStop(1, '#082617');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(-W * 0.6, -H * 0.6, W * 2.2, H * 2.2);

  // Floodlight towers & horizon glow
  const glow = ctx.createRadialGradient(W * 0.5, H * 0.14, 10, W * 0.5, H * 0.14, W * 0.62);
  glow.addColorStop(
    0,
    weather === 'sun' ? 'rgba(253, 186, 116, 0.28)' : 'rgba(147, 197, 253, 0.24)'
  );
  glow.addColorStop(1, 'rgba(7, 17, 31, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-W * 0.5, -H * 0.4, W * 2, H * 0.9);

  // Tiered stadium stands + crowd silhouette dots
  ctx.fillStyle = 'rgba(12, 20, 34, 0.94)';
  ctx.fillRect(-W * 0.4, H * 0.12, W * 1.8, H * 0.135);
  for (let row = 0; row < 4; row++) {
    const ry = H * (0.145 + row * 0.022);
    for (let sx = -40; sx < W + 40; sx += 9) {
      const pick = (sx + row * 7) % 11;
      ctx.fillStyle =
        pick === 0
          ? `${homeKit.primary}44`
          : pick === 5
            ? `${awayKit.primary}44`
            : 'rgba(255, 255, 255, 0.11)';
      ctx.fillRect(sx + (row % 2) * 4, ry, 4, 3);
    }
  }

  // Floodlight beams from corners
  const drawFloodlight = (lx: number, beamTargetX: number) => {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
    ctx.fillRect(lx - 7, H * 0.06, 14, 6);
    const beam = ctx.createLinearGradient(lx, H * 0.06, beamTargetX, H * 0.5);
    beam.addColorStop(0, weather === 'sun' ? 'rgba(253, 224, 71, 0.14)' : 'rgba(191, 219, 254, 0.13)');
    beam.addColorStop(1, 'rgba(191, 219, 254, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lx - 5, H * 0.065);
    ctx.lineTo(lx + 5, H * 0.065);
    ctx.lineTo(beamTargetX + W * 0.16, H * 0.5);
    ctx.lineTo(beamTargetX - W * 0.16, H * 0.5);
    ctx.closePath();
    ctx.fill();
  };
  drawFloodlight(W * 0.13, W * 0.31);
  drawFloodlight(W * 0.87, W * 0.69);

  const proj = (nx: number, ny: number, nz = 0) => proj3D(W, H, nx, ny, nz);

  // LED perimeter advertising boards along far touchline (showing league + club names & colors)
  const boardTL = proj(-0.02, -0.02, 0.042);
  const boardTR = proj(1.02, -0.02, 0.042);
  const boardBL = proj(-0.02, -0.02, 0);
  const boardBR = proj(1.02, -0.02, 0);
  const boardW = boardTR.x - boardTL.x;
  const boardH = boardBL.y - boardTL.y;
  const segCount = 3;
  const segW = boardW / segCount;
  const segs = [
    { label: homeTag, bg: '#111827', accent: homeKit.primary },
    { label: leagueLabel, bg: '#0A0D12', accent: '#A3E635' },
    { label: awayTag, bg: '#111827', accent: awayKit.primary },
  ];
  segs.forEach((seg, idx) => {
    const sx = boardTL.x + idx * segW;
    ctx.fillStyle = seg.bg;
    ctx.fillRect(sx, boardTL.y, segW, boardH);
    ctx.fillStyle = seg.accent;
    ctx.fillRect(sx, boardTL.y, segW, 2);
    ctx.fillRect(sx, boardBL.y - 1.5, segW, 1.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(sx, boardTL.y, segW, boardH);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${Math.max(7, Math.round(boardH * 0.56))}px "Barlow Condensed", Barlow, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(seg.label, sx + segW * 0.5, boardTL.y + boardH * 0.54, segW - 10);
  });

  // Side LED boards in perspective
  const drawSideBoard = (nx: number, accent: string) => {
    const p1 = proj(nx, 0, 0.036);
    const p2 = proj(nx, 1, 0.036);
    const p3 = proj(nx, 1, 0);
    const p4 = proj(nx, 0, 0);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(p4.x, p4.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  };
  drawSideBoard(-0.025, homeKit.primary);
  drawSideBoard(1.025, awayKit.primary);

  // Mowed grass stripes in perspective + subtle turf grain texture
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    const x0 = i / stripes;
    const x1 = (i + 1) / stripes;
    const tl = proj(x0, 0);
    const tr = proj(x1, 0);
    const br = proj(x1, 1);
    const bl = proj(x0, 1);
    const darkTurf = weather === 'rain' ? '#105430' : weather === 'snow' ? '#1b6645' : '#136438';
    const lightTurf = weather === 'rain' ? '#146439' : weather === 'snow' ? '#207550' : '#197945';
    ctx.fillStyle = i % 2 === 0 ? darkTurf : lightTurf;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fill();
  }
  if (turfPattern) {
    const ptTL = proj(0, 0);
    const ptTR = proj(1, 0);
    const ptBR = proj(1, 1);
    const ptBL = proj(0, 1);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ptTL.x, ptTL.y);
    ctx.lineTo(ptTR.x, ptTR.y);
    ctx.lineTo(ptBR.x, ptBR.y);
    ctx.lineTo(ptBL.x, ptBL.y);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = turfPattern;
    ctx.fillRect(ptBL.x - 20, ptTL.y, ptBR.x - ptBL.x + 40, ptBL.y - ptTL.y);
    // Subtle corner floodlight shadows on the grass edges
    const cornerGrad = ctx.createRadialGradient(W * 0.5, H * 0.55, W * 0.16, W * 0.5, H * 0.55, W * 0.62);
    cornerGrad.addColorStop(0, 'rgba(255,255,255,0.04)');
    cornerGrad.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = cornerGrad;
    ctx.fillRect(ptBL.x - 20, ptTL.y, ptBR.x - ptBL.x + 40, ptBL.y - ptTL.y);
    ctx.restore();
  }

  // Helper to draw pitch line segments in 3D space
  const drawLine = (x1: number, y1: number, x2: number, y2: number, alpha = 0.8, lw = 1.5) => {
    const a = proj(x1, y1);
    const b = proj(x2, y2);
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };

  // Outer lines & halfway line
  drawLine(0, 0, 1, 0, 0.82, 1.8);
  drawLine(1, 0, 1, 1, 0.86, 1.8);
  drawLine(1, 1, 0, 1, 0.92, 2.0);
  drawLine(0, 1, 0, 0, 0.86, 1.8);
  drawLine(0.5, 0, 0.5, 1, 0.78, 1.5);

  // Center circle ellipse in perspective
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const ang = (i / 40) * Math.PI * 2;
    const pt = proj(0.5 + Math.cos(ang) * 0.085, 0.5 + Math.sin(ang) * 0.145);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  // Penalty boxes & 6-yard boxes
  drawLine(0, 0.22, 0.16, 0.22);
  drawLine(0.16, 0.22, 0.16, 0.78);
  drawLine(0.16, 0.78, 0, 0.78);
  drawLine(1, 0.22, 0.84, 0.22);
  drawLine(0.84, 0.22, 0.84, 0.78);
  drawLine(0.84, 0.78, 1, 0.78);

  drawLine(0, 0.37, 0.055, 0.37);
  drawLine(0.055, 0.37, 0.055, 0.63);
  drawLine(0.055, 0.63, 0, 0.63);
  drawLine(1, 0.37, 0.945, 0.37);
  drawLine(0.945, 0.37, 0.945, 0.63);
  drawLine(0.945, 0.63, 1, 0.63);

  // Penalty arcs & spots in 3D perspective
  const drawArc3D = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i <= 18; i++) {
      const ang = a0 + ((a1 - a0) * i) / 18;
      const pt = proj(cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  };
  drawArc3D(0.11, 0.5, 0.078, 0.125, -0.72, 0.72);
  drawArc3D(0.89, 0.5, 0.078, 0.125, Math.PI - 0.72, Math.PI + 0.72);

  // 3D Goal Renderer with localized net impact ripple
  const drawGoal3D = (side: 'left' | 'right', shake: number) => {
    const gx = side === 'left' ? 0 : 1;
    const backX = side === 'left' ? -0.044 : 1.044;
    const goalH = 0.098;
    const waveDir = side === 'left' ? -1 : 1;
    const impactY = sim.netImpactY;

    const rippleAt = (ny: number, nzFactor: number) => {
      if (shake <= 0) return 0;
      const prox = Math.max(0.25, 1 - Math.abs(ny - impactY) / 0.14);
      const bulge = waveDir * 0.018 * (shake / 1.9) * prox * nzFactor;
      const osc = Math.sin(sim.time * 40 + ny * 26) * 0.008 * (shake / 1.9) * prox;
      return bulge + osc;
    };

    const fTopB = proj(gx, 0.42, goalH);
    const fBotB = proj(gx, 0.42, 0);
    const fTopF = proj(gx, 0.58, goalH);
    const fBotF = proj(gx, 0.58, 0);

    const bTopB = proj(backX + rippleAt(0.42, 0.85), 0.42, goalH * 0.96);
    const bBotB = proj(backX + rippleAt(0.42, 0.4), 0.42, 0);
    const bMidTop = proj(backX + rippleAt(0.5, 1.05), 0.5, goalH * 0.96);
    const bMidBot = proj(backX + rippleAt(0.5, 0.5), 0.5, 0);
    const bTopF = proj(backX + rippleAt(0.58, 0.85), 0.58, goalH * 0.96);
    const bBotF = proj(backX + rippleAt(0.58, 0.4), 0.58, 0);

    // Semi-transparent net back panel curving around impact
    ctx.fillStyle = shake > 0 ? 'rgba(163, 230, 53, 0.24)' : 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.moveTo(bTopB.x, bTopB.y);
    ctx.lineTo(bMidTop.x, bMidTop.y);
    ctx.lineTo(bTopF.x, bTopF.y);
    ctx.lineTo(bBotF.x, bBotF.y);
    ctx.lineTo(bMidBot.x, bMidBot.y);
    ctx.lineTo(bBotB.x, bBotB.y);
    ctx.closePath();
    ctx.fill();

    // Net mesh lines with localized displacement
    ctx.strokeStyle = shake > 0 ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 0.85;
    for (let i = 1; i < 6; i++) {
      const f = i / 6;
      const ny = 0.42 + f * 0.16;
      const rx = rippleAt(ny, 0.95);
      const p1 = proj(backX + rx * 0.4, ny, 0);
      const p2 = proj(backX + rx, ny, goalH * 0.96);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    for (let j = 1; j < 4; j++) {
      const nz = (j / 4) * goalH * 0.96;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const ny = 0.42 + (i / 6) * 0.16;
        const pt = proj(backX + rippleAt(ny, j / 4), ny, nz);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }

    // Side nets
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(fTopB.x, fTopB.y);
    ctx.lineTo(bTopB.x, bTopB.y);
    ctx.lineTo(bBotB.x, bBotB.y);
    ctx.lineTo(fBotB.x, fBotB.y);
    ctx.moveTo(fTopF.x, fTopF.y);
    ctx.lineTo(bTopF.x, bTopF.y);
    ctx.lineTo(bBotF.x, bBotF.y);
    ctx.lineTo(fBotF.x, fBotF.y);
    ctx.stroke();

    // Posts and crossbar
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.moveTo(fBotB.x, fBotB.y);
    ctx.lineTo(fTopB.x, fTopB.y);
    ctx.lineTo(fTopF.x, fTopF.y);
    ctx.lineTo(fBotF.x, fBotF.y);
    ctx.stroke();
  };

  drawGoal3D('left', sim.netShakeLeft);
  drawGoal3D('right', sim.netShakeRight);

  // Subtle projected turf directional preview line for pass / shot vector in Broadcast 2.5D
  const bPreview = sim.ball;
  if ((bPreview.t < 1 && !bPreview.physicsBounce) || sim.predictedTarget) {
    const startP = proj(bPreview.x, bPreview.y, 0);
    const endNx = bPreview.t < 1 ? bPreview.targetX : sim.predictedTarget!.x;
    const endNy = bPreview.t < 1 ? bPreview.targetY : sim.predictedTarget!.y;
    const endP = proj(endNx, endNy, 0);
    const dist = Math.hypot(endP.x - startP.x, endP.y - startP.y);
    if (dist > 16) {
      ctx.save();
      ctx.strokeStyle = bPreview.isShot
        ? 'rgba(250, 204, 21, 0.58)'
        : 'rgba(163, 230, 53, 0.42)';
      ctx.lineWidth = bPreview.isShot ? 2 : 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(startP.x, startP.y);
      ctx.lineTo(endP.x, endP.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const ang = Math.atan2(endP.y - startP.y, endP.x - startP.x);
      ctx.fillStyle = bPreview.isShot
        ? 'rgba(250, 204, 21, 0.72)'
        : 'rgba(163, 230, 53, 0.65)';
      ctx.beginPath();
      ctx.moveTo(endP.x, endP.y);
      ctx.lineTo(endP.x - Math.cos(ang - 0.45) * 6.5, endP.y - Math.sin(ang - 0.45) * 6.5);
      ctx.lineTo(endP.x - Math.cos(ang + 0.45) * 6.5, endP.y - Math.sin(ang + 0.45) * 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Depth-sorted entities (players + ball)
  const [home] = m.teams;
  const meTeamId = m.isIntl ? home : s.club;
  const drawItems: Array<{ ny: number; draw: () => void }> = [];

  sim.players.forEach((pl) => {
    if (pl.id !== null && m.off.includes(pl.id)) return;
    const isMe = pl.team === meTeamId;
    const basePre = proj(pl.x, pl.y, 0);
    if (isMe && pl.id !== null) {
      outScreenPlayers.push({ id: pl.id, x: basePre.x, y: basePre.y - 10 * basePre.scale });
    }
    drawItems.push({
      ny: pl.y,
      draw: () => {
        const kit = teamKitOf(m, pl.team);
        const base = proj(pl.x, pl.y, 0);
        const sc = base.scale;
        const bodyH = 19 * sc;
        const bodyW = 9.5 * sc;
        const hasBall = sim.ballCarrierId !== null && pl.id === sim.ballCarrierId;
        const isDropTarget = highlightPlayerId !== null && pl.id === highlightPlayerId;

        if (isDropTarget) {
          ctx.save();
          ctx.fillStyle = 'rgba(163, 230, 53, 0.24)';
          ctx.strokeStyle = '#A3E635';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(base.x, base.y + 1 * sc, 18 * sc, 7.2 * sc, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (hasBall || (sim.celebrationTimer > 0 && pl.id !== null && pl.id === sim.scorerId)) {
          const pulse = 0.5 + 0.5 * Math.sin(sim.time * 8.5);
          ctx.save();
          ctx.strokeStyle = `rgba(163, 230, 53, ${0.58 + pulse * 0.42})`;
          ctx.lineWidth = 2.0 + pulse * 0.8;
          ctx.beginPath();
          ctx.ellipse(
            base.x,
            base.y + 1 * sc,
            (13.5 + pulse * 3.8) * sc,
            (5.4 + pulse * 1.6) * sc,
            0,
            0,
            Math.PI * 2
          );
          ctx.stroke();
          ctx.restore();
        }

        const isDiving = pl.isGK && pl.diveTimer > 0 && pl.diveDir !== 0;
        const diveProgress = isDiving ? Math.sin((pl.diveTimer / 0.85) * Math.PI) : 0;
        const diveAngle = isDiving ? pl.diveDir * 1.15 * diveProgress : 0;
        const diveLiftY = isDiving ? -7 * sc * diveProgress : 0;

        // Ground shadow ellipse (elongates during GK dive)
        ctx.fillStyle = 'rgba(0,0,0,0.44)';
        ctx.beginPath();
        ctx.ellipse(
          base.x + 2 * sc,
          base.y + 1.5 * sc,
          (9.8 + diveProgress * 6) * sc,
          3.9 * sc,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        const jersey = pl.isGK
          ? pl.team === home
            ? '#facc15'
            : '#38bdf8'
          : kit.primary;
        const trim = isDropTarget ? '#A3E635' : pl.isGK ? '#0f172a' : kit.secondary;
        const shortsColor = pl.isGK ? '#0f172a' : kit.shorts;

        ctx.save();
        ctx.translate(base.x, base.y + diveLiftY);
        if (diveAngle !== 0) ctx.rotate(diveAngle);

        // Outstretched diving arms/gloves for GK save pose
        if (isDiving) {
          ctx.strokeStyle = jersey;
          ctx.lineWidth = 3 * sc;
          ctx.beginPath();
          ctx.moveTo(0, -bodyH * 0.8);
          ctx.lineTo(0, -bodyH * 1.45);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, -bodyH * 1.5, 2.5 * sc, 0, Math.PI * 2);
          ctx.fill();
        }

        // Miniature 2.5D jersey silhouette with shoulders & sleeves
        const ty = -bodyH;
        const th = bodyH * 0.72;
        const sw = bodyW * 0.72;
        const drawMiniJersey3D = () => {
          ctx.beginPath();
          ctx.moveTo(-bodyW * 0.42, ty);
          ctx.lineTo(-sw * 1.05, ty + th * 0.16);
          ctx.lineTo(-sw * 0.92, ty + th * 0.54);
          ctx.lineTo(-bodyW * 0.52, ty + th * 0.44);
          ctx.lineTo(-bodyW * 0.52, ty + th);
          ctx.lineTo(bodyW * 0.52, ty + th);
          ctx.lineTo(bodyW * 0.52, ty + th * 0.44);
          ctx.lineTo(sw * 0.92, ty + th * 0.54);
          ctx.lineTo(sw * 1.05, ty + th * 0.16);
          ctx.lineTo(bodyW * 0.42, ty);
          ctx.quadraticCurveTo(0, ty + th * 0.18, -bodyW * 0.42, ty);
          ctx.closePath();
        };
        ctx.save();
        drawMiniJersey3D();
        ctx.clip();
        ctx.fillStyle = jersey;
        ctx.fillRect(-sw * 1.2, ty, sw * 2.4, th + 1);
        if (!pl.isGK && kit.pattern !== 'solid') {
          ctx.fillStyle = kit.secondary;
          if (kit.pattern === 'stripes') {
            ctx.fillRect(-bodyW * 0.34, ty, bodyW * 0.2, th);
            ctx.fillRect(bodyW * 0.14, ty, bodyW * 0.2, th);
          } else if (kit.pattern === 'hoops') {
            ctx.fillRect(-sw * 1.2, ty + th * 0.24, sw * 2.4, th * 0.2);
            ctx.fillRect(-sw * 1.2, ty + th * 0.62, sw * 2.4, th * 0.2);
          } else if (kit.pattern === 'halves') {
            ctx.fillRect(0, ty, sw * 1.2, th);
          }
        }
        ctx.restore();

        ctx.strokeStyle = trim;
        ctx.lineWidth = Math.max(1.1, (isDropTarget ? 2.4 : 1.4) * sc);
        drawMiniJersey3D();
        ctx.stroke();

        // Shorts
        ctx.fillStyle = shortsColor;
        ctx.fillRect(-bodyW * 0.38, -bodyH * 0.28, bodyW * 0.76, bodyH * 0.26);

        // Head
        ctx.fillStyle = '#f3d2b3';
        ctx.beginPath();
        ctx.arc(0, -bodyH - 3.6 * sc, 3.4 * sc, 0, Math.PI * 2);
        ctx.fill();

        // Jersey number on back
        ctx.fillStyle = kit.pattern !== 'solid' && !pl.isGK ? '#ffffff' : readableTextColor(jersey);
        ctx.font = `700 ${Math.max(7.5, Math.round(8.6 * sc))}px "Barlow Condensed", Barlow, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (kit.pattern !== 'solid' && !pl.isGK) {
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = 'rgba(0,0,0,0.84)';
          ctx.strokeText(String(pl.num), 0, -bodyH * 0.61);
        }
        ctx.fillText(String(pl.num), 0, -bodyH * 0.61);
        ctx.restore();

        // Crisp player surname beneath player feet
        const labelFontSize = Math.max(8, Math.min(10, (is4D ? 8.2 : 8.8) * sc));
        ctx.font = `600 ${labelFontSize.toFixed(1)}px Barlow, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = 'rgba(4, 16, 31, 0.9)';
        ctx.strokeText(pl.name, base.x, base.y + 4 * sc);
        ctx.fillStyle = isDropTarget ? '#A3E635' : hasBall ? '#bef264' : '#f4f7f5';
        ctx.fillText(pl.name, base.x, base.y + 4 * sc);

        // Stamina bar visible for ball carrier, 2 closest defenders, or all user players during sub drag
        const isFocusDef = pl.id !== null && focusDefenderIds.has(pl.id);
        if (pl.id !== null && (hasBall || isFocusDef || (showStaminaHint && isMe))) {
          const sta = Math.round(m.sta[pl.id] ?? 100);
          const barW = 24 * sc;
          const barX = base.x - barW / 2;
          const barY = base.y + 14.5 * sc;
          ctx.fillStyle = 'rgba(7, 17, 11, 0.88)';
          ctx.fillRect(barX - 1, barY - 1, barW + 2, 4.5);
          ctx.fillStyle = sta >= 70 ? '#A3E635' : sta >= 50 ? '#f59e0b' : '#ef4444';
          ctx.fillRect(barX, barY, (barW * Math.max(0, Math.min(100, sta))) / 100, 2.5);
          if (showStaminaHint && isDropTarget) {
            ctx.font = `700 ${Math.max(8, Math.round(9 * sc))}px Barlow, sans-serif`;
            ctx.fillStyle = '#07110b';
            ctx.fillRect(base.x - 30 * sc, base.y - bodyH - 22 * sc, 60 * sc, 14 * sc);
            ctx.fillStyle = '#A3E635';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${sta}% ZMIANA`, base.x, base.y - bodyH - 15 * sc);
          }
        }
      },
    });
  });

  // Woodwork impact flash in 3D space
  if (sim.woodworkFlash > 0 && sim.woodworkPoint) {
    const wp = sim.woodworkPoint;
    drawItems.push({
      ny: wp.y,
      draw: () => {
        const pt = proj(wp.x, wp.y, wp.z);
        ctx.save();
        ctx.strokeStyle = `rgba(251, 146, 60, ${Math.min(1, sim.woodworkFlash)})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, (1.15 - sim.woodworkFlash) * 26 * pt.scale + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      },
    });
  }

  // Ball ground shadow + elevated 3D ball with arc height separation & spin
  const b = sim.ball;
  drawItems.push({
    ny: b.y,
    draw: () => {
      const ground = proj(b.x, b.y, 0);
      const air = proj(b.x, b.y, b.z);
      const heightRatio = Math.min(1, b.z / 0.28);

      // Shadow stays pinned to turf and separates/shrinks as ball rises
      const shadowScale = 1 - heightRatio * 0.44;
      ctx.fillStyle = `rgba(0,0,0,${Math.max(0.16, 0.56 - heightRatio * 0.36)})`;
      ctx.beginPath();
      ctx.ellipse(
        ground.x + heightRatio * 10,
        ground.y + 1.5 + heightRatio * 2.5,
        5.8 * ground.scale * shadowScale,
        2.7 * ground.scale * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Subtle vertical drop guide when ball is high on a lob/cross
      if (b.z > 0.055) {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.setLineDash([2, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ground.x, ground.y);
        ctx.lineTo(air.x, air.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Tapered momentum streak for power shots, PlayStyle shots & curved crosses
      if ((b.isShot || b.powerShot || b.curve !== 0) && b.trail.length > 1) {
        for (let i = 1; i < b.trail.length; i++) {
          const p0 = proj(b.trail[i - 1].x, b.trail[i - 1].y, b.trail[i - 1].z);
          const p1 = proj(b.trail[i].x, b.trail[i].y, b.trail[i].z);
          const frac = i / b.trail.length;
          ctx.strokeStyle = b.powerShot
            ? `rgba(163, 230, 53, ${frac * 0.78})`
            : b.isShot
              ? `rgba(250, 204, 21, ${frac * 0.62})`
              : `rgba(255, 255, 255, ${frac * 0.38})`;
          ctx.lineWidth = (b.powerShot ? 6.5 : b.isShot ? 4.2 : 2.2) * frac * p1.scale;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }

      // Elevated spinning 3D ball
      const r = (4.5 + heightRatio * 3.1) * air.scale;
      drawFootballPattern(ctx, air.x, air.y, r, b.spinAngle);
    },
  });

  drawItems.sort((a, bItem) => a.ny - bItem.ny).forEach((item) => item.draw());
}

function render4DOverlay(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  m: MatchState,
  sim: SimData
) {
  const weather = m.weather || 'clear';

  if (weather === 'rain') {
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
    ctx.lineWidth = 1.1;
    for (const pt of sim.weatherParticles) {
      const rx = pt.x * W;
      const ry = pt.y * H;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4 * pt.size, ry + 13 * pt.speed);
      ctx.stroke();
    }
    for (const sp of sim.splashRipples) {
      const alpha = Math.max(0, 0.36 * (1 - sp.age / 0.45));
      ctx.strokeStyle = `rgba(186, 230, 253, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(sp.x * W, sp.y * H, 4 + sp.age * 18, 1.8 + sp.age * 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  } else if (weather === 'snow') {
    ctx.save();
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    for (const pt of sim.weatherParticles) {
      ctx.beginPath();
      ctx.arc(pt.x * W, pt.y * H, pt.size * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (weather === 'sun') {
    ctx.save();
    const rays = ctx.createLinearGradient(0, 0, W * 0.65, H * 0.75);
    rays.addColorStop(0, 'rgba(253, 224, 71, 0.16)');
    rays.addColorStop(0.55, 'rgba(251, 146, 60, 0.05)');
    rays.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = rays;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W * 0.48, 0);
    ctx.lineTo(W * 0.92, H);
    ctx.lineTo(W * 0.18, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Subtle cinematic letterbox vignette + Slow-Mo Replay border
  ctx.save();
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.25, W * 0.5, H * 0.5, W * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, sim.replayActive ? 'rgba(0,0,0,0.42)' : 'rgba(0,0,0,0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  if (sim.replayActive) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
  }
  ctx.restore();
}
