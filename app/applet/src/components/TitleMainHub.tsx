import { useEffect, useRef, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Moon,
  Plus,
  Settings,
  Sun,
  Trash2,
  Trophy,
  Upload,
  User,
} from 'lucide-react';
import { CLUBS, LEAGUES, formatSeason } from '../game/data';
import { useDataPacks } from '../game/dataPacks';
import { ClubBadge } from './ClubBadge';

export interface SaveSlotMeta {
  id: string;
  saveName: string;
  label: string;
  updatedAt: string;
  club: string;
  crest: string | null;
  season: number;
  round: number;
  mode?: 'club' | 'national';
}

interface TitleMainHubProps {
  slots: SaveSlotMeta[];
  onLoadSave: (id: string) => void;
  onDeleteSave: (id: string) => void;
  onDuplicateSave: (id: string) => void;
  onUpdateSaveName: (id: string, newName: string) => void;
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
  slots,
  onLoadSave,
  onDeleteSave,
  onDuplicateSave,
  onUpdateSaveName,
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

  const [editingSaveName, setEditingSaveName] = useState(false);
  const [saveNameInput, setSaveNameInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const totalCardsCount = slots.length + 1; // slots + "+ Nowa kariera" card
  const isCreateNewCard = currentIndex >= slots.length;
  const currentSlot = !isCreateNewCard ? slots[currentIndex] || slots[0] : null;

  useEffect(() => {
    if (currentIndex >= totalCardsCount && totalCardsCount > 0) {
      setCurrentIndex(totalCardsCount - 1);
    }
  }, [totalCardsCount, currentIndex]);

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
  };

  return (
    <div className={`min-h-screen ${darkMode ? 'bg-[#090c10] text-[#f4f7f5]' : 'bg-[#f0f4f8] text-[#111827]'} flex flex-col justify-between selection:bg-[#A3E635] selection:text-[#0A0D12]`}>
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
              {darkMode ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} className="text-slate-700" />}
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
              <Settings size={16} />
            </button>
          </div>
        </div>

