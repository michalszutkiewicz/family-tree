# Dokumentacja techniczna — Drzewo Genealogiczne

Kompletna dokumentacja techniczna w pełni klienckiej aplikacji webowej **Drzewo Genealogiczne**, opisująca stos technologiczny, strukturę plików, architekturę, algorytmy układania grafu, warstwę składowania danych (IndexedDB / LocalStorage) oraz wskazówki rozwojowe.

---

## 1. Przegląd projektu i stos technologiczny

### Opis działania aplikacji
**Drzewo Genealogiczne** to interaktywny edytor i wizualizator drzew genealogicznych działający **w 100% po stronie przeglądarki** (bez backendu). Dane drzew — włącznie z wykadrowanymi zdjęciami i ustawieniami szablonu — zapisywane są lokalnie w bazie **IndexedDB**.

Główne możliwości aplikacji:
- **Interaktywne płótno (pan, zoom, minimapa)** w orientacji „prawdziwego drzewa” **dół → góra (`BT`)**: najstarsze pokolenia (korzenie) na dole, młodsze pokolenia rosną ku górze.
- **Pełny CRUD członków rodziny i relacji:** imię i nazwisko, nazwisko panieńskie (tylko dla kobiet, widoczne w panelu bocznym i wyszukiwarce), płeć, tag kolorystyczny karty, daty urodzenia i śmierci (pełna data lub sam rok), notatka/biogram, relacje **Rodzic ↔ Dziecko** (biologiczne oraz adopcyjne) i **Partner / Małżonek** wraz z opcjonalną **datą ślubu** (`marriageDate`).
- **Galeria wielu zdjęć na osobę:** kadrowanie `1:1` z powiększeniem i wyborem maski, wybór zdjęcia głównego (wyświetlanego na kafelku, w wyszukiwarce i kalendarzu), podgląd powiększenia (lightbox z nawigacją `<` / `>` i podpisami) oraz automatyczna migracja starszego formatu pojedynczego zdjęcia.
- **5-etapowy, własny silnik „Auto-układ”:** analiza grafu rodzinnego, warstwowanie Sugiyama z regułą grupowania kolorów na jednej linii `Y`, wielostartowa redukcja przecięć Barycenter/Median + zamiana bloków, konturowe układanie poddrzew Buchheim/Reingold-Tilford z relaksacją PAVA, detekcja kolizji na bazie realnych wymiarów kart oraz ortogonalne trasowanie linii 90° (odwrócone „T” + kolorowanie torów `busY` + obwódki przecięć).
- **Widok od wybranej pary (filtrowanie poddrzewa):** zawężenie widoku do wybranej pary (lub osoby) i wszystkich jej potomków wraz z małżonkami bez usuwania reszty danych z bazy.
- **Całoroczny Kalendarz rodzinny (12 miesięcy):** automatyczne wyliczanie urodzin osób żyjących, rocznic ślubu i rocznic śmierci na dowolny rok, filtry kategorii, sekcja brakujących dokładnych dat oraz przejście kliknięciem bezpośrednio do osoby na drzewie.
- **4 minimalistyczne szablony tła SVG:** *Minimalistyczny*, *Botaniczny*, *Leśny / Drzewo Życia* oraz *Pergamin / Ramka* — w pełni wektorowe, reagujące na aktualny `bounding box` kart i uwzględniane w eksporcie PNG.
- **Menadżer wielu drzew („Plik”):** przechowywanie wielu projektów lokalnie w IndexedDB (`savedTrees`), automatyczny zapis (Autosave), *Zapisz jako...*, tworzenie pustego drzewa, zmiana nazwy, przełączanie z `fitView`, import pliku `.json` jako osobnego drzewa, eksport JSON i eksport obrazu PNG.

### Stos technologiczny (`package.json`)

