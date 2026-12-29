import { useEffect, useState } from 'react';
import { CLUBS, CLUB_IDS, LEAGUES, REAL_SQUADS } from './data';
import {
  API_BASE,
  CACHE_KEY,
  CLUB_ALIASES,
  LEAGUE_SPORTSDB_MAP,
  fetchCdnLeagueBadges,
  fetchWikipediaClubBadgesBatch,
  normKey,
  pickBestPlayerMatch,
  pickBestTeamRecord,
  queryWikiBatchPages,
  safeFetchJson,
  scoreWikiPlayerPage,
  stripDiacritics,
  syncMediaLookupMaps,
} from './mediaCache';
import type { SportsDbPlayer, SportsDbTeam } from './mediaCache';

const IDB_NAME = 'fc27_datapacks_db';
const IDB_VERSION = 1;
const STORE_LEAGUES = 'leaguePacks';
const STORE_CUSTOM = 'customPacks';
const LS_FALLBACK_KEY = 'fc27_datapacks_v1';
const REQUEST_GAP_MS = 220;
const RATE_LIMIT_WAIT_MS = 6000;
const WIKI_GAP_MS = 80;
const SDB_DEFAULT_COOLDOWN_MS = 60000;

let sdbCooldownUntil = 0;

export interface LeagueDataPack {
  leagueId: number;
  updatedAt: number;
  clubCount: number;
  playerCount: number;
  clubs: Record<string, string>;
  players: Record<string, string>;
}

export interface CustomDataPack {
  id: string;
  name: string;
  source: 'url' | 'file';
  sourceUrl?: string;
  updatedAt: number;
  clubCount: number;
  playerCount: number;
  clubs: Record<string, string>;
  players: Record<string, string>;
}

export interface DownloadProgressState {
  active: boolean;
  mode: 'single' | 'all';
  leagueId: number;
  leagueName: string;
  leagueIndex: number;
  totalLeagues: number;
  clubIndex: number;
  totalClubs: number;
  currentClubName: string;
  clubsFetched: number;
  playersFetched: number;
  phaseText: string;
}

export interface DataPacksSnapshot {
  hydrated: boolean;
  packs: Record<number, LeagueDataPack>;
  customPacks: CustomDataPack[];
  downloadedCount: number;
  totalLeagues: number;
  progress: DownloadProgressState | null;
}

let leaguePacks: Record<number, LeagueDataPack> = {};
let customPacks: CustomDataPack[] = [];
let hydrated = false;
let progressState: DownloadProgressState | null = null;
let cancelRequested = false;

const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((fn) => fn());
}

function rebuildMergedMedia(persistMirror = true): void {
  const mergedClubs: Record<string, string> = {};
  const mergedPlayers: Record<string, string> = {};

  for (const pack of Object.values(leaguePacks)) {
    for (const [k, v] of Object.entries(pack.clubs)) {
      if (v) mergedClubs[k] = v;
    }
    for (const [k, v] of Object.entries(pack.players)) {
      if (v) mergedPlayers[k] = v;
    }
  }

  // Custom JSON/URL packs override downloaded league packs
  for (const custom of customPacks) {
    for (const [k, v] of Object.entries(custom.clubs)) {
      if (v) mergedClubs[k] = v;
    }
    for (const [k, v] of Object.entries(custom.players)) {
      if (v) mergedPlayers[k] = v;
    }
  }

  syncMediaLookupMaps(mergedClubs, mergedPlayers);

  // Sync lightweight mirror into localStorage under fc27_media_cache without overflowing 5MB quota
  if (persistMirror && typeof window !== 'undefined' && window.localStorage) {
    try {
      const clubEntries = Object.entries(mergedClubs);
      const playerEntries = Object.entries(mergedPlayers).slice(0, 2200);
      window.localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          v: 5,
          mode: 'datapacks',
          clubs: Object.fromEntries(clubEntries),
          players: Object.fromEntries(playerEntries),
        })
      );
    } catch {
      // IndexedDB holds the full dataset safely if localStorage quota is exceeded
    }
  }
}

