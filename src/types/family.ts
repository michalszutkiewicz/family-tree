export type Gender = 'female' | 'male' | 'other' | 'unspecified';

export type CardColorTag =
  | 'default'
  | 'emerald'
  | 'sky'
  | 'rose'
  | 'amber'
  | 'violet'
  | 'teal'
  | 'slate';

export type CardShape = 'rounded' | 'classic';

export type ThemeMode = 'light' | 'dark';

export type BackgroundTemplate = 'technical' | 'vintage' | 'botanical' | 'luxury';

export type RelationshipType = 'parent-child' | 'partner';

export type ParentChildSubtype = 'biological' | 'adoptive';

export interface Position {
  x: number;
  y: number;
}

export interface PersonPhoto {
  id: string;
  dataUrl: string;
  /** Optional larger uncropped source retained for re-cropping */
  sourceDataUrl?: string;
  caption?: string;
  createdAt: number;
}

export interface Person {
  id: string;
  fullName: string;
  /** Optional maiden name (shown in editor & search only for female) */
  maidenName?: string;
  gender: Gender;
  colorTag: CardColorTag;
  birthDate?: string;
  deathDate?: string;
  bio?: string;
  /** Multi-photo gallery for this person */
  photos?: PersonPhoto[];
  /** ID of the primary photo displayed on canvas cards, search, and calendar */
  primaryPhotoId?: string;
  /** Active primary photo DataURL (kept in sync with photos/primaryPhotoId for backward compatibility) */
  photoDataUrl?: string;
  photoSourceDataUrl?: string;
  position: Position;
  createdAt: number;
  updatedAt: number;
}

export interface Relationship {
  id: string;
  type: RelationshipType;
  /** Only used when type === 'parent-child' */
  subtype?: ParentChildSubtype;
  /** Only used when type === 'partner' (supports YYYY-MM-DD, DD.MM.YYYY, or YYYY) */
  marriageDate?: string;
  /** For 'parent-child': parent ID. For 'partner': partner A ID */
  sourceId: string;
  /** For 'parent-child': child ID. For 'partner': partner B ID */
  targetId: string;
}

export interface TreeSettings {
  theme: ThemeMode;
  cardShape: CardShape;
  edgeColor: string;
  showMinimap: boolean;
  backgroundTemplate: BackgroundTemplate;
  groupByColor: boolean;
  posterTitle?: string;
  posterSubtitle?: string;
}

export interface FamilyTreeState {
  people: Person[];
  relationships: Relationship[];
  settings: TreeSettings;
}

export interface FamilyTreeExport {
  version: number;
  name?: string;
  exportedAt: string;
  people: Person[];
  relationships: Relationship[];
  settings: TreeSettings;
}

export interface SavedTreeRecord {
  id: string;
  name: string;
  updatedAt: number;
  data: FamilyTreeState;
}

export interface SavedTreeSummary {
  id: string;
  name: string;
  updatedAt: number;
  peopleCount: number;
  relationshipsCount: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface PersonFormValues {
  fullName: string;
  maidenName: string;
  gender: Gender;
  colorTag: CardColorTag;
  birthDate: string;
  deathDate: string;
  bio: string;
  photos: PersonPhoto[];
  primaryPhotoId?: string;
  photoDataUrl?: string;
  photoSourceDataUrl?: string;
}