| Technologia / Biblioteka | Rola w projekcie |
| :--- | :--- |
| **React 19 (`react`, `react-dom`)** | Warstwa interfejsu użytkownika, zarządzanie stanem lokalnym, portale DOM (`createPortal`). |
| **TypeScript (`typescript ^5.7.0`)** | Pełne statyczne typowanie modelu danych, komponentów, hooków i potoku algorytmicznego (`strict: true`). |
| **Vite (`vite`, `@vitejs/plugin-react`)** | Środowisko deweloperskie z HMR oraz szybki bundler produkcyjny (`tsc -b && vite build`). |
| **Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/vite`)** | System stylów utility-first, niestandardowy wariant ciemny `@custom-variant dark` oraz zmienne fontów (`Inter`, `Playfair Display`). |
| **`@xyflow/react` (React Flow)** | Silnik interaktywnego płótna grafu: pan/zoom, `Controls`, `MiniMap`, `Background`, customowe węzły (`PersonNode`), customowe krawędzie (`FamilyEdge`) i łączenie uchwytów (`ConnectionMode.Loose`). |
| **`idb`** | Lekki wrapper Promise dla przeglądarkowej bazy **IndexedDB** (trwały zapis wielu drzew, zdjęć Base64 i metadanych bez limitów `localStorage`). |
| **`react-easy-crop`** | Interaktywny komponent kadrowania zdjęć `1:1` z przeciąganiem, przybliżaniem (`zoom`) i maską okrągłą/kwadratową w `PhotoCropModal`. |
| **`html-to-image`** | Generowanie obrazu PNG (`toPng`) z `.react-flow__viewport` w rozdzielczości `2×` z uwzględnieniem aktywnego dynamicznego tła SVG. |
| **`lucide-react`** | Spójny zestaw wektorowych ikon interfejsu użytkownika. |
| **`@dagrejs/dagre`** *(pozostałość w `package.json`)* | Zainstalowana w początkowym szkielecie projektu; obecny 5-etapowy silnik `src/utils/autoLayout/` jest w pełni autorską implementacją w czystym TypeScript i nie wywołuje Dagre w czasie działania. |

---

## 2. Struktura plików i folderów

```text
drzewo genealogiczne/
├── index.html                           # Szablon HTML, fonty Google (Inter, Playfair Display), punkt montowania #root
├── package.json                         # Skrypty npm (dev, build, preview) i zależności
├── package-lock.json                    # Lockfile zależności npm
├── tsconfig.json                        # Główna konfiguracja TypeScript (references)
├── tsconfig.app.json                    # Konfiguracja TS dla kodu aplikacji (src/)
├── tsconfig.node.json                   # Konfiguracja TS dla vite.config.ts
├── vite.config.ts                       # Konfiguracja Vite z wtyczkami React i Tailwind CSS v4
├── DOCUMENTATION.md                     # Niniejsza dokumentacja techniczna
└── src/
    ├── main.tsx                         # Punkt wejścia React, import stylów React Flow i index.css
    ├── index.css                        # Tailwind v4, wariant dark, fonty, reguły warstw z-index wewnątrz viewportu
    ├── App.tsx                          # Główny komponent łączący store, Canvas, Toolbar, SidebarEditor i modale
    ├── types/
    │   └── family.ts                    # Wszystkie interfejsy i typy TS (Person, PersonPhoto, Relationship, SavedTreeRecord itd.)
    ├── db/
    │   └── indexedDb.ts                 # Warstwa dostępu do IndexedDB (baza v2, story: savedTrees, meta, legacy state)
    ├── hooks/
    │   └── useFamilyStore.ts            # Centralny hook stanu: CRUD osób/relacji/galerii, Autosave, menadżer wielu drzew, import/eksport
    ├── components/
    │   ├── Canvas.tsx                   # Wrapper React Flow, obsługa łączenia/usuwania krawędzi (klik + Delete), baner filtra gałęzi, eksport PNG
    │   ├── PersonNode.tsx               # Kafelek osoby: pionowy układ, duże zdjęcie główne (136×136 px) lub inicjały, imię, lata, 4 uchwyty BT
    │   ├── FamilyEdge.tsx               # Ortogonalne linie 90° (partner + rok ślubu + mini-edytor; odwrócone „T” + adopcja + halo przecięć + kropki węzłowe)
    │   ├── TreeBackgroundSvg.tsx        # Portal SVG wewnątrz .react-flow__viewport renderujący 4 dynamiczne szablony tła
    │   ├── Toolbar.tsx                  # Pasek narzędzi: nazwa aktywnego drzewa, wyszukiwarka, Dodaj osobę, Auto-układ, Kalendarz, Widok gałęzi, Szablon tła, Styl, Motyw, Plik
    │   ├── SidebarEditor.tsx            # Panel boczny edycji/dodawania osoby: galeria „Zdjęcia”, nazwisko panieńskie (kobiety), relacje, data ślubu, przycisk filtra gałęzi
    │   ├── PhotoCropModal.tsx           # Modal kadrowania zdjęcia 1:1 (react-easy-crop + suwak zoom + przełącznik maski)
    │   ├── PhotoLightboxModal.tsx       # Modal powiększenia zdjęcia z nawigacją < / >, podpisem, gwiazdką głównego i ponownym kadrowaniem
    │   ├── FamilyCalendarModal.tsx      # Pełnoekranowy całoroczny kalendarz rodzinny (12 miesięcy, filtry kategorii, lista wydarzeń, przejście do drzewa)
    │   ├── TreeManagerModal.tsx         # Panel „Plik i zapisane drzewa”: lista projektów, Zapisz jako..., Nowe puste, Import JSON, Eksport JSON/PNG, zmiana nazwy, usuwanie
    │   ├── ConfirmModal.tsx             # Uniwersalny modal potwierdzenia (czyszczenie drzewa, usuwanie osoby)
    │   └── ToastContainer.tsx           # Pływające powiadomienia zwrotne (sukces, błąd, informacja)
    └── utils/
        ├── autoLayout/
        │   ├── index.ts                 # Orkiestrator 5-etapowego potoku runAutoLayoutPipeline() i re-eksporty
        │   ├── types.ts                 # Stałe wymiarów/odstępów (NODE_WIDTH, RANK_GAP itd.) i typy struktur pośrednich
        │   ├── step1FamilyGraph.ts      # Krok 1: analiza relacji, rodzeństwa, Virtual Pair Units i węzłów dummy
        │   ├── step2LayerAssignment.ts  # Krok 2: Sugiyama Layer Assignment (BT) + twarda reguła grupowania kolorów
        │   ├── step3CrossingReduction.ts# Krok 3: wielostartowa redukcja przecięć Barycenter/Median + zamiana bloków + orientacja małżonków
        │   ├── step4BuchheimLayout.ts   # Krok 4: konturowe układanie poddrzew Buchheim/Reingold-Tilford + 10-iteracyjna relaksacja PAVA
        │   └── step5CollisionAndRouting.ts # Krok 5: detekcja kolizji z realnymi wymiarami + ortogonalne trasowanie 90° i kolorowanie torów busY
        ├── layout.ts                    # Fasada re-eksportująca runAutoLayoutPipeline jako computeGenealogyLayout
        ├── orthogonalEdges.ts           # Fasada re-eksportująca buildOrthogonalFamilyEdges z autoLayout/
        ├── subtreeFilter.ts             # Filtrowanie BFS poddrzewa potomków („Widok od wybranej pary”) i lista opcji gałęzi
        ├── calendar.ts                  # Logika generowania wydarzeń kalendarza rodzinnego i sekcji brakujących dokładnych dat
        ├── dates.ts                     # Parsowanie pełnych dat (ISO i DD.MM.RRRR), wyciąganie roku, formatowanie lat życia i inicjałów
        ├── image.ts                     # Normalizacja źródła obrazu (max 1000 px) i wycinanie kadru na HTML5 Canvas (360×360 px WebP/JPEG)
        ├── photos.ts                    # Migracja starszego pola photo/photoDataUrl do photos[], synchronizacja primaryPhotoId, slugify nazw plików
        ├── sampleData.ts                # Domyślne ustawienia (DEFAULT_SETTINGS) i startowa 3-pokoleniowa rodzina (7 osób, daty ślubu, kolory pokoleń)
        ├── styles.ts                    # Palety tagów kolorystycznych, etykiety płci, presety kolorów linii i metadane 4 szablonów tła
        └── validation.ts                # Walidacja relacji (blokada samopołączeń, duplikatów, konfliktów partner/dziecko oraz cykli pokoleń)
