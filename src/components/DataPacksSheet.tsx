import { useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudDownload,
  Download,
  FileJson,
  Link2,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { CLUBS, CLUB_IDS, LEAGUES } from '../game/data';
import {
  cancelDataPackDownload,
  clearAllDataPacks,
  downloadAllBadgesFast,
  downloadAllLeaguePacks,
  downloadLeaguePack,
  formatPackDate,
  importCustomPackFromJson,
  importCustomPackFromUrl,
  removeCustomPack,
  removeLeaguePack,
  useDataPacks,
} from '../game/dataPacks';
import { BottomSheet } from './BottomSheet';

interface DataPacksSheetProps {
  open: boolean;
  onClose: () => void;
  activeLeagueId?: number;
}

export function DataPacksSheet({
  open,
  onClose,
  activeLeagueId,
}: DataPacksSheetProps) {
  const { packs, customPacks, downloadedCount, totalLeagues, progress } = useDataPacks();
  const [tab, setTab] = useState<'leagues' | 'custom'>('leagues');
  const [jsonUrl, setJsonUrl] = useState('');
  const [busyCustom, setBusyCustom] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const clubCountByLeague = useMemo(() => {
    const map: Record<number, number> = {};
    for (const id of CLUB_IDS) {
      const lid = CLUBS[id].leagueId;
      map[lid] = (map[lid] || 0) + 1;
    }
    return map;
  }, []);

  if (!open) return null;

  const isDownloading = Boolean(progress?.active);
  const pct =
    progress && progress.totalClubs > 0
      ? Math.min(100, Math.round((progress.clubIndex / progress.totalClubs) * 100))
      : 0;

  const handleImportUrl = async () => {
    if (!jsonUrl.trim()) return;
    setBusyCustom(true);
    setFeedback(null);
    try {
      const imported = await importCustomPackFromUrl(jsonUrl);
      setJsonUrl('');
      setFeedback({
        ok: true,
        msg: `Pobrano paczkę „${imported.name}”: ${imported.clubCount} herbów i ${imported.playerCount} twarzy.`,
      });
    } catch (e) {
      setFeedback({
        ok: false,
        msg: e instanceof Error ? e.message : 'Nie udało się pobrać pliku JSON z podanego adresu.',
      });
    } finally {
      setBusyCustom(false);
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyCustom(true);
    setFeedback(null);
    try {
      const text = await file.text();
      const imported = await importCustomPackFromJson(text, {
        name: file.name.replace(/\.json$/i, ''),
        source: 'file',
      });
      setFeedback({
        ok: true,
        msg: `Wgrano paczkę „${imported.name}”: ${imported.clubCount} herbów i ${imported.playerCount} twarzy.`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : 'Nie udało się odczytać pliku JSON.',
      });
    } finally {
      setBusyCustom(false);
    }
  };

  const handleDownloadTemplate = () => {
    const sample = {
      name: 'Moja paczka FC 27',
      clubs: {
        'FC Barcelona': 'https://r2.thesportsdb.com/images/media/team/badge/vq97741684323626.png',
        'Real Madryt': 'https://r2.thesportsdb.com/images/media/team/badge/vwvwrw1473502969.png',
      },
      players: {
        'Lamine Yamal': 'https://r2.thesportsdb.com/images/media/player/cutout/m9n4ja1761512633.png',
        'Robert Lewandowski': 'https://r2.thesportsdb.com/images/media/player/cutout/1627804225.png',
      },
    };
    const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fc27-datapack-szablon.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      maxWidthClass="sm:max-w-2xl"
      ariaLabel="Paczki Danych (Data Packs)"
      headerLeft={
        <div className="w-11 h-11 rounded-2xl bg-[#A3E635]/15 border border-[#A3E635]/40 grid place-items-center text-[#A3E635] shrink-0">
          <Cloud size={22} />
        </div>
      }
      subtitle={`Opcjonalne grafiki społeczności · ${downloadedCount}/${totalLeagues} lig pobranych`}
      title="Paczki Danych (Data Packs)"
    >
      {/* Tab Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#0A0D12] border border-white/10">
        <button
          type="button"
          onClick={() => setTab('leagues')}
          className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
            tab === 'leagues'
              ? 'bg-[#A3E635] text-[#0A0D12]'
              : 'text-[#9ca8ba] hover:text-white'
          }`}
        >
          <CloudDownload size={15} />
          Ligi ({totalLeagues})
        </button>
        <button
          type="button"
          onClick={() => setTab('custom')}
          className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
            tab === 'custom'
              ? 'bg-[#A3E635] text-[#0A0D12]'
              : 'text-[#9ca8ba] hover:text-white'
          }`}
        >
          <FileJson size={15} />
          Własna paczka (JSON / URL)
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`rounded-2xl px-4 py-3 text-xs sm:text-sm border flex items-center justify-between gap-3 ${
            feedback.ok
              ? 'bg-[#12291c] border-[#A3E635]/40 text-[#d8ffb0]'
              : 'bg-[#2b1518] border-red-500/40 text-red-200'
          }`}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs opacity-75 hover:opacity-100 shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {tab === 'leagues' ? (
        <div className="space-y-4">
          {/* Top Batch Action / Live Progress */}
          {isDownloading && progress ? (
            <div className="rounded-2xl bg-[#0A0D12]/90 border border-[#A3E635]/45 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#A3E635] uppercase tracking-wider">
                    {progress.mode === 'all'
                      ? `Liga ${progress.leagueIndex}/${progress.totalLeagues} · ${progress.leagueName}`
                      : progress.leagueName}
                  </div>
                  <div className="text-sm font-medium text-[#f4f7f5] truncate mt-0.5">
                    {progress.phaseText}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cancelDataPackDownload}
                  className="h-10 px-3.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-red-200 text-xs font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <Square size={12} fill="currentColor" />
                  Zatrzymaj
                </button>
              </div>

              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#A3E635] to-[#10B981] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#9ca8ba] tabular-nums">
                <span>
                  Postęp klubów: <b className="text-[#f4f7f5]">{progress.clubIndex}/{progress.totalClubs}</b> ({pct}%)
                </span>
                <span>
                  Herby: <b className="text-[#A3E635]">{progress.clubsFetched}</b> · Twarze:{' '}
                  <b className="text-emerald-400">{progress.playersFetched}</b>
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => void downloadAllBadgesFast()}
                className="min-h-[44px] px-4 rounded-2xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-display text-lg tracking-wide flex items-center justify-center gap-2 transition-colors shrink-0"
              >
                <Zap size={16} fill="currentColor" />
                Same herby (~2 s)
              </button>

              <button
                type="button"
                onClick={() => void downloadAllLeaguePacks()}
                className="flex-1 min-h-[44px] px-4 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/15 text-[#f4f7f5] font-display text-lg tracking-wide flex items-center justify-center gap-2 transition-colors"
              >
                <Download size={16} />
                Wszystkie ligi (herby + twarze)
              </button>

              {(downloadedCount > 0 || customPacks.length > 0) && (
                confirmClearAll ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        void clearAllDataPacks();
                        setConfirmClearAll(false);
                      }}
                      className="min-h-[44px] px-3.5 rounded-xl bg-red-500 hover:bg-red-400 text-white text-xs font-semibold"
                    >
                      Potwierdź
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="min-h-[44px] px-3 rounded-xl bg-white/10 text-[#d5dde8] text-xs"
                    >
                      Anuluj
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="min-h-[44px] px-4 rounded-2xl bg-white/8 hover:bg-white/14 border border-white/10 text-[#d5dde8] text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Trash2 size={14} />
                    Wyczyść
                  </button>
                )
              )}
            </div>
          )}

          <p className="text-xs text-[#9ca8ba] leading-relaxed">
            Pobieranie najpierw kompletuje 100% herbów klubów danej ligi (CDN + Wikipedia + TheSportsDB), a następnie uzupełnia wycięte twarze zawodników (PNG). Dane zapisywane są lokalnie w pamięci IndexedDB urządzenia.
          </p>

          {/* List of all 15 Leagues */}
          <div className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#0A0D12]/65 overflow-hidden">
            {LEAGUES.map((league) => {
              const pack = packs[league.id];
              const count = clubCountByLeague[league.id] || 0;
              const isCurrentLeague = activeLeagueId === league.id;
              const isThisDownloading = isDownloading && progress?.leagueId === league.id;

              return (
                <div
                  key={league.id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-sm text-[#f4f7f5] truncate">
                        {league.name}
                      </span>
                      {isCurrentLeague && (
                        <span className="text-[11px] font-semibold text-[#A3E635] shrink-0">
                          · Twoja liga
                        </span>
                      )}
                    </div>

                    <div className="text-xs mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                      <span className="text-[#9ca8ba]">{league.country}</span>
                      <span className="text-[#5d697a]" aria-hidden="true">·</span>
                      <span className="text-[#9ca8ba]">{count} klubów</span>
                      <span className="text-[#5d697a]" aria-hidden="true">·</span>
                      {pack ? (
                        <span className="text-emerald-400 font-medium inline-flex items-center gap-1">
                          <CheckCircle2 size={12} className="shrink-0" />
                          Zaktualizowano: {formatPackDate(pack.updatedAt)} ({pack.clubCount}/{count} herb., {pack.playerCount} tw.)
                        </span>
                      ) : (
                        <span className="text-[#7b8799]">Niepobrano</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isDownloading}
                      onClick={() => void downloadLeaguePack(league.id)}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
                        pack
                          ? 'bg-white/10 hover:bg-white/16 text-[#f4f7f5]'
                          : 'bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12]'
                      }`}
                    >
                      {isThisDownloading ? (
                        <RefreshCw size={13} className="animate-spin" />
                      ) : pack ? (
                        <RefreshCw size={13} />
                      ) : (
                        <Download size={13} />
                      )}
                      {isThisDownloading ? 'Pobieranie...' : pack ? 'Odśwież' : 'Pobierz'}
                    </button>

                    {pack && !isDownloading && (
                      <button
                        type="button"
                        aria-label={`Usuń paczkę ${league.name}`}
                        title={`Usuń paczkę ${league.name}`}
                        onClick={() => void removeLeaguePack(league.id)}
                        className="w-10 h-10 rounded-xl bg-white/6 hover:bg-red-500/20 text-[#9ca8ba] hover:text-red-300 grid place-items-center transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-[#9ca8ba] leading-relaxed">
            Wgraj własną paczkę społecznościową w formacie JSON (jak w Superkickoff) z adresu URL lub bezpośrednio z pamięci telefonu/komputera. Własne paczki mają pierwszeństwo nad domyślnymi.
          </p>

          {/* Import from URL */}
          <div className="rounded-2xl bg-[#0A0D12]/70 border border-white/10 p-4 space-y-2.5">
            <label htmlFor="datapack-url-input" className="text-xs font-semibold text-[#d5dde8] flex items-center gap-1.5">
              <Link2 size={14} className="text-[#A3E635]" />
              Wklej link do pliku .json
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="datapack-url-input"
                type="url"
                value={jsonUrl}
                onChange={(e) => setJsonUrl(e.target.value)}
                placeholder="https://example.com/fc27-datapack.json"
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#131822] border border-white/12 text-base sm:text-sm text-[#f4f7f5] placeholder:text-[#667385] focus:outline-none focus:border-[#A3E635]"
              />
              <button
                type="button"
                disabled={busyCustom || !jsonUrl.trim()}
                onClick={() => void handleImportUrl()}
                className="min-h-[44px] px-4 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] disabled:opacity-40 text-[#0A0D12] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0"
              >
                {busyCustom ? 'Pobieranie...' : 'Pobierz URL'}
              </button>
            </div>
          </div>

          {/* Upload .json from device */}
          <div className="rounded-2xl bg-[#0A0D12]/70 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#f4f7f5]">
                Wgraj plik .json z dysku lub telefonu
              </div>
              <div className="text-[11px] text-[#9ca8ba] mt-0.5">
                Obsługuje obiekty {'{ "clubs": {...}, "players": {...} }'}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="min-h-[42px] px-3 rounded-xl bg-white/8 hover:bg-white/14 text-xs text-[#d5dde8] font-medium"
              >
                Pobierz szablon
              </button>
              <label className="min-h-[42px] px-4 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                <Upload size={14} />
                Wybierz .json
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {/* Installed Custom Packs */}
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#9ca8ba]">
              Wgrane własne paczki ({customPacks.length})
            </div>
            {customPacks.length === 0 ? (
              <div className="rounded-2xl border border-white/8 bg-[#0A0D12]/50 px-4 py-5 text-center text-xs text-[#7b8799]">
                Brak wgranych własnych paczek JSON.
              </div>
            ) : (
              <div className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#0A0D12]/65 overflow-hidden">
                {customPacks.map((cp) => (
                  <div
                    key={cp.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#f4f7f5] truncate">
                        {cp.name}
                      </div>
                      <div className="text-xs text-[#9ca8ba] mt-0.5 tabular-nums">
                        {cp.source === 'url' ? 'Link URL' : 'Plik JSON'} ·{' '}
                        {formatPackDate(cp.updatedAt)} · {cp.clubCount} herbów · {cp.playerCount} twarzy
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Usuń paczkę ${cp.name}`}
                      onClick={() => void removeCustomPack(cp.id)}
                      className="w-10 h-10 rounded-xl bg-white/6 hover:bg-red-500/20 text-[#9ca8ba] hover:text-red-300 grid place-items-center shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