// ---------- IndexedDB Wrapper with localStorage Fallback ----------

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_LEAGUES)) {
          db.createObjectStore(STORE_LEAGUES, { keyPath: 'leagueId' });
        }
        if (!db.objectStoreNames.contains(STORE_CUSTOM)) {
          db.createObjectStore(STORE_CUSTOM, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function putLeaguePackDb(pack: LeagueDataPack): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_LEAGUES, 'readwrite');
        tx.objectStore(STORE_LEAGUES).put(pack);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
    return;
  }
  saveFallbackLocal();
}

async function deleteLeaguePackDb(leagueId: number): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_LEAGUES, 'readwrite');
        tx.objectStore(STORE_LEAGUES).delete(leagueId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
    return;
  }
  saveFallbackLocal();
}

async function putCustomPackDb(pack: CustomDataPack): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_CUSTOM, 'readwrite');
        tx.objectStore(STORE_CUSTOM).put(pack);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
    return;
  }
  saveFallbackLocal();
}

async function deleteCustomPackDb(id: string): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_CUSTOM, 'readwrite');
        tx.objectStore(STORE_CUSTOM).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
    return;
  }
  saveFallbackLocal();
}

async function clearAllDb(): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([STORE_LEAGUES, STORE_CUSTOM], 'readwrite');
        tx.objectStore(STORE_LEAGUES).clear();
        tx.objectStore(STORE_CUSTOM).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(LS_FALLBACK_KEY);
      window.localStorage.removeItem(CACHE_KEY);
    } catch {
      // Ignore
    }
  }
}

function saveFallbackLocal(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      LS_FALLBACK_KEY,
      JSON.stringify({ leaguePacks, customPacks })
    );
  } catch {
    // Ignore storage quota errors
  }
}

let hydratePromise: Promise<void> | null = null;

export function hydrateDataPacks(): Promise<void> {
  if (hydratePromise) return hydratePromise;
  hydratePromise = (async () => {
    const db = await openDb();
    if (db) {
      const [leaguesList, customList] = await Promise.all([
        readAllFromStore<LeagueDataPack>(db, STORE_LEAGUES),
        readAllFromStore<CustomDataPack>(db, STORE_CUSTOM),
      ]);
      db.close();
      const nextLeagues: Record<number, LeagueDataPack> = {};
      for (const lp of leaguesList) {
        if (lp && typeof lp.leagueId === 'number') {
          nextLeagues[lp.leagueId] = lp;
        }
      }
      leaguePacks = nextLeagues;
      customPacks = Array.isArray(customList)
        ? customList.sort((a, b) => b.updatedAt - a.updatedAt)
        : [];
    } else if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            leaguePacks?: Record<number, LeagueDataPack>;
            customPacks?: CustomDataPack[];
          };
          if (parsed.leaguePacks) leaguePacks = parsed.leaguePacks;
          if (Array.isArray(parsed.customPacks)) customPacks = parsed.customPacks;
        }
      } catch {
        // Ignore
      }
    }
    hydrated = true;
    rebuildMergedMedia();
    notify();
  })();
  return hydratePromise;
}

if (typeof window !== 'undefined') {
  void hydrateDataPacks();
}