```

---

## 3. Architektura i przepływ danych — „co jak zostało zrobione”

Centralnym źródłem prawdy dla danych jest hook **`useFamilyStore`** (`src/hooks/useFamilyStore.ts`), podłączony w `App.tsx`. `App.tsx` zarządza dodatkowo stanem czysto widokowym (wybrana osoba, otwarty panel boczny, aktywny filtr poddrzewa `subtreeRootIds`, widoczność modali kalendarza i menadżera plików) oraz wywołuje imperatywne akcje płótna (`CanvasHandle`: `focusPerson`, `fitAll`, `exportPng`, `getMeasuredDimensions`).

### 3.1. Model danych (`src/types/family.ts`)

#### Osoba (`Person`) i zdjęcie (`PersonPhoto`)
```ts
export interface PersonPhoto {
  id: string;
  dataUrl: string;        // Wykadrowana miniatura/portret 360×360 px (WebP/JPEG Base64)
  sourceDataUrl?: string; // Opcjonalny obraz źródłowy (max 1000 px) do ponownego kadrowania
  caption?: string;       // Opcjonalny podpis widoczny w lightboxie
  createdAt: number;
}

export interface Person {
  id: string;
  fullName: string;
  maidenName?: string;    // Nazwisko panieńskie (tylko dla gender === 'female'; panel boczny + wyszukiwarka)
  gender: 'female' | 'male' | 'other' | 'unspecified';
  colorTag: 'default' | 'emerald' | 'sky' | 'rose' | 'amber' | 'violet' | 'teal' | 'slate';
  birthDate?: string;     // RRRR-MM-DD, DD.MM.RRRR lub sam rok RRRR
  deathDate?: string;     // Brak wartości oznacza osobę żyjącą
  bio?: string;           // Biogram / notatka (wyłącznie w panelu bocznym)
  photos?: PersonPhoto[]; // Galeria wielu zdjęć
  primaryPhotoId?: string;// ID zdjęcia głównego wyświetlanego na kafelku i w kalendarzu
  photoDataUrl?: string;  // Zsynchronizowany DataURL zdjęcia głównego (wsteczna kompatybilność)
  photoSourceDataUrl?: string;
  position: { x: number; y: number };
  createdAt: number;
  updatedAt: number;
}
```

#### Relacja (`Relationship`) i krawędź grafu (`FamilyFlowEdge`)
```ts
export interface Relationship {
  id: string;
  type: 'parent-child' | 'partner';
  subtype?: 'biological' | 'adoptive'; // Tylko dla 'parent-child'
  marriageDate?: string;               // Tylko dla 'partner' (RRRR-MM-DD, DD.MM.RRRR lub RRRR)
  sourceId: string;                    // Dla 'parent-child': ID rodzica; dla 'partner': partner A
  targetId: string;                    // Dla 'parent-child': ID dziecka; dla 'partner': partner B
}
```
Na warstwie React Flow relacje przekształcane są dynamicznie przez `buildOrthogonalFamilyEdges` w krawędzie `FamilyFlowEdge` dwóch typów (`data.kind`):
- **`'partner'`** — pozioma linia małżeńska z opcjonalnym rokiem ślubu i mini-edytorem na kliknięcie,
- **`'family-drop'`** — ortogonalna gałąź od pary rodziców (lub samotnego rodzica) do konkretnego dziecka; zawiera `relationshipIds: string[]`, dzięki czemu usunięcie jednej gałęzi wspólnego dziecka pary usuwa jednocześnie oba powiązania `parent-child`.

#### Zapisane drzewo (`SavedTreeRecord`) i ustawienia (`TreeSettings`)
```ts
export interface TreeSettings {
  theme: 'light' | 'dark';
  cardShape: 'rounded' | 'classic';
  edgeColor: string;                   // Domyślnie '#4a3728' (ciemny brąz)
  showMinimap: boolean;
  backgroundTemplate: 'minimal' | 'botanical' | 'forest' | 'parchment';
  groupByColor: boolean;               // Domyślnie true („Ten sam kolor = ta sama linia”)
}

