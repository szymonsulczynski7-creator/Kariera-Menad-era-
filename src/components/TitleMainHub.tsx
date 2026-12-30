import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Edit2,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Upload,
  User,
  X,
} from 'lucide-react';
import { CLUBS, LEAGUES, formatMoney, formatSeason } from '../game/data';
import { useDataPacks } from '../game/dataPacks';
import type { SaveSlotMeta } from '../game/saveManager';
import { MAX_SLOTS } from '../game/saveManager';
import { ClubBadge } from './ClubBadge';

interface TitleMainHubProps {
  saves: SaveSlotMeta[];
  activeSaveId: string;
  onLoadSave: (id: string) => void;
  onDeleteSave: (id: string) => void;
  onDuplicateSave?: (id: string) => void;
  onRenameSave?: (id: string, newLabel: string) => void;
  onNewGame: () => void;
  onOpenDataPacks: () => void;
  managerName: string;
  onUpdateManagerName: (name: string) => void;
  careerStats: {
    matchesPlayed: number;
    trophiesCount: number;
    reputation: number;
  };
  onExportSave: (id: string) => void;
  onImportSave: (jsonString: string) => void;
}

export function TitleMainHub({
  saves,
  activeSaveId,
  onLoadSave,
  onDeleteSave,
  onDuplicateSave,
  onRenameSave,
  onNewGame,
  onOpenDataPacks,
  managerName,
  onUpdateManagerName,
  careerStats,
  onExportSave,
  onImportSave,
}: TitleMainHubProps) {
  const { downloadedCount, totalLeagues, progress: packProgress } = useDataPacks();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [darkMode, setDarkMode] = useState(true);
  const [lang, setLang] = useState<'PL' | 'EN'>('PL');
  const [showSettings, setShowSettings] = useState(false);
  const [showTrophies, setShowTrophies] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(managerName);
  const [editingSaveId, setEditingSaveId] = useState<string | null>(null);
  const [saveLabelInput, setSaveLabelInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Total slides in carousel: all saves + 1 special "New Career" card (unless full 10 slots)
  const showNewCard = saves.length < MAX_SLOTS;
  const totalSlides = saves.length + (showNewCard ? 1 : 0);

  useEffect(() => {
    if (currentIndex >= totalSlides && totalSlides > 0) {
      setCurrentIndex(Math.max(0, totalSlides - 1));
    }
  }, [totalSlides, currentIndex]);

  const isNewCardIndex = showNewCard && currentIndex === saves.length;
  const currentSave = !isNewCardIndex ? saves[currentIndex] : null;

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportSave(reader.result);
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleStartRename = (save: SaveSlotMeta) => {
    setEditingSaveId(save.id);
    setSaveLabelInput(save.label);
  };

  const handleConfirmRename = (saveId: string) => {
    if (saveLabelInput.trim() && onRenameSave) {
      onRenameSave(saveId, saveLabelInput.trim());
    }
    setEditingSaveId(null);
  };

  return (
    <div
      className={`min-h-screen ${
        darkMode ? 'bg-[#090c10] text-[#f4f7f5]' : 'bg-[#f0f4f8] text-[#111827]'
      } flex flex-col justify-between selection:bg-[#A3E635] selection:text-[#0A0D12]`}
    >
      {/* 1. Top Bar & Manager Profile Card */}
      <header className="px-3 sm:px-6 pt-safe">
        <div className="max-w-[1200px] mx-auto h-13 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-[#A3E635] text-[#0A0D12] font-display text-base font-extrabold grid place-items-center shadow-md">
              ŁT
            </span>
            <span className="font-display text-lg sm:text-xl tracking-wide font-bold">
              Ławka trenerska
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-label="Przełącz tryb ciemny/jasny"
              className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 grid place-items-center transition-colors"
            >
              {darkMode ? (
                <Sun size={16} className="text-amber-400" />
              ) : (
                <Moon size={16} className="text-slate-700" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'PL' ? 'EN' : 'PL'))}
              aria-label="Wybór języka"
              className="h-9 px-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-[11px] font-bold transition-colors"
            >
              {lang}
            </button>
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              aria-label="Ustawienia"
              className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 grid place-items-center transition-colors"
            >
              <Settings size={16} className="text-[#a9b4c4]" />
            </button>
          </div>
        </div>

        {/* Manager Profile Card */}
        <div className="max-w-[720px] mx-auto w-full mt-2">
          <div className="rounded-2xl bg-[#131822] border border-white/10 p-3 sm:p-3.5 flex items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#A3E635] to-[#10B981] grid place-items-center text-[#0A0D12] shrink-0 font-bold">
                <User size={20} />
              </div>
              <div className="min-w-0">
                {editingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          onUpdateManagerName(nameInput);
                          setEditingName(false);
                        }
                      }}
                      className="h-7 px-2 rounded-lg bg-black/40 border border-[#A3E635] text-xs font-bold text-white max-w-[140px]"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateManagerName(nameInput);
                        setEditingName(false);
                      }}
                      className="px-2 h-7 rounded-lg bg-[#A3E635] text-[#0A0D12] text-[11px] font-bold"
                    >
                      OK
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-base font-bold text-[#f4f7f5] truncate">
                      {managerName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNameInput(managerName);
                        setEditingName(true);
                      }}
                      title="Edytuj imię trenera"
                      className="text-[#8f9db2] hover:text-[#A3E635] transition-colors"
                    >
                      <Edit2 size={12} />
                    </button>
                  </div>
                )}
                <div className="text-[11px] text-[#8f9db2] flex items-center gap-2">
                  <span>Menedżer Pro</span>
                  <span>·</span>
                  <span className="text-[#A3E635] font-semibold">
                    {saves.length}/{MAX_SLOTS} zapisanych karier
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-center">
                <div className="text-[10px] text-[#8f9db2]">Mecze</div>
                <div className="font-display text-base font-bold text-[#f4f7f5] leading-none mt-0.5">
                  {careerStats.matchesPlayed}
                </div>
              </div>
              <div className="w-px h-6 bg-white/10" />
              <div className="text-center">
                <div className="text-[10px] text-[#8f9db2]">Trofea</div>
                <div className="font-display text-base font-bold text-amber-400 leading-none mt-0.5">
                  {careerStats.trophiesCount}
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Horizontal Save Slots Carousel */}
      <main className="max-w-[720px] mx-auto w-full px-3 sm:px-6 my-auto py-3">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#8f9db2] tabular-nums px-1">
            <span className="font-display text-base text-[#f4f7f5]">Karuzela zapisów gry</span>
            <span>
              {isNewCardIndex
                ? `+ Nowy slot (${currentIndex + 1} / ${totalSlides})`
                : `Zapis ${currentIndex + 1} / ${saves.length}`}
            </span>
          </div>

          {/* Current Card: Either a Saved Career or + New Career CTA */}
          {isNewCardIndex ? (
            /* Special Card: + Utwórz nową karierę */
            <div className="relative rounded-3xl bg-[#131822]/90 border-2 border-dashed border-[#A3E635]/40 p-6 sm:p-7 space-y-4 shadow-2xl flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-[#A3E635]/15 border border-[#A3E635]/30 grid place-items-center text-[#A3E635] shadow-lg mt-2">
                <Plus size={32} strokeWidth={2.4} />
              </div>
              <div className="space-y-1 max-w-md">
                <h3 className="font-display text-2xl sm:text-3xl text-[#f4f7f5] leading-tight">
                  Utwórz nową karierę
                </h3>
                <p className="text-xs text-[#9ca8ba] leading-relaxed">
                  Rozpocznij nową przygodę klubową lub reprezentacyjną w wolnym slocie (do{' '}
                  {MAX_SLOTS} niezależnych gier) bez nadpisywania obecnych postępów.
                </p>
              </div>
              <button
                type="button"
                onClick={onNewGame}
                className="w-full max-w-sm h-12 rounded-2xl bg-gradient-to-r from-[#A3E635] to-[#10B981] hover:brightness-105 text-[#0A0D12] font-display text-xl tracking-wide flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-[0.98]"
              >
                <Plus size={20} strokeWidth={2.6} />
                <span>Wybierz klub i zacznij grę</span>
              </button>
            </div>
          ) : currentSave ? (
            /* Active Save Slot Card */
            <div className="relative rounded-3xl bg-[#131822] border-2 border-white/15 p-5 sm:p-6 space-y-4 shadow-2xl overflow-hidden">
              {/* Top Slot Action Header */}
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                {/* Editable Slot Label */}
                {editingSaveId === currentSave.id ? (
                  <div className="flex items-center gap-1.5 flex-1 min-w-0 mr-2">
                    <input
                      type="text"
                      value={saveLabelInput}
                      onChange={(e) => setSaveLabelInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleConfirmRename(currentSave.id);
                        if (e.key === 'Escape') setEditingSaveId(null);
                      }}
                      className="h-8 px-2.5 rounded-lg bg-black/50 border border-[#A3E635] text-xs font-bold text-white flex-1 min-w-0"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => handleConfirmRename(currentSave.id)}
                      className="w-8 h-8 rounded-lg bg-[#A3E635] text-[#0A0D12] grid place-items-center"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingSaveId(null)}
                      className="w-8 h-8 rounded-lg bg-white/10 text-white grid place-items-center"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-bold text-xs sm:text-sm text-[#f4f7f5] truncate">
                      {currentSave.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleStartRename(currentSave)}
                      title="Zmień nazwę zapisu"
                      className="text-[#8f9db2] hover:text-[#A3E635] p-1"
                    >
                      <Edit2 size={12} />
                    </button>
                    {activeSaveId === currentSave.id && (
                      <span className="px-1.5 py-0.5 rounded bg-[#A3E635]/20 text-[#A3E635] text-[9.5px] font-extrabold uppercase tracking-wider">
                        Aktywny
                      </span>
                    )}
                  </div>
                )}

                {/* Right Quick Action Icons */}
                <div className="flex items-center gap-1 shrink-0">
                  {onDuplicateSave && (
                    <button
                      type="button"
                      onClick={() => onDuplicateSave(currentSave.id)}
                      title="Duplikuj zapis (Zrób kopię zapasową)"
                      aria-label="Duplikuj zapis"
                      className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/16 border border-white/10 grid place-items-center text-[#cbd5e1] hover:text-[#A3E635] transition-colors"
                    >
                      <Copy size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onExportSave(currentSave.id)}
                    title="Eksportuj zapis do pliku JSON"
                    aria-label="Eksportuj zapis do pliku JSON"
                    className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/16 border border-white/10 grid place-items-center text-[#cbd5e1] hover:text-sky-400 transition-colors"
                  >
                    <Download size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSave(currentSave.id)}
                    title="Usuń zapis gry"
                    aria-label="Usuń zapis gry"
                    className="w-8 h-8 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 grid place-items-center text-red-300 transition-colors"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* Club Crest & Info */}
              <div className="flex flex-col items-center text-center space-y-2 pt-1">
                <div className="relative">
                  <ClubBadge
                    id={currentSave.club}
                    custom={currentSave.crest}
                    size={76}
                    className="drop-shadow-lg"
                  />
                </div>
                <div className="space-y-1">
                  <div className="font-display text-2xl sm:text-3xl text-[#f4f7f5] leading-tight">
                    {currentSave.clubName || CLUBS[currentSave.club]?.name || currentSave.club}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#8f9db2] tabular-nums">
                    <span>Sezon {formatSeason(currentSave.season)}</span>
                    <span>·</span>
                    <span>Kolejka {currentSave.round}</span>
                    <span>·</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                      {formatMoney(currentSave.budget)}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-[#6b7280]">
                    Ostatnia aktywność: {currentSave.updatedAt}
                  </div>
                </div>
              </div>

              {/* Actions Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onLoadSave(currentSave.id)}
                  className="w-full h-11 sm:h-12 rounded-2xl bg-gradient-to-r from-[#A3E635] to-[#10B981] hover:brightness-105 text-[#0A0D12] font-display text-xl tracking-wide flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-[0.98]"
                >
                  Wczytaj karierę
                </button>
                {onDuplicateSave && (
                  <button
                    type="button"
                    onClick={() => onDuplicateSave(currentSave.id)}
                    className="h-11 sm:h-12 px-3.5 rounded-2xl bg-white/8 hover:bg-white/15 border border-white/12 text-[#f4f7f5] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Copy size={14} className="text-[#A3E635]" />
                    <span className="hidden sm:inline">Kopia</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* No Saves Empty State */
            <div className="rounded-3xl bg-[#131822] border border-white/15 p-6 text-center space-y-3">
              <div className="text-[#8f9db2] text-sm">Brak zapisanych gier.</div>
              <button
                type="button"
                onClick={onNewGame}
                className="h-11 px-5 rounded-2xl bg-[#A3E635] text-[#0A0D12] font-bold text-sm inline-flex items-center gap-1.5"
              >
                <Plus size={16} /> Rozpocznij nową grę
              </button>
            </div>
          )}

          {/* Carousel Pagination Arrows & Dots */}
          {totalSlides > 1 && (
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  setCurrentIndex((prev) => (prev - 1 + totalSlides) % totalSlides)
                }
                aria-label="Poprzedni zapis"
                className="w-9 h-9 rounded-xl bg-[#131822] hover:bg-[#1a2232] border border-white/12 grid place-items-center text-[#f4f7f5] shadow-md transition-colors"
              >
                <ChevronLeft size={18} />
              </button>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: totalSlides }).map((_, i) => {
                  const isNewDot = showNewCard && i === saves.length;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCurrentIndex(i)}
                      aria-label={
                        isNewDot
                          ? 'Przejdź do nowej kariery'
                          : `Przejdź do zapisu ${i + 1}`
                      }
                      className={`h-2 rounded-full transition-all ${
                        currentIndex === i
                          ? isNewDot
                            ? 'w-6 bg-emerald-400'
                            : 'w-6 bg-[#A3E635]'
                          : 'w-2 bg-white/20'
                      }`}
                    />
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => (prev + 1) % totalSlides)}
                aria-label="Następny zapis"
                className="w-9 h-9 rounded-xl bg-[#131822] hover:bg-[#1a2232] border border-white/12 grid place-items-center text-[#f4f7f5] shadow-md transition-colors"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
      </main>

      {/* 3. Sticky Bottom Starter Bar & New Game CTA */}
      <footer
        className="sticky bottom-0 z-30 px-3 sm:px-6 lg:px-8 bg-[#0A0D12]/95 backdrop-blur-md border-t border-white/10 pt-2.5"
        style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTrophies(true)}
              title="Gablota trofeów i osiągnięć"
              aria-label="Gablota trofeów i osiągnięć"
              className="h-11 px-3 sm:px-3.5 rounded-2xl bg-[#131822] hover:bg-[#1a2232] border border-white/12 text-[#f4f7f5] flex items-center gap-1.5 text-xs font-bold shadow-md transition-colors"
            >
              <Trophy size={16} className="text-amber-400 shrink-0" />
              <span className="hidden sm:inline">Gablota</span>
            </button>

            <button
              type="button"
              onClick={onOpenDataPacks}
              title="Paczki Danych (Herby i Twarze)"
              aria-label="Paczki Danych (Herby i Twarze)"
              className="h-11 px-3 sm:px-3.5 rounded-2xl bg-[#131822] hover:bg-[#1a2232] border border-white/12 text-[#f4f7f5] flex items-center gap-1.5 text-xs font-bold shadow-md transition-colors"
            >
              <Cloud
                size={16}
                className={
                  packProgress?.active
                    ? 'text-[#A3E635] animate-pulse shrink-0'
                    : 'text-[#A3E635] shrink-0'
                }
              />
              <span className="hidden sm:inline">Paczki danych</span>
              <span className="px-1.5 py-0.5 rounded bg-[#A3E635]/15 text-[#A3E635] text-[10.5px] tabular-nums leading-none">
                {downloadedCount}/{totalLeagues}
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileImport}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Importuj zapis z pliku JSON"
              aria-label="Importuj zapis z pliku JSON"
              className="h-11 w-11 rounded-2xl bg-[#131822] hover:bg-[#1a2232] border border-white/12 text-[#f4f7f5] grid place-items-center shadow-md transition-colors"
            >
              <Upload size={16} className="text-sky-400" />
            </button>
          </div>

          <button
            type="button"
            onClick={onNewGame}
            className="h-11 sm:h-12 px-5 sm:px-7 rounded-2xl bg-gradient-to-r from-[#A3E635] to-[#10B981] hover:brightness-105 text-[#0A0D12] font-display text-xl sm:text-2xl tracking-wide flex items-center gap-2 shadow-xl transition-transform active:scale-[0.98]"
          >
            <Plus size={20} strokeWidth={2.6} />
            <span>Nowa gra</span>
          </button>
        </div>
      </footer>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#131822] border border-white/15 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl text-[#f4f7f5]">Ustawienia gry</h3>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="w-8 h-8 rounded-full bg-white/8 grid place-items-center text-[#cbd5e1]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/8">
                <span>Tryb graficzny</span>
                <span className="text-[#A3E635] font-bold">2.5D Broadcast Engine</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/8">
                <span>Liczba slotów kariery</span>
                <span className="text-[#A3E635] font-bold">Maksymalnie {MAX_SLOTS}</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/8">
                <span>Dźwięki meczowe</span>
                <span className="text-emerald-400 font-bold">Włączone</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="w-full h-10 rounded-xl bg-[#A3E635] text-[#0A0D12] font-bold text-sm"
            >
              Zamknij
            </button>
          </div>
        </div>
      )}

      {/* Trophies Modal */}
      {showTrophies && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#131822] border border-white/15 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy size={20} className="text-amber-400" />
                <h3 className="font-display text-xl text-[#f4f7f5]">Gablota trofeów</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTrophies(false)}
                className="w-8 h-8 rounded-full bg-white/8 grid place-items-center text-[#cbd5e1]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="text-xs text-[#9ca8ba]">
              Zdobyte trofea w Twoich karierach menedżerskich: {careerStats.trophiesCount}
            </div>
            <div className="p-4 rounded-2xl bg-white/5 border border-white/8 text-center space-y-2">
              <div className="font-display text-3xl font-extrabold text-amber-400">
                {careerStats.trophiesCount}
              </div>
              <div className="text-xs font-semibold text-[#f4f7f5]">
                {careerStats.trophiesCount === 0
                  ? 'Brak pucharów w gablocie. Wygraj ligę lub puchar w swojej karierze!'
                  : 'Gratulacje, Twój dorobek powiększa się z każdym sezonem!'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowTrophies(false)}
              className="w-full h-10 rounded-xl bg-[#A3E635] text-[#0A0D12] font-bold text-sm"
            >
              Zamknij
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