export function formatPackDate(ts: number): string {
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function getDataPacksSnapshot(): DataPacksSnapshot {
  return {
    hydrated,
    packs: leaguePacks,
    customPacks,
    downloadedCount: Object.keys(leaguePacks).length,
    totalLeagues: LEAGUES.length,
    progress: progressState,
  };
}

export function useDataPacks(): DataPacksSnapshot {
  const [, setTick] = useState(0);

  useEffect(() => {
    void hydrateDataPacks();
    const fn = () => setTick((t) => t + 1);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);

  return getDataPacksSnapshot();
}

// ---------- Downloader Implementation ----------

async function sleepCancellable(ms: number): Promise<boolean> {
  const step = 250;
  let elapsed = 0;
  while (elapsed < ms) {
    if (cancelRequested) return false;
    await new Promise((r) => setTimeout(r, Math.min(step, ms - elapsed)));
    elapsed += step;
  }
  return !cancelRequested;
}

async function fetchSdbFast<T>(url: string): Promise<T | null> {
  if (cancelRequested) return null;
  if (Date.now() < sdbCooldownUntil) return null;
  const res = await safeFetchJson<T>(url);
  if (res.status === 'ok') return res.data;
  if (res.status === 'rate_limited') {
    const cooldownMs = res.retryAfterSec
      ? Math.min(180000, Math.max(15000, res.retryAfterSec * 1000))
      : SDB_DEFAULT_COOLDOWN_MS;
    sdbCooldownUntil = Date.now() + cooldownMs;
  }
  return null;
}

async function fetchSdbWithRetry<T>(
  url: string,
  onCooldown?: (waitSec: number) => void
): Promise<T | null> {
  if (cancelRequested) return null;
  if (Date.now() < sdbCooldownUntil) return null;
  const res = await safeFetchJson<T>(url);
  if (res.status === 'ok') return res.data;
  if (res.status === 'error') return null;

  // Record global cooldown so subsequent clubs never stall on 429
  const cooldownMs = res.retryAfterSec
    ? Math.min(180000, Math.max(15000, res.retryAfterSec * 1000))
    : SDB_DEFAULT_COOLDOWN_MS;
  sdbCooldownUntil = Date.now() + cooldownMs;

  // Wait only briefly for a single fallback badge attempt; skip long waits for players
  const shortWaitMs = Math.min(RATE_LIMIT_WAIT_MS, cooldownMs);
  onCooldown?.(Math.round(shortWaitMs / 1000));
  return null;
}

function getClubSquadPlayers(clubName: string): Array<{ name: string; ovr: number }> {
  const raw = REAL_SQUADS[clubName] || '';
  if (!raw) return [];
  return raw
    .split(';')
    .filter(Boolean)
    .map((entry) => {
      const parts = entry.split(',');
      return {
        name: (parts[0] || '').trim(),
        ovr: Number(parts[3] || 70),
      };
    })
    .filter((x) => x.name.length > 0)
    .sort((a, b) => b.ovr - a.ovr);
}

async function fillClubSquadFromWikipedia(
  clubName: string,
  squadNames: string[],
  playersMap: Record<string, string>
): Promise<number> {
  let added = 0;
  const missing = squadNames.filter((n) => !playersMap[normKey(n)]);
  if (missing.length === 0) return 0;

  // Skip if >= 90% of squad already has photos on refresh
  if (missing.length <= Math.floor(squadNames.length * 0.1) && squadNames.length >= 12) {
    return 0;
  }

  const stillMissingAfterEn: string[] = [];

  // Batch up to 25 players per EN request (50 titles = max anonymous MediaWiki batch)
  for (let i = 0; i < missing.length; i += 25) {
    if (cancelRequested) break;
    if (i > 0) {
      await sleepCancellable(WIKI_GAP_MS);
    }
    const chunk = missing.slice(i, i + 25);
    const enTitles: string[] = [];
    for (const name of chunk) {
      const slug = name.trim().replace(/\s+/g, '_');
      if (slug) enTitles.push(slug, `${slug}_(footballer)`);
    }
    // Lightweight pageimages|description (no extracts) is significantly faster
    const enRes = await queryWikiBatchPages('en', enTitles, false);

    for (const name of chunk) {
      let bestScore = 0;
      let bestUrl = '';
      for (const page of enRes.pages) {
        const s = scoreWikiPlayerPage(page, name, clubName);
        if (s > bestScore && page.thumbnail?.source) {
          bestScore = s;
          bestUrl = page.thumbnail.source;
        }
      }
      if (bestUrl) {
        playersMap[normKey(name)] = bestUrl;
        added++;
      } else {
        stillMissingAfterEn.push(name);
      }
    }
  }

  // Batch up to 50 players per PL Wikipedia request (1 title per player)
  for (let i = 0; i < stillMissingAfterEn.length; i += 50) {
    if (cancelRequested) break;
    await sleepCancellable(WIKI_GAP_MS);
    const chunk = stillMissingAfterEn.slice(i, i + 50);
    const plTitles = chunk
      .map((n) => n.trim().replace(/\s+/g, '_'))
      .filter(Boolean);
    const plRes = await queryWikiBatchPages('pl', plTitles, false);
    for (const name of chunk) {
      let bestScore = 0;
      let bestUrl = '';
      for (const page of plRes.pages) {
        const s = scoreWikiPlayerPage(page, name, clubName);
        if (s > bestScore && page.thumbnail?.source) {
          bestScore = s;
          bestUrl = page.thumbnail.source;
        }
      }
      if (bestUrl) {
        playersMap[normKey(name)] = bestUrl;
        added++;
      }
    }
  }

  return added;
}

async function runSingleLeagueDownload(
  leagueId: number,
  mode: 'single' | 'all',
  leagueIndex: number,
  totalLeagues: number
): Promise<boolean> {
  const league = LEAGUES.find((l) => l.id === leagueId);
  if (!league) return false;

  const clubs = CLUB_IDS.map((id) => CLUBS[id]).filter((c) => c.leagueId === leagueId);
  const existing = leaguePacks[leagueId];
  const clubsMap: Record<string, string> = existing ? { ...existing.clubs } : {};
  const playersMap: Record<string, string> = existing ? { ...existing.players } : {};
  const teamIds: Record<string, string> = {};

  const setProg = (patch: Partial<DownloadProgressState>) => {
    progressState = {
      active: true,
      mode,
      leagueId,
      leagueName: league.name,
      leagueIndex,
      totalLeagues,
      clubIndex: 0,
      totalClubs: clubs.length,
      currentClubName: '',
      clubsFetched: Object.keys(clubsMap).length,
      playersFetched: Object.keys(playersMap).length,
      phaseText: `Pobieranie herbów i twarzy: 0/${clubs.length} klubów...`,
      ...progressState,
      ...patch,
    };
    notify();
  };

  const flushPack = async (): Promise<LeagueDataPack | null> => {
    const clubCount = Object.keys(clubsMap).length;
    const playerCount = Object.keys(playersMap).length;
    if (clubCount === 0 && playerCount === 0) return null;
    const pack: LeagueDataPack = {
      leagueId,
      updatedAt: Date.now(),
      clubCount,
      playerCount,
      clubs: { ...clubsMap },
      players: { ...playersMap },
    };
    leaguePacks = { ...leaguePacks, [leagueId]: pack };
    await putLeaguePackDb(pack);
    rebuildMergedMedia();
    notify();
    return pack;
  };

  const clubNames = clubs.map((c) => c.name);

  // ---------- FAZA 1: Pobierz KAŻDY herb ligi (CDN + Wikipedia + TheSportsDB fallback) ----------
  setProg({
    leagueId,
    leagueName: league.name,
    leagueIndex,
    totalLeagues,
    clubIndex: 0,
    totalClubs: clubs.length,
    currentClubName: league.name,
    phaseText: `Pobieranie wszystkich herbów: ${league.name} (0/${clubs.length})...`,
  });

  // 1a. Instant CDN logo pack (covers ~93% of all 250 clubs in 1 request, zero rate limits)
  const cdnBadges = await fetchCdnLeagueBadges(league.name, clubNames);
  for (const [k, url] of Object.entries(cdnBadges)) {
    if (url) clubsMap[k] = url;
  }
  await flushPack();
  setProg({
    clubsFetched: Object.keys(clubsMap).length,
    phaseText: `Pobrano herby z CDN: ${Object.keys(clubsMap).length}/${clubs.length}...`,
  });
  if (cancelRequested) return false;

  // 1b. Batched Wikipedia infobox logos for any clubs not in the CDN pack (fills remaining ~100%)
  const missingAfterCdn = clubNames.filter((n) => !clubsMap[normKey(n)]);
  if (missingAfterCdn.length > 0) {
    setProg({
      clubsFetched: Object.keys(clubsMap).length,
      phaseText: `Uzupełnianie brakujących herbów (${missingAfterCdn.length}) z Wikipedii...`,
    });
    const wikiBadges = await fetchWikipediaClubBadgesBatch(missingAfterCdn);
    for (const [k, url] of Object.entries(wikiBadges)) {
      if (url && !clubsMap[k]) clubsMap[k] = url;
    }
    await flushPack();
  }
  if (cancelRequested) return false;

  // 1c. Final safety fallback via TheSportsDB for any single club still missing a badge
  const missingAfterWiki = clubs.filter((c) => !clubsMap[normKey(c.name)]);
  for (const club of missingAfterWiki) {
    if (cancelRequested) {
      await flushPack();
      return false;
    }
    setProg({
      currentClubName: club.name,
      clubsFetched: Object.keys(clubsMap).length,
      phaseText: `Szukam herbu w TheSportsDB: ${club.name}...`,
    });
    const aliases = CLUB_ALIASES[club.name] || [];
    const query = stripDiacritics(aliases[0] || club.name);
    const teamData = await fetchSdbWithRetry<{ teams?: SportsDbTeam[] | null }>(
      `${API_BASE}/searchteams.php?t=${encodeURIComponent(query)}`,
      (waitSec) =>
        setProg({
          phaseText: `Limit TheSportsDB przy ${club.name} — czekam ${waitSec}s...`,
        })
    );
    const picked = teamData?.teams
      ? pickBestTeamRecord(teamData.teams, club.name, league.country)
      : { badge: '', idTeam: '' };
    if (picked.badge) {
      clubsMap[normKey(club.name)] = picked.badge;
      await flushPack();
    }
    if (picked.idTeam) {
      teamIds[club.name] = picked.idTeam;
    }
    await sleepCancellable(REQUEST_GAP_MS);
  }

  // Persist completed badge set immediately before fetching player faces
  await flushPack();
  setProg({
    clubsFetched: Object.keys(clubsMap).length,
    phaseText: `Herby gotowe: ${Object.keys(clubsMap).length}/${clubs.length}. Łączę po twarze piłkarzy...`,
  });

  // ---------- FAZA 2: Twarze piłkarzy (szybki równoległy TheSportsDB + duże paczki Wikipedia) ----------
  const sdbLeague = LEAGUE_SPORTSDB_MAP[league.name];
  if (sdbLeague && !cancelRequested && Date.now() >= sdbCooldownUntil) {
    const leagueData = await fetchSdbFast<{ teams?: SportsDbTeam[] | null }>(
      `${API_BASE}/search_all_teams.php?l=${encodeURIComponent(sdbLeague)}`
    );
    if (cancelRequested) {
      await flushPack();
      return false;
    }
    const teams = leagueData?.teams || [];
    for (const c of clubs) {
      const picked = pickBestTeamRecord(teams, c.name, league.country);
      if (picked.badge && !clubsMap[normKey(c.name)]) {
        clubsMap[normKey(c.name)] = picked.badge;
      }
      if (picked.idTeam) {
        teamIds[c.name] = picked.idTeam;
      }
    }
  }

  for (let i = 0; i < clubs.length; i++) {
    if (cancelRequested) {
      await flushPack();
      return false;
    }
    const club = clubs[i];
    const squadList = getClubSquadPlayers(club.name);
    const squadNames = squadList.map((p) => p.name);
    const idTeam = teamIds[club.name];

    setProg({
      clubIndex: i + 1,
      totalClubs: clubs.length,
      currentClubName: club.name,
      clubsFetched: Object.keys(clubsMap).length,
      playersFetched: Object.keys(playersMap).length,
      phaseText: `Herby ${Object.keys(clubsMap).length}/${clubs.length} · Twarze: ${i + 1}/${clubs.length} (${club.name})...`,
    });

    // Run TheSportsDB roster (if available & not cooling down) in parallel with fast batched Wikipedia
    const sdbTask =
      idTeam && Date.now() >= sdbCooldownUntil
        ? fetchSdbFast<{ player?: SportsDbPlayer[] | null }>(
            `${API_BASE}/lookup_all_players.php?id=${encodeURIComponent(idTeam)}`
          )
        : Promise.resolve(null);

    const wikiTask = fillClubSquadFromWikipedia(club.name, squadNames, playersMap);

    const [squadRes] = await Promise.all([sdbTask, wikiTask]);
    if (cancelRequested) {
      await flushPack();
      return false;
    }

    if (squadRes?.player?.length) {
      const sdbPlayers = squadRes.player;
      for (const sp of sdbPlayers) {
        if (sp.strSport && sp.strSport !== 'Soccer') continue;
        if (sp.strPosition === 'Manager' || sp.strPosition === 'Coach') continue;
        const rawName = (sp.strPlayer || '').trim();
        const cutout = (sp.strCutout || sp.strThumb || '').trim();
        // Prefer TheSportsDB cutout PNG over Wikipedia photo!
        if (rawName && cutout) {
          playersMap[normKey(rawName)] = cutout;
        }
      }
      for (const p of squadList) {
        const pk = normKey(p.name);
        const matched = pickBestPlayerMatch(sdbPlayers, p.name, club.name);
        if (matched) playersMap[pk] = matched;
      }
    }

    // Update in-memory UI immediately without expensive JSON.stringify to localStorage on every club
    const snapshot: LeagueDataPack = {
      leagueId,
      updatedAt: Date.now(),
      clubCount: Object.keys(clubsMap).length,
      playerCount: Object.keys(playersMap).length,
      clubs: { ...clubsMap },
      players: { ...playersMap },
    };
    leaguePacks = { ...leaguePacks, [leagueId]: snapshot };
    rebuildMergedMedia(false);
    setProg({
      clubsFetched: snapshot.clubCount,
      playersFetched: snapshot.playerCount,
    });
  }

  await flushPack();
  return true;
}

export async function downloadLeaguePack(leagueId: number): Promise<void> {
  if (progressState?.active) return;
  await hydrateDataPacks();
  cancelRequested = false;
  try {
    await runSingleLeagueDownload(leagueId, 'single', 1, 1);
  } finally {
    progressState = null;
    notify();
  }
}

async function prefetchAllBadgesFast(): Promise<number> {
  const allClubs = CLUB_IDS.map((id) => CLUBS[id]);
  const totalClubCount = allClubs.length;
  const preBadgesByLeague: Record<number, Record<string, string>> = {};
  const allMissingWiki: Array<{ leagueId: number; name: string }> = [];

  progressState = {
    active: true,
    mode: 'all',
    leagueId: LEAGUES[0].id,
    leagueName: 'Wszystkie ligi',
    leagueIndex: 0,
    totalLeagues: LEAGUES.length,
    clubIndex: 0,
    totalClubs: totalClubCount,
    currentClubName: '',
    clubsFetched: 0,
    playersFetched: 0,
    phaseText: `Pobieranie wszystkich herbów (0/${totalClubCount})...`,
  };
  notify();

  let fetchedSoFar = 0;
  for (const lg of LEAGUES) {
    if (cancelRequested) break;
    const names = allClubs.filter((c) => c.leagueId === lg.id).map((c) => c.name);
    const existing = leaguePacks[lg.id]?.clubs || {};
    const cdn = await fetchCdnLeagueBadges(lg.name, names);
    const merged: Record<string, string> = { ...existing, ...cdn };
    preBadgesByLeague[lg.id] = merged;
    fetchedSoFar += names.filter((n) => Boolean(merged[normKey(n)])).length;
    for (const n of names) {
      if (!merged[normKey(n)]) {
        allMissingWiki.push({ leagueId: lg.id, name: n });
      }
    }
  }

  if (!cancelRequested && allMissingWiki.length > 0) {
    progressState = {
      ...progressState,
      clubIndex: fetchedSoFar,
      clubsFetched: fetchedSoFar,
      phaseText: `Uzupełnianie brakujących herbów (${allMissingWiki.length}) z Wikipedii...`,
    };
    notify();

    const wikiAll = await fetchWikipediaClubBadgesBatch(
      allMissingWiki.map((x) => x.name)
    );
    for (const item of allMissingWiki) {
      const k = normKey(item.name);
      if (wikiAll[k]) {
        preBadgesByLeague[item.leagueId][k] = wikiAll[k];
        fetchedSoFar++;
      }
    }
  }

  for (const lg of LEAGUES) {
    const clubsMap = preBadgesByLeague[lg.id] || {};
    if (Object.keys(clubsMap).length === 0) continue;
    const existing = leaguePacks[lg.id];
    const playersMap = existing ? { ...existing.players } : {};
    const pack: LeagueDataPack = {
      leagueId: lg.id,
      updatedAt: Date.now(),
      clubCount: Object.keys(clubsMap).length,
      playerCount: Object.keys(playersMap).length,
      clubs: clubsMap,
      players: playersMap,
    };
    leaguePacks = { ...leaguePacks, [lg.id]: pack };
    await putLeaguePackDb(pack);
  }
  rebuildMergedMedia();
  notify();
  return fetchedSoFar;
}

export async function downloadAllBadgesFast(): Promise<void> {
  if (progressState?.active) return;
  await hydrateDataPacks();
  cancelRequested = false;
  try {
    await prefetchAllBadgesFast();
  } finally {
    progressState = null;
    notify();
  }
}

export async function downloadAllLeaguePacks(): Promise<void> {
  if (progressState?.active) return;
  await hydrateDataPacks();
  cancelRequested = false;
  try {
    await prefetchAllBadgesFast();

    // Then run each league (any remaining badge fallback + fast player cutout faces)
    for (let i = 0; i < LEAGUES.length; i++) {
      if (cancelRequested) break;
      await runSingleLeagueDownload(LEAGUES[i].id, 'all', i + 1, LEAGUES.length);
    }
  } finally {
    progressState = null;
    notify();
  }
}

export function cancelDataPackDownload(): void {
  cancelRequested = true;
  if (progressState) {
    progressState = {
      ...progressState,
      phaseText: 'Zatrzymywanie pobierania...',
    };
    notify();
  }
}

// ---------- Custom JSON / URL Pack Importer (Superkickoff Style) ----------

function isSafeImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  );
}