export interface SavedTreeRecord {
  id: string;
  name: string;
  updatedAt: number;
  data: {
    people: Person[];
    relationships: Relationship[];
    settings: TreeSettings;
  };
}
```

---

### 3.2. Silnik „Auto-układ” (`src/utils/autoLayout/`)

Kliknięcie przycisku **Auto-układ** pobiera z płótna realne zmierzone wymiary kafelków (`canvasRef.current.getMeasuredDimensions()`), uruchamia 5-etapowy potok **`runAutoLayoutPipeline()`**, zapisuje obliczone współrzędne w stanie oraz IndexedDB i wywołuje płynne dopasowanie kamery (`fitAll()`).

Stałe geometryczne (`src/utils/autoLayout/types.ts`):
`NODE_WIDTH = 206`, `NODE_HEIGHT = 232`, `PARTNER_GAP = 76`, `NODE_GAP = 84`, `FAMILY_GAP = 176`, `RANK_GAP = 192`, `CANVAS_MARGIN = 48`.

1. **Krok 1 — Analiza grafu rodzinnego (`step1FamilyGraph.ts`):**
   - `analyzeGenealogyGraph` buduje mapy partnerów, rodziców, dzieci (biologicznych i adoptowanych) oraz rodzeństwa.
   - `buildLayeredFamilyUnits` łączy partnerów z tej samej warstwy w nierozerwalne bloki poziome (**Virtual Pair Units** — żadna trzecia osoba nie może wejść między małżonków) oraz wstawia wirtualne węzły pośrednie (`dummy`) na krawędziach przeskakujących więcej niż jedno pokolenie.
2. **Krok 2 — Podział na pokolenia Sugiyama (`step2LayerAssignment.ts`):**
   - `assignSugiyamaLayers` wyznacza całkowite warstwy `rank` w orientacji **Bottom-to-Top (`BT`)**: `rank = 0` to najstarsze pokolenie (na dole), wyższe wartości rosną w górę.
   - **Twarda reguła kolorystyczna (`groupByColor = true`):** każda osoba z niestandardowym tagiem (`colorTag !== 'default'`) trafia do klasy równoważności `color:<tag>`, co gwarantuje identyczną wysokość `Y` wszystkich kart o tym samym kolorze. Osoby z kolorem `default` dziedziczą warstwę kolorowego partnera lub układają się wg relacji.
   - Kolejność pionowa grup wyznaczana jest przez acykliczny graf ważonych głosów `rodzic → dziecko` (najdłuższa ścieżka + podciąganie korzeni teściów + wyrównanie partnerów), a przy braku relacji — przez średni rok urodzenia w grupie kolorystycznej.
3. **Krok 3 — Redukcja przecięć Barycenter / Median (`step3CrossingReduction.ts`):**
   - `reduceCrossings` uruchamia **wielokrotny start (multi-start)** z 3 strategii początkowych (komponent + rok urodzenia, DFS dół→góra, DFS góra→dół) i wykonuje po **8 dwukierunkowych przebiegów** (`barycenter * 0.72 + median * 0.28`).
   - Stosuje lokalną optymalizację zamian sąsiednich węzłów (transpose) oraz **zamianę całych ciągłych bloków rodzeństwa** (`sibling-block swap`), minimalizując najpierw dokładną liczbę przecięć, a przy remisie — znormalizowaną rozpiętość poziomą krawędzi.
   - `orientSpousesInUnits` obraca partnerów w parach: małżeństwa łączące dwie rodziny zwracają każdego małżonka ku własnym rodzicom, a zięciowie/synowe umieszczani są zawsze po **zewnętrznej stronie** bloku rodzeństwa.
4. **Krok 4 — Konturowe układanie poddrzew Buchheim / Reingold-Tilford + relaksacja PAVA (`step4BuchheimLayout.ts`):**
   - `runBuchheimSubtreeLayout` buduje drzewo rozpinające jednostek rodzinnych, wylicza wielowarstwowe lewe/prawe kontury poddrzew (`SubtreeContours`), dosuwa poddrzewa z poszanowaniem `NODE_GAP` / `FAMILY_GAP` i centruje rodziców pod środkiem ich dzieci.
   - Następnie wykonuje **10 dwukierunkowych iteracji relaksacji PAVA** (Pool-Adjacent-Violators, dokładna regresja izotoniczna 1D), która eliminuje puste luki poziome i sprawia, że bezdzietni krewni (np. wujkowie/ciotki) płynnie przesuwają się razem ze swoją rodziną zamiast blokować rodziców.
5. **Krok 5 — Detekcja kolizji + Ortogonalne trasowanie krawędzi 90° (`step5CollisionAndRouting.ts`, `FamilyEdge.tsx`):**
   - `resolveCollisionsAndFinalizePositions` weryfikuje każdą warstwę z użyciem realnych zmierzonych szerokości i wysokości kart, wymusza brak nakładania (`NODE_GAP` / `FAMILY_GAP`), centruje rodziców w bezpiecznych przedziałach i przypisuje **identyczną współrzędną `Y`** dla każdej karty w warstwie (z odstępem `maxCardH + RANK_GAP`).
   - `buildOrthogonalFamilyEdges` rysuje wyłącznie odcinki pod kątem **90°** (odwrócone „T”): poziomą linię małżeńską, pojedynczy pion w górę ze środka linii małżeńskiej do poziomej belki zbiorczej (`busY`) i piony w górę do dolnych krawędzi dzieci (dla adopcji przerywany `6 4` z jedną etykietą `adopcja` pod kartą).
   - **Kolorowanie torów `busY` (VLSI channel routing):** belki dwóch niezależnych rodzin w tym samym pasie otrzymują osobne poziomy `busY` (z odstępem `22–36 px`) wtedy, gdy ich przedziały `X` się pokrywają (krótsze belki lokalne bliżej dzieci, dłuższe niżej).
   - W `FamilyEdge.tsx` pionowe odcinki mają subtelną obwódkę w kolorze tła (`haloColor`, `6 px`, skróconą o `4 px` od własnych połączeń), co tworzy wizualny „mostek” na przecięciach z obcymi belkami, a prawdziwe połączenia oznaczają wyraźne punkty węzłowe (`<circle>`).

---

### 3.3. Widok od wybranej pary (filtrowanie poddrzewa)

Logika znajduje się w `src/utils/subtreeFilter.ts` (`filterSubtreeFromRoot`, `buildBranchOptions`, `formatRootLabel`) i jest spięta w `App.tsx`:
- Użytkownik wybiera parę (lub pojedynczą osobę) przez przycisk **„Pokaż drzewo od tej pary”** w `SidebarEditor` lub selektor **„Widok gałęzi”** w `Toolbar`.
- Algorytm **BFS** startuje od `rootPersonIds`, przechodzi wyłącznie w górę pokoleń po krawędziach `parent-child` (`sourceId → targetId`), zbierając wszystkie dzieci (biologiczne i adoptowane), wnuki, prawnuki itd., a dla każdego napotkanego potomka dołącza również jego **partnerów / małżonków** (bez pobierania rodziców tych małżonków).
- Filtr działa **wyłącznie na warstwie widoku** (`visiblePeople`, `visibleRelationships`) — pełna baza w IndexedDB pozostaje nienaruszona.
- Poddrzewo jest automatycznie przeliczane 5-etapowym `computeGenealogyLayout` z dopasowaniem kamery (`fitAll()`), a na górze płótna pojawia się pasek *„Widok od: ...”* z przyciskiem **„Pokaż całe drzewo”**.

---

### 3.4. Zarządzanie zdjęciami i galerią

1. **Upload i normalizacja (`src/utils/image.ts`):** `prepareCropSourceImage(file, 1000)` wczytuje plik obrazu i skaluje dłuższy bok do max `1000 px` (WebP/JPEG), zachowując źródło do przyszłego ponownego kadrowania.
2. **Kadrowanie `1:1` (`PhotoCropModal.tsx`):** komponent `Cropper` z `react-easy-crop` pozwala przesuwać kadr, regulować powiększenie (`100%–300%`) oraz przełączać podgląd maski (*Okrągła* / *Kwadratowa*). Po zatwierdzeniu `cropImageToDataUrl` wycina wybrany obszar na `<canvas>` do `360×360 px` (WebP `0.86`, fallback JPEG `0.86`).
3. **Galeria, zdjęcie główne i Lightbox (`SidebarEditor.tsx`, `PhotoLightboxModal.tsx`, `src/utils/photos.ts`):**
   - Nowe zdjęcie trafia do `person.photos`; pierwsze zdjęcie automatycznie ustawia `primaryPhotoId`.
   - Zmiana zdjęcia głównego (gwiazdka), zapis podpisu, ponowne kadrowanie czy usunięcie natychmiast wywołuje `updatePersonPhotos`, synchronizując `photoDataUrl` i aktualizując w czasie rzeczywistym kafelek na drzewie, wyszukiwarkę i kalendarz. Usunięcie zdjęcia głównego automatycznie promuje kolejne zdjęcie z tablicy.
   - `normalizePersonPhotos` automatycznie migruje starsze rekordy z pojedynczym polem `photo` lub `photoDataUrl` do tablicy `photos`.

---

### 3.5. Kalendarz rodzinny (`src/utils/calendar.ts`, `FamilyCalendarModal.tsx`)

- `parseFullDate` (`src/utils/dates.ts`) rozpoznaje pełne daty w formatach `RRRR-MM-DD` oraz `DD.MM.RRRR` i waliduje rzeczywistą liczbę dni w miesiącu.
- `buildFamilyCalendarData(people, relationships, targetYear)` generuje wydarzenia dla wybranego roku:
  - **Urodziny (`birthday`):** osoby żyjące (`!deathDate`) z pełną datą urodzenia → wylicza `targetYear - birth.year` (np. *„30. urodziny”*, ikona tortu `Cake`, kolor zielony).
  - **Rocznice ślubu (`anniversary`):** pary `partner` z pełną `marriageDate` → wylicza numer rocznicy (np. *„60. rocznica ślubu”*, ikona serca `Heart`, kolor ciepły brąz/złoty).
  - **Rocznice śmierci (`death`):** osoby zmarłe z pełną `deathDate` → wylicza numer rocznicy (np. *„7. rocznica śmierci”*, ikona płomienia `Flame`, kolor grafitowy).
  - Obsługuje lata przestępne (29 lutego mapowane jest w latach nieprzestępnych na 28 lutego z zachowaniem daty źródłowej).
  - Osoby i pary posiadające wyłącznie sam rok trafiają do dolnej sekcji **„Brak dokładnej daty dziennej”**.
- `FamilyCalendarModal` renderuje siatkę **12 miesięcy** (tygodnie od poniedziałku `Pn–Nd`), przełącznik roku `< YYYY >` + `Dziś`, interaktywne filtry kategorii z licznikami oraz boczny panel szczegółów. Ponieważ dane liczone są na żywo przez `useMemo` ze stanu `store`, każda edycja daty natychmiast odświeża kalendarz. Kliknięcie dowolnego wydarzenia zamyka modal, wyłącza ewentualny konfliktujący filtr gałęzi, centruje kamerę na wybranej osobie i otwiera jej `SidebarEditor`.

---

### 3.6. Dynamiczne szablony tła SVG (`TreeBackgroundSvg.tsx`, `src/utils/styles.ts`)

Komponent `TreeBackgroundSvg` portuje element `.family-svg-backdrop` przez `createPortal` bezpośrednio do kontenera `.react-flow__viewport` pod warstwą krawędzi i kart (`z-index: 0`, `pointer-events: none`; warstwy zdefiniowane w `src/index.css`). Dzięki temu tło płynnie przesuwa się i skaluje z kamerą React Flow.

- `computeBackgroundBounds(nodes, template)` oblicza na żywo skrajne współrzędne `minX`, `maxX`, `minY`, `maxY` wszystkich widocznych kafelków (z uwzględnieniem ich realnych wymiarów `measured`) i dodaje margines zależny od szablonu.
- Dostępne są 4 szablony w palecie butelkowej zieleni (`#1f3a2e`, `#2d4c3b`) i ciemnego brązu (`#4a3728`, `#6b4f3a`) o niskiej przezroczystości (`0.07–0.22`):
  1. `minimal` — gładkie ciepłe tło (`#faf8f5`) + delikatna siatka kropek.
  2. `botanical` — wektorowe cienkoliniowe gałązki i liście w 4 narożnikach obszaru drzewa.
  3. `forest` — dynamiczna sylwetka **Drzewa Życia** (korzenie i pień u dołu za najstarszym pokoleniem, rozłożyste konary i półprzezroczyste korony obejmujące młodsze pokolenia), automatycznie skalująca się przy dodawaniu, usuwaniu i przesuwaniu kart.
  4. `parchment` — podwójna archiwalna ramka SVG z geometryczno-botanicznymi narożnikami rozszerzająca się wokół aktualnego `bounding box`.

