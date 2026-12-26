import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  Download,
  FolderOpen,
  GitBranch,
  GitFork,
  Heart,
  Loader2,
  Map as MapIcon,
  Moon,
  Palette,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trees,
  X,
} from 'lucide-react';
import familyTreeLogo from '../assets/familytree-logo.png';
import type {
  BackgroundTemplate,
  CardShape,
  Person,
  Relationship,
  TreeSettings,
} from '../types/family';
import { formatLifespan, getInitials } from '../utils/dates';
import { buildBranchOptions } from '../utils/subtreeFilter';
import {
  BACKGROUND_TEMPLATES,
  COLOR_TAGS,
  EDGE_COLOR_PRESETS,
  getBackgroundTemplateMeta,
  isPosterTemplate,
} from '../utils/styles';

interface ToolbarProps {
  activeTreeName: string;
  savedTreesCount: number;
  people: Person[];
  visiblePeople: Person[];
  relationships: Relationship[];
  subtreeRootIds: string[] | null;
  settings: TreeSettings;
  isExportingPng: boolean;
  onAddPerson: () => void;
  onSelectSearchResult: (personId: string) => void;
  onSelectSubtreeRoot: (rootPersonIds: string[] | null) => void;
  onOpenCalendar: () => void;
  onOpenPrintModal: () => void;
  onOpenTreeManager: () => void;
  onAutoLayout: () => void;
  onUpdateSettings: (partial: Partial<TreeSettings>) => void;
}