        {/* Manager Profile Card */}
        <div className="max-w-[1200px] mx-auto mt-1">
          <div className="rounded-2xl bg-gradient-to-r from-[#131b29] via-[#101722] to-[#121f18] border border-white/12 px-3.5 py-2.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-xl">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#A3E635]/15 border border-[#A3E635]/50 text-[#A3E635] grid place-items-center shrink-0">
                <User size={22} />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 min-w-0">
                  {editingName ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        maxLength={24}
                        className="h-7 px-2 rounded-lg bg-[#0A0D12] border border-[#A3E635] text-xs font-bold text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (nameInput.trim()) onUpdateManagerName(nameInput.trim());
                          setEditingName(false);
                        }}
                        className="h-7 px-2.5 rounded-lg bg-[#A3E635] text-[#0A0D12] text-[11px] font-bold"
                      >
                        Zapisz
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setNameInput(managerName);
                        setEditingName(true);
                      }}
                      className="font-display text-xl text-[#f4f7f5] leading-none hover:text-[#A3E635] transition-colors truncate text-left"
                      title="Kliknij, aby edytować imię trenera"
                    >
                      {managerName}
                    </button>
                  )}
                </div>
                <div className="text-[11px] text-[#9ca8ba] tabular-nums">
                  Trener klasy światowej · Reputacja <b className="text-[#A3E635]">{careerStats.reputation} pkt</b>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs tabular-nums bg-[#0A0D12]/70 border border-white/10 rounded-xl px-3 py-2">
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
              Zapis {currentIndex + 1} / {totalCardsCount}
            </span>
          </div>

          {isCreateNewCard ? (
            <div className="relative rounded-3xl bg-gradient-to-b from-[#162032] to-[#101722] border-2 border-dashed border-[#A3E635]/50 p-6 sm:p-8 space-y-5 shadow-2xl text-center">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#A3E635]/15 border border-[#A3E635]/50 grid place-items-center text-[#A3E635]">
                <Plus size={32} />
              </div>
              <div className="space-y-1">
                <div className="font-display text-2xl sm:text-3xl text-[#f4f7f5]">
                  Nowy Slot Kariery
                </div>
                <p className="text-xs text-[#9ca8ba] max-w-sm mx-auto">
                  Rozpocznij całkowicie nową przygodę menedżerską w dowolnym klubie lub reprezentacji bez nadpisywania obecnych zapisów.
                </p>
              </div>
              <button
                type="button"
                onClick={onNewGame}
                className="w-full h-12 rounded-2xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-display text-xl tracking-wide shadow-lg transition-transform active:scale-[0.98]"
              >
                Utwórz nową karierę
              </button>
            </div>
          ) : currentSlot ? (
            <div className="relative rounded-3xl bg-[#131822] border-2 border-white/15 p-5 sm:p-6 space-y-4 shadow-2xl overflow-hidden">
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-white/8 text-[11px] font-semibold text-[#cbd5e1] tabular-nums">
                  {currentSlot.label}
                </span>
                <button
                  type="button"
                  onClick={() => onDuplicateSave(currentSlot.id)}
                  title="Duplikuj zapis (kopia zapasowa)"
                  aria-label="Duplikuj zapis"
                  className="w-7 h-7 rounded-xl bg-white/8 hover:bg-white/16 border border-white/10 grid place-items-center text-[#cbd5e1] transition-colors"
                >
                  <Copy size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => onExportSave(currentSlot.id)}
                  title="Eksportuj zapis do JSON"
                  aria-label="Eksportuj zapis do JSON"
                  className="w-7 h-7 rounded-xl bg-white/8 hover:bg-white/16 border border-white/10 grid place-items-center text-[#cbd5e1] transition-colors"
                >
                  <Download size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSave(currentSlot.id)}
                  title="Usuń zapis"
                  aria-label="Usuń zapis"
                  className="w-7 h-7 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 grid place-items-center text-red-300 transition-colors"
                >
                  <Trash2 size={13} />
                </button>
              </div>

              {/* Club Crest & Editable Save Name */}
              <div className="flex flex-col items-center text-center space-y-2 pt-1">
                <ClubBadge
                  id={currentSlot.club}
                  custom={currentSlot.crest}
                  size={76}
                  className="drop-shadow-lg"
                />
                <div className="space-y-1 w-full max-w-xs">
                  {editingSaveName ? (
                    <div className="flex items-center justify-center gap-1.5">
                      <input
                        type="text"
                        value={saveNameInput}
                        onChange={(e) => setSaveNameInput(e.target.value)}
                        maxLength={28}
                        className="h-8 px-2.5 rounded-lg bg-[#0A0D12] border border-[#A3E635] text-sm font-bold text-white focus:outline-none text-center"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (saveNameInput.trim()) {
                            onUpdateSaveName(currentSlot.id, saveNameInput.trim());
                          }
                          setEditingSaveName(false);
                        }}
                        className="h-8 px-3 rounded-lg bg-[#A3E635] text-[#0A0D12] text-xs font-bold"
                      >
                        OK
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSaveNameInput(currentSlot.saveName);
                        setEditingSaveName(true);
                      }}
                      className="font-display text-2xl sm:text-3xl text-[#f4f7f5] leading-tight hover:text-[#A3E635] transition-colors truncate block mx-auto"
                      title="Kliknij, aby zmienić nazwę zapisu"
                    >
                      {currentSlot.saveName} ✏️
                    </button>
                  )}
                  <div className="text-[11px] text-[#8f9db2] tabular-nums">
                    {CLUBS[currentSlot.club]?.name || currentSlot.club} · Sezon {formatSeason(currentSlot.season)} · Kolejka {currentSlot.round} · {currentSlot.updatedAt}
                  </div>
                </div>
              </div>

              {/* Load Button */}
              <button
                type="button"
                onClick={() => onLoadSave(currentSlot.id)}
                className="w-full h-11 sm:h-12 rounded-2xl bg-gradient-to-r from-[#A3E635] to-[#10B981] hover:brightness-105 text-[#0A0D12] font-display text-xl tracking-wide flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-[0.98]"
              >
                Wczytaj karierę
              </button>
            </div>
          ) : null}

          {/* Carousel Pagination Arrows */}
          {totalCardsCount > 1 && (
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => (prev - 1 + totalCardsCount) % totalCardsCount)}
                aria-label="Poprzedni zapis"
                className="w-9 h-9 rounded-xl bg-[#131822] hover:bg-[#1a2232] border border-white/12 grid place-items-center text-[#f4f7f5] shadow-md transition-colors"
              >
                <ChevronLeft size={18} />
              </button>
              <div className="flex items-center gap-1.5 overflow-x-auto max-w-[240px] no-scrollbar">
                {Array.from({ length: totalCardsCount }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setCurrentIndex(i)}
                    aria-label={`Przejdź do karty ${i + 1}`}
                    className={`h-2 rounded-full transition-all shrink-0 ${
                      currentIndex === i ? 'w-6 bg-[#A3E635]' : 'w-2 bg-white/20'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => (prev + 1) % totalCardsCount)}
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
                className={packProgress?.active ? 'text-[#A3E635] animate-pulse shrink-0' : 'text-[#A3E635] shrink-0'}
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

      {/* Trophies Cabinet Modal */}
      {showTrophies && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md grid place-items-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Gablota trofeów"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#131822] border border-white/20 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-400">
                <Trophy size={22} />
                <h3 className="font-display text-2xl text-[#f4f7f5]">Gablota trofeów</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTrophies(false)}
                className="h-9 px-3 rounded-xl bg-white/10 text-xs font-semibold text-white"
              >
                Zamknij
              </button>
            </div>
            <p className="text-xs text-[#9ca8ba]">
              Historia wszystkich wygranych mistrzostw, pucharów krajowych i międzynarodowych w Twojej karierze menedżerskiej.
            </p>
            <div className="space-y-2 max-h-[55vh] overflow-y-auto">
              {careerStats.trophiesCount === 0 ? (
                <div className="py-12 text-center text-sm text-[#9ca8ba]">
                  Brak zdobytych pucharów w gablocie. Rozpocznij nową karierę i poprowadź klub na szczyt!
                </div>
              ) : (
                <div className="rounded-xl bg-[#0A0D12]/80 border border-amber-400/30 p-4 text-center space-y-1">
                  <Award size={28} className="mx-auto text-amber-400" />
                  <div className="font-display text-lg text-[#f4f7f5]">Zdobyto {careerStats.trophiesCount} trofeów</div>
                  <div className="text-xs text-[#9ca8ba]">Gratulacje, legendarny menedżer!</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md grid place-items-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Ustawienia gry"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#131822] border border-white/20 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl text-[#f4f7f5]">Ustawienia gry</h3>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="h-9 px-3 rounded-xl bg-white/10 text-xs font-semibold text-white"
              >
                Zamknij
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-white/10">
                <span className="text-[#9ca8ba]">Tryb interfejsu</span>
                <span className="font-semibold text-[#A3E635]">{darkMode ? 'Ciemny (Superkickoff)' : 'Jasny'}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/10">
                <span className="text-[#9ca8ba]">Język</span>
                <span className="font-semibold text-[#f4f7f5]">{lang === 'PL' ? 'Polski' : 'English'}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#9ca8ba]">Wersja silnika</span>
                <span className="font-semibold text-[#39ff88]">FC 27 Pro Engine</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