---

### 3.7. Eksport PNG oraz Import / Eksport JSON

- **Eksport PNG (`Canvas.tsx` → `exportPng`):** wyznacza prostokąt eksportu — dla szablonów SVG pobiera pełny `computeBackgroundBounds`, a dla `minimal` używa `getNodesBounds`. Następnie wylicza transformację `getViewportForBounds` i renderuje `.react-flow__viewport` przez `toPng` z `html-to-image` w skali `pixelRatio: 2` na dopasowanym kolorze tła (`canvasBgColor`). Dzięki portalowi SVG w `.react-flow__viewport`, aktywny szablon tła trafia bezpośrednio na wynikowy obraz PNG.
- **Eksport JSON (`useFamilyStore.ts` → `exportSavedTreeJson`):** serializuje bieżące lub dowolne inne zapisane drzewo do struktury `FamilyTreeExport` (`version: 2`, `name`, `exportedAt`, `people` wraz ze zdjęciami Base64, `relationships`, `settings`) i pobiera plik `<slug-nazwy>.json`.
- **Import JSON (`importJsonAsNewTree`):** parsuje plik, waliduje strukturę, migruje starsze pola zdjęć (`photo`/`photoDataUrl` → `photos[]`), zachowuje `maidenName` i `marriageDate`, nadaje unikalną nazwę na podstawie nazwy pliku (bez `.json`) i zapisuje jako **nowy projekt** w `savedTrees` bez nadpisywania obecnego drzewa.