export function Toolbar({
  activeTreeName,
  savedTreesCount,
  people,
  visiblePeople,
  relationships,
  subtreeRootIds,
  settings,
  isExportingPng,
  onAddPerson,
  onSelectSearchResult,
  onSelectSubtreeRoot,
  onOpenCalendar,
  onOpenPrintModal,
  onOpenTreeManager,
  onAutoLayout,
  onUpdateSettings,
}: ToolbarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLayoutOpen, setIsLayoutOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement | null>(null);
  const layoutRef = useRef<HTMLDivElement | null>(null);
  const filterRef = useRef<HTMLDivElement | null>(null);
  const appearanceRef = useRef<HTMLDivElement | null>(null);

  const activeThemeMeta = getBackgroundTemplateMeta(settings.backgroundTemplate);
  const branchOptions = useMemo(
    () => buildBranchOptions(people, relationships),
    [people, relationships]
  );

  const activeRootKey = subtreeRootIds ? [...subtreeRootIds].sort().join('::') : null;

  const closeAllPopovers = () => {
    setIsLayoutOpen(false);
    setIsFilterOpen(false);
    setIsAppearanceOpen(false);
  };

  // Close popovers on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setIsSearchOpen(false);
      }
      if (layoutRef.current && !layoutRef.current.contains(target)) {
        setIsLayoutOpen(false);
      }
      if (filterRef.current && !filterRef.current.contains(target)) {
        setIsFilterOpen(false);
      }
      if (appearanceRef.current && !appearanceRef.current.contains(target)) {
        setIsAppearanceOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSearchOpen(false);
        setIsLayoutOpen(false);
        setIsFilterOpen(false);
        setIsAppearanceOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return visiblePeople.slice(0, 6);
    return visiblePeople.filter((p) => {
      return (
        p.fullName.toLowerCase().includes(q) ||
        (p.maidenName && p.maidenName.toLowerCase().includes(q)) ||
        (p.birthDate && p.birthDate.toLowerCase().includes(q)) ||
        (p.deathDate && p.deathDate.toLowerCase().includes(q)) ||
        (p.bio && p.bio.toLowerCase().includes(q))
      );
    });
  }, [visiblePeople, searchQuery]);

  const peopleCountLabel =
    people.length === 1
      ? 'osoba'
      : people.length % 10 >= 2 &&
          people.length % 10 <= 4 &&
          (people.length % 100 < 10 || people.length % 100 >= 20)
        ? 'osoby'
        : 'osób';

  const secondaryBtnBase =
    'border-[#DDD3C2] bg-[#FCFBF8] text-[#4A311E] hover:border-[#C9BCAA] hover:bg-[#EFE8DB] dark:border-[#2F3C32] dark:bg-[#212A23] dark:text-[#EAE3D5] dark:hover:border-[#3E4F41] dark:hover:bg-[#28342B]';
  const secondaryBtnActive =
    'border-[#3A753B]/55 bg-[#E9F1E8] text-[#264E27] dark:border-[#5D9B5E]/60 dark:bg-[#223525] dark:text-[#B4D8B5]';

  return (
    <header className="relative z-30 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[#DFD5C5] bg-[#F6F2EA]/95 px-3.5 py-2 backdrop-blur-md sm:px-5 dark:border-[#2A352C] dark:bg-[#171D18]/95">
      {/* Brand: Original FamilyTree Logo + subtle active project context */}
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex shrink-0 items-center dark:rounded-xl dark:bg-[#F5F0E6] dark:px-2.5 dark:py-1">
          <img
            src={familyTreeLogo}
            alt="FamilyTree"
            className="h-8 w-auto select-none object-contain sm:h-9"
          />
        </div>

        <span
          aria-hidden="true"
          className="hidden h-5 w-px shrink-0 bg-[#DDD2C0] sm:block dark:bg-[#2E3A30]"
        />

        <div className="hidden min-w-0 items-center gap-1.5 text-[11px] font-medium text-[#7A6A58] sm:flex dark:text-[#98A699]">
          <span
            title={activeTreeName}
            className="max-w-[130px] truncate font-semibold text-[#4E331F] md:max-w-[165px] dark:text-[#E2D9C8]"
          >
            {activeTreeName}
          </span>
          <span aria-hidden="true" className="text-[#B7A995] dark:text-[#556458]">
            •
          </span>
          <span className="shrink-0">
            {people.length} {peopleCountLabel}
          </span>
        </div>
      </div>

      {/* Search Bar */}
      <div ref={searchRef} className="relative order-3 w-full sm:order-2 sm:w-52 md:w-60 xl:w-68">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#8B7660] dark:text-[#849687]" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setIsSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSearchOpen(true);
            }}
            placeholder="Szukaj osoby, roku lub notatki..."
            className="w-full rounded-xl border border-[#DDD3C2] bg-[#EFE9DD]/75 py-2 pr-8 pl-9 text-xs text-[#3C2616] outline-none transition placeholder:text-[#8E7D6A] focus:border-[#3A753B] focus:bg-[#FCFBF8] focus:ring-2 focus:ring-[#3A753B]/15 dark:border-[#2F3C32] dark:bg-[#1E2620] dark:text-[#EFEAE0] dark:placeholder:text-[#7F9082] dark:focus:border-[#5D9B5E] dark:focus:bg-[#232D25]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Wyczyść wyszukiwanie"
              className="absolute right-2.5 text-[#8B7660] hover:text-[#4A311E] dark:text-[#849687] dark:hover:text-[#EAE3D5]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {isSearchOpen && people.length > 0 && (
          <div className="absolute top-full left-0 right-0 z-50 mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-[#DFD5C5] bg-[#FCFBF8] p-1.5 shadow-lg dark:border-[#2F3C32] dark:bg-[#1B221D]">
            {searchResults.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-[#8E7D6A] dark:text-[#849687]">
                Nie znaleziono pasujących osób
              </p>
            ) : (
              searchResults.map((person) => {
                const lifespan = formatLifespan(person.birthDate, person.deathDate);
                const tag = COLOR_TAGS[person.colorTag] ?? COLOR_TAGS.default;
                return (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => {
                      onSelectSearchResult(person.id);
                      setIsSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-[#F1EAE0] dark:hover:bg-[#253027]"
                  >
                    {person.photoDataUrl ? (
                      <img
                        src={person.photoDataUrl}
                        alt={person.fullName}
                        className="h-7 w-7 rounded-full object-cover"
                      />
                    ) : (
                      <span
                        className={[
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                          tag.avatarBg,
                          tag.avatarText,
                        ].join(' ')}
                      >
                        {getInitials(person.fullName)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#3C2616] dark:text-[#EFEAE0]">
                        {person.fullName}
                      </p>
                      {(lifespan || person.maidenName) && (
                        <p className="truncate text-[11px] text-[#7D6B58] dark:text-[#98A699]">
                          {person.maidenName ? `z d. ${person.maidenName}` : ''}
                          {person.maidenName && lifespan ? ' • ' : ''}
                          {lifespan}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Action Buttons (exact order: + Dodaj osobę -> Układ -> Filtr widoku -> Kalendarz -> Wygląd -> Eksport -> Projekty) */}
      <div className="order-2 flex items-center gap-1.5 sm:order-3">
        {/* 1. + Dodaj osobę */}
        <button
          type="button"
          onClick={() => {
            closeAllPopovers();
            onAddPerson();
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#356F36] px-3 py-2 text-xs font-semibold text-[#FAF8F4] shadow-2xs transition hover:bg-[#2A5A2B] dark:bg-[#3F7E40] dark:hover:bg-[#4A8F4B]"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden md:inline">Dodaj osobę</span>
        </button>

        {/* 2. Układ (dropdown: Wyrównaj automatycznie + Ten sam kolor = ta sama linia) */}
        <div ref={layoutRef} className="relative">
          <button
            type="button"
            disabled={people.length === 0}
            onClick={() => {
              setIsLayoutOpen((v) => !v);
              setIsFilterOpen(false);
              setIsAppearanceOpen(false);
            }}
            title="Układ drzewa i reguły automatycznego rozmieszczania"
            aria-label="Układ"
            aria-expanded={isLayoutOpen}
            className={[
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40',
              isLayoutOpen ? secondaryBtnActive : secondaryBtnBase,
            ].join(' ')}
          >
            <GitFork className="h-4 w-4 text-[#387439] dark:text-[#7BB57C]" />
            <span className="hidden lg:inline">Układ</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </button>

          {isLayoutOpen && (
            <div className="absolute top-full left-0 z-50 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-[#DFD5C5] bg-[#FCFBF8] p-3.5 shadow-lg dark:border-[#2F3C32] dark:bg-[#1B221D]">
              <div className="mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7A6754] dark:text-[#98A699]">
                  Układ drzewa
                </h3>
                <p className="mt-0.5 text-[11px] text-[#907D69] dark:text-[#7F9082]">
                  Automatyczne rozmieszczanie pokoleń od najstarszych na dole
                </p>
              </div>

              <button
                type="button"
                disabled={people.length === 0}
                onClick={() => {
                  onAutoLayout();
                  setIsLayoutOpen(false);
                }}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#356F36] px-3.5 py-2.5 text-xs font-semibold text-[#FAF8F4] shadow-2xs transition hover:bg-[#2A5A2B] disabled:opacity-40 dark:bg-[#3F7E40] dark:hover:bg-[#4A8F4B]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Wyrównaj automatycznie
              </button>

              <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-[#EAE1D3] pt-3 dark:border-[#2A352C]">
                <div className="min-w-0">
                  <span className="block text-xs font-medium text-[#4A311E] dark:text-[#EAE3D5]">
                    Ten sam kolor = ta sama linia
                  </span>
                  <span className="block text-[11px] text-[#8B7865] dark:text-[#849687]">
                    Auto-układ wyrównuje karty wg koloru
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Ten sam kolor = ta sama linia"
                  aria-checked={settings.groupByColor}
                  onClick={() => onUpdateSettings({ groupByColor: !settings.groupByColor })}
                  className={[
                    'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors',
                    settings.groupByColor
                      ? 'bg-[#356F36] dark:bg-[#4B8F4C]'
                      : 'bg-[#D6CBB9] dark:bg-[#344137]',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform',
                      settings.groupByColor ? 'translate-x-4.5' : 'translate-x-1',
                    ].join(' ')}
                  />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 3. Filtr widoku */}
        <div ref={filterRef} className="relative">
          <button
            type="button"
            disabled={people.length === 0}
            onClick={() => {
              setIsFilterOpen((v) => !v);
              setIsLayoutOpen(false);
              setIsAppearanceOpen(false);
            }}
            title="Filtruj widok: całe drzewo lub wybrana gałąź potomków"
            aria-label="Filtr widoku"
            aria-expanded={isFilterOpen}
            className={[
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40',
              isFilterOpen || activeRootKey ? secondaryBtnActive : secondaryBtnBase,
            ].join(' ')}
          >
            <GitBranch className="h-4 w-4 text-[#477842] dark:text-[#87BA7F]" />
            <span className="hidden lg:inline">Filtr widoku</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </button>

          {isFilterOpen && (
            <div className="absolute top-full left-0 z-50 mt-2 max-h-[min(24rem,calc(100vh-5.5rem))] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-[#DFD5C5] bg-[#FCFBF8] p-2.5 shadow-lg dark:border-[#2F3C32] dark:bg-[#1B221D]">
              <div className="mb-2 px-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7A6754] dark:text-[#98A699]">
                  Filtr widoku
                </h3>
                <p className="mt-0.5 text-[11px] text-[#907D69] dark:text-[#7F9082]">
                  Całe drzewo lub wybrana gałąź potomków
                </p>
              </div>

              {/* Full tree option */}
              <button
                type="button"
                onClick={() => {
                  onSelectSubtreeRoot(null);
                  setIsFilterOpen(false);
                }}
                className={[
                  'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition',
                  !activeRootKey
                    ? 'bg-[#E9F1E8] text-[#264E27] dark:bg-[#223525] dark:text-[#B4D8B5]'
                    : 'text-[#4A311E] hover:bg-[#F1EAE0] dark:text-[#EAE3D5] dark:hover:bg-[#253027]',
                ].join(' ')}
              >
                <span className="flex items-center gap-2">
                  <Trees className="h-3.5 w-3.5 text-[#387439] dark:text-[#7BB57C]" />
                  Całe drzewo (wszystkie gałęzie)
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-[#8E7D6A] dark:text-[#849687]">
                  {people.length}
                  {!activeRootKey && (
                    <Check className="h-3.5 w-3.5 text-[#356F36] dark:text-[#7BB57C]" />
                  )}
                </span>
              </button>

              {branchOptions.pairs.length > 0 && (
                <div className="mt-2.5 border-t border-[#EAE1D3] pt-2 dark:border-[#2A352C]">
                  <p className="mb-1 px-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#907D69] dark:text-[#7F9082]">
                    Pary rodziców / Małżeństwa
                  </p>
                  <div className="space-y-1">
                    {branchOptions.pairs.map((option) => {
                      const optKey = [...option.rootPersonIds].sort().join('::');
                      const isActive = activeRootKey === optKey;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            onSelectSubtreeRoot(option.rootPersonIds);
                            setIsFilterOpen(false);
                          }}
                          className={[
                            'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition',
                            isActive
                              ? 'bg-[#E9F1E8] font-semibold text-[#264E27] dark:bg-[#223525] dark:text-[#B4D8B5]'
                              : 'text-[#4A311E] hover:bg-[#F1EAE0] dark:text-[#EAE3D5] dark:hover:bg-[#253027]',
                          ].join(' ')}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <Heart className="h-3 w-3 shrink-0 text-[#9B5B3B] dark:text-[#D19B77]" />
                            <span className="truncate">{option.label}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-[#8E7D6A] dark:text-[#849687]">
                            {option.descendantCount} os.
                            {isActive && (
                              <Check className="h-3.5 w-3.5 text-[#356F36] dark:text-[#7BB57C]" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {branchOptions.singles.length > 0 && (
                <div className="mt-2.5 border-t border-[#EAE1D3] pt-2 dark:border-[#2A352C]">
                  <p className="mb-1 px-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#907D69] dark:text-[#7F9082]">
                    Pojedyncze osoby
                  </p>
                  <div className="space-y-1">
                    {branchOptions.singles.map((option) => {
                      const optKey = [...option.rootPersonIds].sort().join('::');
                      const isActive = activeRootKey === optKey;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            onSelectSubtreeRoot(option.rootPersonIds);
                            setIsFilterOpen(false);
                          }}
                          className={[
                            'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition',
                            isActive
                              ? 'bg-[#E9F1E8] font-semibold text-[#264E27] dark:bg-[#223525] dark:text-[#B4D8B5]'
                              : 'text-[#624833] hover:bg-[#F1EAE0] dark:text-[#D5CFC2] dark:hover:bg-[#253027]',
                          ].join(' ')}
                        >
                          <span className="truncate">{option.label}</span>
                          <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-[#8E7D6A] dark:text-[#849687]">
                            {option.descendantCount} os.
                            {isActive && (
                              <Check className="h-3.5 w-3.5 text-[#356F36] dark:text-[#7BB57C]" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. Kalendarz */}
        <button
          type="button"
          onClick={() => {
            closeAllPopovers();
            onOpenCalendar();
          }}
          disabled={people.length === 0}
          title="Otwórz całoroczny kalendarz rodzinny"
          className={[
            'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40',
            secondaryBtnBase,
          ].join(' ')}
        >
          <Calendar className="h-4 w-4 text-[#764824] dark:text-[#CFA076]" />
          <span className="hidden lg:inline">Kalendarz</span>
        </button>

        {/* 5. Wygląd (unified panel: Motyw + Personalizacja + Interfejs) */}
        <div ref={appearanceRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setIsAppearanceOpen((v) => !v);
              setIsLayoutOpen(false);
              setIsFilterOpen(false);
            }}
            title={`Wygląd — aktywny motyw: ${activeThemeMeta.name}`}
            aria-label="Wygląd"
            aria-expanded={isAppearanceOpen}
            className={[
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition',
              isAppearanceOpen ? secondaryBtnActive : secondaryBtnBase,
            ].join(' ')}
          >
            <Palette className="h-4 w-4 text-[#387439] dark:text-[#7BB57C]" />
            <span className="hidden md:inline">Wygląd</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </button>

          {isAppearanceOpen && (
            <div className="absolute top-full right-0 z-50 mt-2 max-h-[calc(100vh-5.5rem)] w-[352px] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-[#DFD5C5] bg-[#FCFBF8] p-4 shadow-lg dark:border-[#2F3C32] dark:bg-[#1B221D]">
              {/* Section 1: Motyw */}
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7A6754] dark:text-[#98A699]">
                    Motyw
                  </h3>
                  <span className="text-[10px] font-medium text-[#907D69] dark:text-[#7F9082]">
                    1 roboczy • 3 prezentowe
                  </span>
                </div>

                <div className="space-y-1.5">
                  {BACKGROUND_TEMPLATES.map((tpl) => {
                    const isActive = settings.backgroundTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ backgroundTemplate: tpl.id as BackgroundTemplate })
                        }
                        className={[
                          'flex w-full cursor-pointer items-center gap-3 rounded-xl border p-2 text-left transition',
                          isActive
                            ? 'border-[#3A753B]/60 bg-[#E9F1E8]/75 dark:border-[#5D9B5E]/70 dark:bg-[#223525]/80'
                            : 'border-[#E6DDD0] bg-white/75 hover:bg-[#F3EDE2] dark:border-[#2B372D] dark:bg-[#212A23] dark:hover:bg-[#27332A]',
                        ].join(' ')}
                      >
                        <div
                          className="relative flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#DDD3C2] dark:border-[#344237]"
                          style={{ backgroundColor: tpl.lightBg }}
                        >
                          <ThemeMiniPreview template={tpl.id} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-xs font-semibold text-[#3C2616] dark:text-[#EFEAE0]">
                              {tpl.name}
                            </span>
                            <div className="flex shrink-0 items-center gap-1">
                              <span
                                className={[
                                  'rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide',
                                  tpl.isPoster
                                    ? 'bg-[#F2E6CE] text-[#6B461F] dark:bg-[#3A3022] dark:text-[#DEC28F]'
                                    : 'bg-[#ECE6DB] text-[#6B5A49] dark:bg-[#2A352C] dark:text-[#A3B1A4]',
                                ].join(' ')}
                              >
                                {tpl.badge}
                              </span>
                              {isActive && (
                                <Check className="h-3.5 w-3.5 shrink-0 text-[#356F36] dark:text-[#7BB57C]" />
                              )}
                            </div>
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-[#7D6B58] dark:text-[#98A699]">
                            {tpl.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Personalizacja */}
              <div className="mt-4 border-t border-[#EAE1D3] pt-3.5 dark:border-[#2A352C]">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7A6754] dark:text-[#98A699]">
                  Personalizacja
                </h3>

                {isPosterTemplate(settings.backgroundTemplate) && (
                  <p className="mt-2 rounded-xl bg-[#F5ECDA] px-2.5 py-2 text-[11px] leading-snug text-[#664522] dark:bg-[#2E2A1F] dark:text-[#DEC79B]">
                    Aktywny jest motyw prezentowy (<strong>{activeThemeMeta.name}</strong>) z własną
                    typografią i kolorami linii. Kształt kart i kolor linii dotyczą motywu{' '}
                    <em>Technicznego</em>.
                  </p>
                )}

                {/* Card shape */}
                <div className="mt-3">
                  <span className="mb-1.5 block text-xs font-medium text-[#4A311E] dark:text-[#EAE3D5]">
                    Kształt kart
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'rounded', label: 'Zaokrąglone' },
                        { id: 'classic', label: 'Klasyczne' },
                      ] as { id: CardShape; label: string }[]
                    ).map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => onUpdateSettings({ cardShape: option.id })}
                        className={[
                          'cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition',
                          settings.cardShape === option.id
                            ? 'border-[#3A753B]/60 bg-[#E9F1E8] text-[#264E27] dark:border-[#5D9B5E]/70 dark:bg-[#223525] dark:text-[#B4D8B5]'
                            : 'border-[#DDD3C2] bg-white text-[#5B412C] hover:bg-[#F3EDE2] dark:border-[#2F3C32] dark:bg-[#212A23] dark:text-[#D5CFC2] dark:hover:bg-[#27332A]',
                        ].join(' ')}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Edge line color */}
                <div className="mt-3.5">
                  <span className="mb-2 block text-xs font-medium text-[#4A311E] dark:text-[#EAE3D5]">
                    Kolor linii łączących
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {EDGE_COLOR_PRESETS.map((preset) => {
                      const active = settings.edgeColor.toLowerCase() === preset.value.toLowerCase();
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          title={preset.label}
                          onClick={() => onUpdateSettings({ edgeColor: preset.value })}
                          className={[
                            'flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition',
                            active
                              ? 'scale-110 ring-2 ring-[#4A311E] ring-offset-2 ring-offset-[#FCFBF8] dark:ring-[#EAE3D5] dark:ring-offset-[#1B221D]'
                              : 'hover:scale-105',
                          ].join(' ')}
                          style={{ backgroundColor: preset.value }}
                        >
                          {active && <Check className="h-3.5 w-3.5 text-white" />}
                        </button>
                      );
                    })}
                    <label
                      title="Własny kolor linii"
                      className="relative flex h-7 w-7 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-[#C4B7A3] text-[10px] font-bold text-[#7A6754] hover:border-[#6B543A] dark:border-[#4A594D] dark:text-[#98A699]"
                    >
                      +
                      <input
                        type="color"
                        value={settings.edgeColor}
                        onChange={(e) => onUpdateSettings({ edgeColor: e.target.value })}
                        className="absolute inset-0 cursor-pointer opacity-0"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Section 3: Interfejs */}
              <div className="mt-4 space-y-3 border-t border-[#EAE1D3] pt-3.5 dark:border-[#2A352C]">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7A6754] dark:text-[#98A699]">
                  Interfejs
                </h3>

                {/* Light / Dark mode toggle */}
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-medium text-[#4A311E] dark:text-[#EAE3D5]">
                    {settings.theme === 'dark' ? (
                      <Moon className="h-3.5 w-3.5 text-[#D8B46E]" />
                    ) : (
                      <Sun className="h-3.5 w-3.5 text-[#9C6C34]" />
                    )}
                    Tryb ciemny
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Tryb ciemny"
                    aria-checked={settings.theme === 'dark'}
                    onClick={() =>
                      onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
                    }
                    className={[
                      'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors',
                      settings.theme === 'dark'
                        ? 'bg-[#356F36] dark:bg-[#4B8F4C]'
                        : 'bg-[#D6CBB9] dark:bg-[#344137]',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform',
                        settings.theme === 'dark' ? 'translate-x-4.5' : 'translate-x-1',
                      ].join(' ')}
                    />
                  </button>
                </div>

                {/* Minimap toggle */}
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-medium text-[#4A311E] dark:text-[#EAE3D5]">
                    <MapIcon className="h-3.5 w-3.5 text-[#8B7660] dark:text-[#849687]" />
                    Pokaż minimapę
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Pokaż minimapę"
                    aria-checked={settings.showMinimap}
                    onClick={() => onUpdateSettings({ showMinimap: !settings.showMinimap })}
                    className={[
                      'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors',
                      settings.showMinimap
                        ? 'bg-[#356F36] dark:bg-[#4B8F4C]'
                        : 'bg-[#D6CBB9] dark:bg-[#344137]',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform',
                        settings.showMinimap ? 'translate-x-4.5' : 'translate-x-1',
                      ].join(' ')}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 6. Eksport */}
        <button
          type="button"
          disabled={people.length === 0}
          onClick={() => {
            closeAllPopovers();
            onOpenPrintModal();
          }}
          title="Eksportuj plakat do druku (PDF / PNG)"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3A753B]/30 bg-[#EDF3EB] px-2.5 py-2 text-xs font-semibold text-[#2A542B] transition hover:border-[#3A753B]/45 hover:bg-[#E1ECDE] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#5D9B5E]/35 dark:bg-[#1F3122] dark:text-[#B4D8B5] dark:hover:bg-[#263C2A]"
        >
          {isExportingPng ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#356F36] dark:text-[#7BB57C]" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span className="hidden lg:inline">Eksport</span>
        </button>

        {/* 7. Projekty + saved trees counter */}
        <button
          type="button"
          onClick={() => {
            closeAllPopovers();
            onOpenTreeManager();
          }}
          title="Projekty i zapisane drzewa (JSON)"
          className={[
            'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition',
            secondaryBtnBase,
          ].join(' ')}
        >
          <FolderOpen className="h-4 w-4 text-[#6E4423] dark:text-[#CFA076]" />
          <span className="hidden sm:inline">Projekty</span>
          {savedTreesCount > 0 && (
            <span className="rounded-full bg-[#EBE3D4] px-1.5 py-0.2 text-[10px] font-bold text-[#4B311D] dark:bg-[#2E3C31] dark:text-[#C9DEC9]">
              {savedTreesCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}

function ThemeMiniPreview({ template }: { template: BackgroundTemplate }) {
  if (template === 'technical') {
    return (
      <svg viewBox="0 0 52 44" className="h-full w-full">
        <circle cx="10" cy="10" r="0.9" fill="#c7c0b3" />
        <circle cx="26" cy="10" r="0.9" fill="#c7c0b3" />
        <circle cx="42" cy="10" r="0.9" fill="#c7c0b3" />
        <circle cx="10" cy="34" r="0.9" fill="#c7c0b3" />
        <circle cx="42" cy="34" r="0.9" fill="#c7c0b3" />
        <rect x="8" y="13" width="14" height="17" rx="2.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
        <rect x="8" y="13" width="14" height="2.8" rx="1" fill="#10b981" />
        <rect x="30" y="13" width="14" height="17" rx="2.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
        <rect x="30" y="13" width="14" height="2.8" rx="1" fill="#0ea5e9" />
        <line x1="22" y1="21.5" x2="30" y2="21.5" stroke="#4a3728" strokeWidth="1.2" />
      </svg>
    );
  }
  if (template === 'vintage') {
    return (
      <svg viewBox="0 0 52 44" className="h-full w-full">
        <rect x="4" y="4" width="44" height="36" rx="1" fill="none" stroke="#6B543A" strokeWidth="1.1" />
        <rect x="7" y="7" width="38" height="30" rx="0.5" fill="none" stroke="#8C6D46" strokeWidth="0.65" opacity="0.7" />
        <line x1="17" y1="12" x2="35" y2="12" stroke="#2E2218" strokeWidth="1.2" opacity="0.75" />
        <circle cx="18" cy="25" r="4.5" fill="#EAE1D2" stroke="#8C6D46" strokeWidth="1" />
        <circle cx="34" cy="25" r="4.5" fill="#EAE1D2" stroke="#8C6D46" strokeWidth="1" />
        <line x1="22.5" y1="25" x2="29.5" y2="25" stroke="#5C4A32" strokeWidth="0.9" />
      </svg>
    );
  }
  if (template === 'botanical') {
    return (
      <svg viewBox="0 0 52 44" className="h-full w-full">
        <rect x="4" y="4" width="44" height="36" rx="1.5" fill="none" stroke="#4A6B53" strokeWidth="0.8" opacity="0.45" />
        <path d="M 4 5 C 10 6, 14 10, 17 15" fill="none" stroke="#2D4C3B" strokeWidth="1" opacity="0.65" />
        <ellipse cx="11" cy="8" rx="3.4" ry="1.6" transform="rotate(-18 11 8)" fill="#5F7A61" opacity="0.45" />
        <path d="M 48 39 C 42 38, 38 34, 35 29" fill="none" stroke="#2D4C3B" strokeWidth="1" opacity="0.65" />
        <ellipse cx="41" cy="36" rx="3.4" ry="1.6" transform="rotate(-18 41 36)" fill="#5F7A61" opacity="0.45" />
        <path d="M 14 31 L 14 23 A 4.5 4.5 0 0 1 23 23 L 23 31 Z" fill="#EEF2EC" stroke="#2D4C3B" strokeWidth="1" />
        <path d="M 29 31 L 29 23 A 4.5 4.5 0 0 1 38 23 L 38 31 Z" fill="#EEF2EC" stroke="#2D4C3B" strokeWidth="1" />
        <line x1="23" y1="26" x2="29" y2="26" stroke="#4A6B53" strokeWidth="0.9" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 52 44" className="h-full w-full">
      <rect x="4" y="4" width="44" height="36" fill="none" stroke="#D4AF37" strokeWidth="1.1" opacity="0.88" />
      <rect x="7" y="7" width="38" height="30" fill="none" stroke="#D4AF37" strokeWidth="0.6" opacity="0.5" />
      <line x1="16" y1="12" x2="36" y2="12" stroke="#F3EFE6" strokeWidth="1.2" opacity="0.85" />
      <circle cx="18" cy="25" r="4.5" fill="#18302A" stroke="#D4AF37" strokeWidth="1" />
      <circle cx="34" cy="25" r="4.5" fill="#18302A" stroke="#D4AF37" strokeWidth="1" />
      <line x1="22.5" y1="25" x2="29.5" y2="25" stroke="#D4AF37" strokeWidth="0.9" opacity="0.8" />
    </svg>
  );
}