function normalizeUrlMap(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = normKey(k);
    if (key && isSafeImageUrl(v)) {
      out[key] = v.trim();
    }
  }
  return out;
}

export function parseCustomPackPayload(
  rawJson: unknown,
  meta: { name?: string; source: 'url' | 'file'; sourceUrl?: string }
): CustomDataPack {
  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    throw new Error(
      'Nieprawidłowy format pliku JSON. Oczekiwano obiektu { "clubs": {...}, "players": {...} }.'
    );
  }
  const obj = rawJson as Record<string, unknown>;
  const clubs = normalizeUrlMap(obj.clubs ?? obj.teams);
  const players = normalizeUrlMap(obj.players ?? obj.faces);
  const clubCount = Object.keys(clubs).length;
  const playerCount = Object.keys(players).length;

  if (clubCount === 0 && playerCount === 0) {
    throw new Error(
      'Plik JSON nie zawiera żadnych poprawnych linków w polach "clubs" ani "players".'
    );
  }

  const rawName = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : meta.name;
  const name =
    rawName ||
    (meta.source === 'url' ? 'Paczka z linku URL' : 'Własna paczka JSON');

  return {
    id: `${meta.source}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`,
    name,
    source: meta.source,
    sourceUrl: meta.sourceUrl,
    updatedAt: Date.now(),
    clubCount,
    playerCount,
    clubs,
    players,
  };
}