---

## 4. Gdzie i jak składowane są dane (Persistence)

Aplikacja przechowuje wszystkie dane lokalnie w przeglądarce dla danego pochodzenia (*origin*, czyli protokół + host + port, np. `http://localhost:5173`).

### 4.1. IndexedDB (`src/db/indexedDb.ts`)

- **Nazwa bazy:** `drzewo-genealogiczne-db`
- **Wersja schematu:** `2`

| Object Store | Klucz (`keyPath` / klucz) | Wartość | Przeznaczenie |
| :--- | :--- | :--- | :--- |
| **`savedTrees`** | `keyPath: 'id'` (np. `tree-a1b2c3d4`) | `SavedTreeRecord` (`{ id, name, updatedAt, data: { people, relationships, settings } }`) | Główny magazyn wszystkich zapisanych drzew genealogicznych wraz z galeriami zdjęć Base64 i ustawieniami. |
| **`meta`** | Klucz stały `'activeTreeId'` | `string` (ID aktywnego drzewa z `savedTrees`) | Zapamiętuje, który projekt był ostatnio otwarty przed odświeżeniem strony. |
| **`state`** *(legacy v1)* | Klucz stały `'current-tree'` | `FamilyTreeState` | Zachowany wyłącznie w celu bezstratnej automatycznej migracji danych użytkowników ze starszej wersji bazy (v1) jako pierwszy projekt „Moja rodzina”. |

### 4.2. LocalStorage (`src/hooks/useFamilyStore.ts`)

| Klucz w `localStorage` | Wartość | Rola |
| :--- | :--- | :--- |
| **`drzewo-genealogiczne-bg-template`** | `'minimal' \| 'botanical' \| 'forest' \| 'parchment'` | Lustrzana kopia wybranego szablonu tła (fallback podczas migracji starszych zapisów bez tego pola w `settings`). |

Pozostałe ustawienia UI (`theme`, `cardShape`, `edgeColor`, `showMinimap`, `groupByColor`) oraz `activeTreeId` są przechowywane bezpośrednio w **IndexedDB** (`savedTrees` + `meta`).

### 4.3. Automatyczny zapis (Autosave) i przełączanie drzew
- Każda zmiana w `people`, `relationships` lub `settings` uruchamia w `useFamilyStore` opóźniony o `120 ms` zapis (`flushActiveTreeNow`) do rekordu aktywnego drzewa w `savedTrees` wraz z aktualizacją `updatedAt`.
- Przed każdym przełączeniem drzewa (`switchTree`), zapisaniem kopii (`saveTreeAs`), utworzeniem pustego drzewa (`createNewEmptyTree`) lub importem JSON (`importJsonAsNewTree`) wykonywany jest **natychmiastowy synchroniczny flush** bieżącego projektu, dzięki czemu żadna zmiana nie ginie przy przełączaniu.