export async function importCustomPackFromJson(
  jsonText: string,
  meta: { name?: string; source: 'url' | 'file'; sourceUrl?: string }
): Promise<CustomDataPack> {
  await hydrateDataPacks();
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Plik nie jest poprawnym dokumentem JSON.');
  }
  const pack = parseCustomPackPayload(parsed, meta);
  customPacks = [pack, ...customPacks];
  await putCustomPackDb(pack);
  rebuildMergedMedia();
  notify();
  return pack;
}

export async function importCustomPackFromUrl(url: string): Promise<CustomDataPack> {
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error('Podaj poprawny adres URL zaczynający się od https:// lub http://.');
  }
  const res = await fetch(trimmed, { mode: 'cors' });
  if (!res.ok) {
    throw new Error(`Serwer zwrócił błąd HTTP ${res.status} podczas pobierania paczki.`);
  }
  const text = await res.text();
  return importCustomPackFromJson(text, {
    name: trimmed.split('/').pop()?.replace(/\.json$/i, '') || 'Paczka URL',
    source: 'url',
    sourceUrl: trimmed,
  });
}

export async function removeLeaguePack(leagueId: number): Promise<void> {
  await hydrateDataPacks();
  const next = { ...leaguePacks };
  delete next[leagueId];
  leaguePacks = next;
  await deleteLeaguePackDb(leagueId);
  rebuildMergedMedia();
  notify();
}

export async function removeCustomPack(id: string): Promise<void> {
  await hydrateDataPacks();
  customPacks = customPacks.filter((p) => p.id !== id);
  await deleteCustomPackDb(id);
  rebuildMergedMedia();
  notify();
}

export async function clearAllDataPacks(): Promise<void> {
  await hydrateDataPacks();
  leaguePacks = {};
  customPacks = [];
  await clearAllDb();
  rebuildMergedMedia();
  notify();
}