### 4.4. Ograniczenia i bezpieczeństwo danych
- Dane w IndexedDB są przypisane do konkretnej przeglądarki i adresu (inne dane będą widoczne na `localhost:5173`, a inne na `127.0.0.1:5173`).
- Wyczyszczenie „danych witryn / pamięci przeglądarki” lub praca w trybie incognito usuwa lokalną bazę IndexedDB.
- **Zalecenie:** przy większych drzewach i dodawaniu wielu zdjęć regularnie pobieraj kopię zapasową z panelu **Plik → ikona pobierania JSON** (plik `.json` zawiera kompletne drzewo razem ze wszystkimi zdjęciami w Base64).

---

## 5. Uruchomienie i rozwój projektu

### Lokalne uruchomienie
Wymagany jest **Node.js** (np. v20+ / v24) oraz `npm`:

```bash
# 1. Przejdź do katalogu projektu
cd FamilyTree

# 2. Zainstaluj zależności
npm install

# 3. Uruchom serwer deweloperski Vite (domyślnie http://localhost:5173/)
npm run dev
```

Dodatkowe komendy:
```bash
# Sprawdzenie typów TypeScript i build produkcyjny do katalogu dist/
npm run build

# Lokalny podgląd zbudowanej wersji produkcyjnej
npm run preview
```

### Mapa rozbudowy — gdzie szukać konkretnych elementów

| Cel modyfikacji | Pliki do edycji |
| :--- | :--- |
| **Dodanie nowego pola osoby** (np. miejsce urodzenia, zawód) | 1. `src/types/family.ts` (`Person`, `PersonFormValues`)<br>2. `src/hooks/useFamilyStore.ts` (`addPerson`, `updatePerson`, `addPersonWithRelation`, `importJsonAsNewTree`)<br>3. `src/components/SidebarEditor.tsx` (`EMPTY_FORM`, formularz)<br>4. Opcjonalnie `src/components/PersonNode.tsx` lub `Toolbar.tsx` (wyszukiwarka) |
| **Zmiana odstępów lub rozmiaru kart w Auto-układzie** | `src/utils/autoLayout/types.ts` (`NODE_WIDTH`, `NODE_HEIGHT`, `PARTNER_GAP`, `NODE_GAP`, `FAMILY_GAP`, `RANK_GAP`) oraz odpowiadająca szerokość `w-[206px]` w `src/components/PersonNode.tsx` |
| **Strojenie algorytmu układania lub trasowania linii** | Poszczególne kroki w `src/utils/autoLayout/step1..step5*.ts` oraz wygląd linii SVG w `src/components/FamilyEdge.tsx` |
| **Dodanie nowego szablonu tła SVG** | 1. `src/types/family.ts` (`BackgroundTemplate`)<br>2. `src/utils/styles.ts` (`BACKGROUND_TEMPLATES`)<br>3. `src/components/TreeBackgroundSvg.tsx` (nowy komponent SVG + marginesy w `computeBackgroundBounds`)<br>4. `src/components/Toolbar.tsx` (`TemplateMiniPreview`) |
| **Dodanie nowej kategorii wydarzeń w Kalendarzu** | `src/utils/calendar.ts` (`CalendarEventType`, `buildFamilyCalendarData`) oraz `src/components/FamilyCalendarModal.tsx` (`CATEGORY_META`, `CategoryIcon`) |
| **Zmiana rozmiaru/jakości kompresji zdjęć** | `src/utils/image.ts` (`prepareCropSourceImage` — domyślnie max `1000 px`; `cropImageToDataUrl` — domyślnie `360×360 px`, jakość `0.86`) |
| **Zmiana przykładowego drzewa startowego** | `src/utils/sampleData.ts` (`createSampleFamilyData`, `DEFAULT_SETTINGS`) |
