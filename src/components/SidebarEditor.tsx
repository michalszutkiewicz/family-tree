import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarHeart,
  Check,
  GitBranch,
  Heart,
  Link2,
  Maximize2,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  CardShape,
  Gender,
  ParentChildSubtype,
  Person,
  PersonFormValues,
  PersonPhoto,
  Relationship,
  RelationshipType,
} from '../types/family';
import { formatDateDisplay, getInitials } from '../utils/dates';
import { prepareCropSourceImage } from '../utils/image';
import { generatePhotoId, normalizePersonPhotos } from '../utils/photos';
import { COLOR_TAG_LIST, COLOR_TAGS, GENDER_LABELS } from '../utils/styles';
import { PhotoCropModal } from './PhotoCropModal';
import { PhotoLightboxModal } from './PhotoLightboxModal';

export type PendingRelationDraft = {
  anchorPersonId: string;
  role: 'parent' | 'child' | 'partner';
  subtype: ParentChildSubtype;
};

interface SidebarEditorProps {
  isOpen: boolean;
  person: Person | null;
  pendingRelation: PendingRelationDraft | null;
  allPeople: Person[];
  relationships: Relationship[];
  cardShape: CardShape;
  subtreeRootIds: string[] | null;
  onClose: () => void;
  onSelectSubtreeRoot: (rootPersonIds: string[] | null) => void;
  onCreatePerson: (values: PersonFormValues) => void;
  onCreateRelatedPerson: (
    anchorPersonId: string,
    role: 'parent' | 'child' | 'partner',
    values: PersonFormValues,
    subtype: ParentChildSubtype
  ) => void;
  onUpdatePerson: (id: string, values: PersonFormValues) => void;
  onUpdatePersonPhotos: (
    id: string,
    photos: PersonPhoto[],
    primaryPhotoId?: string,
    toastMessage?: string
  ) => void;
  onRequestDeletePerson: (person: Person) => void;
  onAddExistingRelation: (
    sourceId: string,
    targetId: string,
    type: RelationshipType,
    subtype: ParentChildSubtype
  ) => boolean;
  onRemoveRelationship: (relationshipId: string) => void;
  onToggleSubtype: (relationshipId: string) => void;
  onUpdateMarriageDate: (relationshipId: string, marriageDate?: string) => void;
  onStartCreateRelated: (draft: PendingRelationDraft) => void;
  onJumpToPerson: (personId: string) => void;
  onNotifyError: (message: string) => void;
}

const EMPTY_FORM: PersonFormValues = {
  fullName: '',
  maidenName: '',
  gender: 'unspecified',
  colorTag: 'default',
  birthDate: '',
  deathDate: '',
  bio: '',
  photos: [],
  primaryPhotoId: undefined,
  photoDataUrl: undefined,
  photoSourceDataUrl: undefined,
};

export function SidebarEditor({
  isOpen,
  person,
  pendingRelation,
  allPeople,
  relationships,
  cardShape,
  subtreeRootIds,
  onClose,
  onSelectSubtreeRoot,
  onCreatePerson,
  onCreateRelatedPerson,
  onUpdatePerson,
  onUpdatePersonPhotos,
  onRequestDeletePerson,
  onAddExistingRelation,
  onRemoveRelationship,
  onToggleSubtype,
  onUpdateMarriageDate,
  onStartCreateRelated,
  onJumpToPerson,
  onNotifyError,
}: SidebarEditorProps) {
  const [form, setForm] = useState<PersonFormValues>(EMPTY_FORM);
  const [nameError, setNameError] = useState<string | null>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [cropSourceUrl, setCropSourceUrl] = useState<string | null>(null);
  const [recropPhotoId, setRecropPhotoId] = useState<string | null>(null);
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Quick relation linker panel inside edit mode
  const [relationPanelRole, setRelationPanelRole] = useState<
    'parent' | 'child' | 'partner' | null
  >(null);
  const [selectedExistingId, setSelectedExistingId] = useState<string>('');
  const [selectedSubtype, setSelectedSubtype] = useState<ParentChildSubtype>('biological');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isEditMode = Boolean(person && !pendingRelation);
  const anchorPerson = useMemo(
    () =>
      pendingRelation
        ? allPeople.find((p) => p.id === pendingRelation.anchorPersonId) ?? null
        : null,
    [pendingRelation, allPeople]
  );

  const activePersonId = person?.id ?? null;

  // Reset UI sub-panels (lightbox, quick relation picker) only when switching person or closing drawer
  useEffect(() => {
    setNameError(null);
    setRelationPanelRole(null);
    setSelectedExistingId('');
    setSelectedSubtype('biological');
    setLightboxIndex(null);
  }, [isOpen, activePersonId, pendingRelation]);

  useEffect(() => {
    if (!isOpen) return;

    if (person && !pendingRelation) {
      const normalized = normalizePersonPhotos(person);
      setForm({
        fullName: normalized.fullName,
        maidenName: normalized.maidenName ?? '',
        gender: normalized.gender,
        colorTag: normalized.colorTag,
        birthDate: normalized.birthDate ?? '',
        deathDate: normalized.deathDate ?? '',
        bio: normalized.bio ?? '',
        photos: normalized.photos ?? [],
        primaryPhotoId: normalized.primaryPhotoId,
        photoDataUrl: normalized.photoDataUrl,
        photoSourceDataUrl: normalized.photoSourceDataUrl,
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [isOpen, person, pendingRelation]);

  const personById = useMemo(() => new Map(allPeople.map((p) => [p.id, p])), [allPeople]);

  const relatedLists = useMemo(() => {
    if (!person) return { parents: [], partners: [], children: [] };

    const parents: { rel: Relationship; other: Person }[] = [];
    const partners: { rel: Relationship; other: Person }[] = [];
    const children: { rel: Relationship; other: Person }[] = [];

    for (const rel of relationships) {
      if (rel.type === 'parent-child') {
        if (rel.targetId === person.id) {
          const parent = personById.get(rel.sourceId);
          if (parent) parents.push({ rel, other: parent });
        } else if (rel.sourceId === person.id) {
          const child = personById.get(rel.targetId);
          if (child) children.push({ rel, other: child });
        }
      } else if (rel.type === 'partner') {
        if (rel.sourceId === person.id) {
          const partner = personById.get(rel.targetId);
          if (partner) partners.push({ rel, other: partner });
        } else if (rel.targetId === person.id) {
          const partner = personById.get(rel.sourceId);
          if (partner) partners.push({ rel, other: partner });
        }
      }
    }

    return { parents, partners, children };
  }, [person, relationships, personById]);

  const eligibleExistingPeople = useMemo(() => {
    if (!person) return [];
    return allPeople
      .filter((p) => p.id !== person.id)
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'pl'));
  }, [allPeople, person]);

  if (!isOpen) return null;

  const activeTagStyle = COLOR_TAGS[form.colorTag] ?? COLOR_TAGS.default;
  const initials = getInitials(form.fullName || '?');
  const isClassic = cardShape === 'classic';

  const commitPhotosUpdate = (
    nextPhotos: PersonPhoto[],
    nextPrimaryId?: string,
    toastMessage?: string
  ) => {
    const resolvedPrimary =
      nextPhotos.length === 0
        ? undefined
        : nextPhotos.find((ph) => ph.id === nextPrimaryId) ?? nextPhotos[0];

    setForm((prev) => ({
      ...prev,
      photos: nextPhotos,
      primaryPhotoId: resolvedPrimary?.id,
      photoDataUrl: resolvedPrimary?.dataUrl,
      photoSourceDataUrl: resolvedPrimary?.sourceDataUrl,
    }));

    if (isEditMode && person) {
      onUpdatePersonPhotos(person.id, nextPhotos, resolvedPrimary?.id, toastMessage);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessingPhoto(true);
    try {
      const normalizedSource = await prepareCropSourceImage(file, 1000);
      setRecropPhotoId(null);
      setCropSourceUrl(normalizedSource);
      setIsCropModalOpen(true);
    } catch (err) {
      onNotifyError(err instanceof Error ? err.message : 'Błąd przesyłania zdjęcia.');
    } finally {
      setIsProcessingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmCrop = (croppedDataUrl: string) => {
    const sourceUrl = cropSourceUrl ?? croppedDataUrl;

    if (recropPhotoId) {
      const nextPhotos = form.photos.map((ph) =>
        ph.id === recropPhotoId
          ? { ...ph, dataUrl: croppedDataUrl, sourceDataUrl: ph.sourceDataUrl ?? sourceUrl }
          : ph
      );
      commitPhotosUpdate(nextPhotos, form.primaryPhotoId, 'Zaktualizowano kadr zdjęcia.');
    } else {
      const newPhoto: PersonPhoto = {
        id: generatePhotoId(),
        dataUrl: croppedDataUrl,
        sourceDataUrl: sourceUrl,
        createdAt: Date.now(),
      };
      const nextPhotos = [...form.photos, newPhoto];
      // First photo automatically becomes the primary photo
      const nextPrimaryId = form.photos.length === 0 ? newPhoto.id : form.primaryPhotoId;
      commitPhotosUpdate(nextPhotos, nextPrimaryId, 'Dodano zdjęcie do galerii.');
    }

    setRecropPhotoId(null);
    setIsCropModalOpen(false);
  };

  const handleSetPrimaryPhoto = (photoId: string) => {
    commitPhotosUpdate(form.photos, photoId, 'Ustawiono nowe zdjęcie główne.');
  };

  const handleUpdatePhotoCaption = (photoId: string, caption: string) => {
    const cleaned = caption.trim() || undefined;
    const nextPhotos = form.photos.map((ph) =>
      ph.id === photoId ? { ...ph, caption: cleaned } : ph
    );
    commitPhotosUpdate(nextPhotos, form.primaryPhotoId, 'Zapisano podpis zdjęcia.');
  };

  const handleOpenRecrop = (photo: PersonPhoto) => {
    setLightboxIndex(null);
    setRecropPhotoId(photo.id);
    setCropSourceUrl(photo.sourceDataUrl ?? photo.dataUrl);
    setIsCropModalOpen(true);
  };

  const handleDeletePhoto = (photoId: string) => {
    const removedIdx = form.photos.findIndex((ph) => ph.id === photoId);
    const nextPhotos = form.photos.filter((ph) => ph.id !== photoId);
    const nextPrimaryId =
      form.primaryPhotoId === photoId ? nextPhotos[0]?.id : form.primaryPhotoId;

    commitPhotosUpdate(nextPhotos, nextPrimaryId, 'Usunięto zdjęcie z galerii.');

    if (lightboxIndex !== null) {
      if (nextPhotos.length === 0) {
        setLightboxIndex(null);
      } else if (removedIdx <= lightboxIndex) {
        setLightboxIndex(Math.max(0, Math.min(lightboxIndex, nextPhotos.length - 1)));
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setNameError('Imię i nazwisko jest wymagane.');
      return;
    }

    if (pendingRelation) {
      onCreateRelatedPerson(
        pendingRelation.anchorPersonId,
        pendingRelation.role,
        form,
        pendingRelation.subtype
      );
    } else if (person) {
      onUpdatePerson(person.id, form);
    } else {
      onCreatePerson(form);
    }
  };

  const handleConnectExisting = () => {
    if (!person || !relationPanelRole || !selectedExistingId) return;

    let ok = false;
    if (relationPanelRole === 'parent') {
      ok = onAddExistingRelation(selectedExistingId, person.id, 'parent-child', selectedSubtype);
    } else if (relationPanelRole === 'child') {
      ok = onAddExistingRelation(person.id, selectedExistingId, 'parent-child', selectedSubtype);
    } else {
      ok = onAddExistingRelation(person.id, selectedExistingId, 'partner', 'biological');
    }

    if (ok) {
      setRelationPanelRole(null);
      setSelectedExistingId('');
    }
  };

  const headerTitle = pendingRelation
    ? pendingRelation.role === 'parent'
      ? 'Dodaj nowego rodzica'
      : pendingRelation.role === 'child'
        ? 'Dodaj nowe dziecko'
        : 'Dodaj nowego partnera'
    : isEditMode
      ? 'Edycja osoby'
      : 'Nowy członek rodziny';

  return (
    <aside
      aria-label={headerTitle}
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[420px] flex-col border-l border-slate-200 bg-white shadow-2xl transition-transform duration-200 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
            {headerTitle}
          </h2>
          {anchorPerson && pendingRelation && (
            <p className="mt-0.5 truncate text-xs text-emerald-600 dark:text-emerald-400">
              Powiązanie z: <span className="font-medium">{anchorPerson.fullName}</span>
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Zamknij panel"
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5">
        <form id="person-editor-form" onSubmit={handleSubmit} className="space-y-5">
          {/* Multi-Photo Gallery Section ("Zdjęcia") */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Zdjęcia ({form.photos.length})
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Gwiazdka wybiera zdjęcie główne na kafelku
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={isProcessingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#1f3a2e] px-2.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#2d4c3b] disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Plus className="h-3.5 w-3.5" />
                {isProcessingPhoto ? 'Wczytywanie...' : 'Dodaj zdjęcie'}
              </button>
            </div>

            {form.photos.length === 0 ? (
              <div className="flex items-center gap-3.5 rounded-xl border border-dashed border-slate-300/90 bg-white/70 p-3 dark:border-slate-700 dark:bg-slate-900/50">
                <div
                  className={[
                    'flex h-14 w-14 shrink-0 items-center justify-center text-base font-semibold ring-2',
                    isClassic ? 'rounded-xl font-serif' : 'rounded-full',
                    activeTagStyle.avatarBg,
                    activeTagStyle.avatarText,
                    activeTagStyle.ring,
                  ].join(' ')}
                >
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Brak zdjęć w galerii
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                    Pierwsze dodane zdjęcie zostanie automatycznie ustawione jako główne.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {form.photos.map((photo, index) => {
                  const isPrimary =
                    photo.id === form.primaryPhotoId ||
                    (!form.primaryPhotoId && index === 0);

                  return (
                    <div
                      key={photo.id}
                      className={[
                        'group relative overflow-hidden rounded-xl border bg-white transition dark:bg-slate-900',
                        isPrimary
                          ? 'border-amber-400 ring-2 ring-amber-400/50 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700',
                      ].join(' ')}
                    >
                      {/* Thumbnail clickable for Lightbox preview */}
                      <button
                        type="button"
                        onClick={() => setLightboxIndex(index)}
                        title={photo.caption ? `${photo.caption} — kliknij, aby powiększyć` : 'Kliknij, aby powiększyć'}
                        className="block aspect-square w-full overflow-hidden focus:outline-none"
                      >
                        <img
                          src={photo.dataUrl}
                          alt={photo.caption || form.fullName || 'Zdjęcie'}
                          className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                        />
                      </button>

                      {/* Primary badge indicator */}
                      {isPrimary && (
                        <span
                          title="Zdjęcie główne"
                          className="pointer-events-none absolute top-1.5 left-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-white shadow-xs"
                        >
                          <Star className="h-3 w-3 fill-current" />
                        </span>
                      )}

                      {/* Quick thumbnail action bar */}
                      <div className="flex items-center justify-between border-t border-slate-100 bg-white/95 px-1.5 py-1 dark:border-slate-800 dark:bg-slate-900/95">
                        <button
                          type="button"
                          onClick={() => handleSetPrimaryPhoto(photo.id)}
                          aria-label={isPrimary ? 'Zdjęcie główne' : 'Ustaw jako główne'}
                          title={isPrimary ? 'Zdjęcie główne' : 'Ustaw jako główne'}
                          className={[
                            'rounded-md p-1 transition',
                            isPrimary
                              ? 'text-amber-500'
                              : 'text-slate-400 hover:bg-amber-50 hover:text-amber-500 dark:hover:bg-amber-950/50',
                          ].join(' ')}
                        >
                          <Star
                            className={['h-3.5 w-3.5', isPrimary ? 'fill-current' : ''].join(' ')}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => setLightboxIndex(index)}
                          aria-label="Powiększ zdjęcie"
                          title="Podgląd / powiększenie"
                          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeletePhoto(photo.id)}
                          aria-label="Usuń zdjęcie"
                          title="Usuń zdjęcie"
                          className="rounded-md p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Full Name */}
          <div>
            <label
              htmlFor="fullName"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Imię i nazwisko <span className="text-red-500">*</span>
            </label>
            <input
              id="fullName"
              type="text"
              required
              placeholder="np. Jan Kowalski"
              value={form.fullName}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, fullName: e.target.value }));
                if (nameError) setNameError(null);
              }}
              className={[
                'w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 dark:bg-slate-950/60 dark:text-slate-100',
                nameError
                  ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                  : 'border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700',
              ].join(' ')}
            />
            {nameError && <p className="mt-1 text-xs text-red-500">{nameError}</p>}
          </div>

          {/* Gender + Color Tag */}
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label
                htmlFor="gender"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Płeć
              </label>
              <select
                id="gender"
                value={form.gender}
                onChange={(e) => setForm((prev) => ({ ...prev, gender: e.target.value as Gender }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              >
                {(Object.keys(GENDER_LABELS) as Gender[]).map((key) => (
                  <option key={key} value={key}>
                    {GENDER_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            {form.gender === 'female' && (
              <div>
                <label
                  htmlFor="maidenName"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Nazwisko panieńskie
                </label>
                <input
                  id="maidenName"
                  type="text"
                  placeholder="np. Nowak"
                  value={form.maidenName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, maidenName: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                />
                <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                  Widoczne tylko w panelu edycji i obsługiwane w wyszukiwarce
                </p>
              </div>
            )}

            <div>
              <span className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tag kolorystyczny karty
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_TAG_LIST.map((tag) => {
                  const isActive = form.colorTag === tag.id;
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      title={tag.label}
                      onClick={() => setForm((prev) => ({ ...prev, colorTag: tag.id }))}
                      className={[
                        'flex h-7 w-7 items-center justify-center rounded-full transition',
                        isActive
                          ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900'
                          : 'hover:scale-105 opacity-85 hover:opacity-100',
                      ].join(' ')}
                      style={{ backgroundColor: tag.swatch }}
                    >
                      {isActive && <Check className="h-3.5 w-3.5 text-white drop-shadow-xs" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Birth & Death Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="birthDate"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Data urodzenia
              </label>
              <input
                id="birthDate"
                type="text"
                placeholder="np. 1968-05-09 lub 1968"
                value={form.birthDate}
                onChange={(e) => setForm((prev) => ({ ...prev, birthDate: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-1">
                <label
                  htmlFor="deathDate"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Data śmierci
                </label>
                {!form.deathDate.trim() && (
                  <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">
                    Żyjąca
                  </span>
                )}
              </div>
              <input
                id="deathDate"
                type="text"
                placeholder="opcjonalnie"
                value={form.deathDate}
                onChange={(e) => setForm((prev) => ({ ...prev, deathDate: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Bio */}
          <div>
            <label
              htmlFor="bio"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Notatka / biogram
            </label>
            <textarea
              id="bio"
              rows={3}
              placeholder="Krótka historia, miejsce pochodzenia, zawód lub ważne wspomnienie..."
              value={form.bio}
              onChange={(e) => setForm((prev) => ({ ...prev, bio: e.target.value }))}
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>
        </form>

        {/* Relationships Manager (only in edit mode) */}
        {isEditMode && person && (
          <div className="mt-6 border-t border-slate-200/80 pt-5 dark:border-slate-800">
            {/* Subtree Focus Action ("Pokaż drzewo od tej pary" / "Ustaw jako korzeń widoku") */}
            {(() => {
              const primaryPartner = relatedLists.partners[0]?.other ?? null;
              const targetRootIds = primaryPartner ? [person.id, primaryPartner.id] : [person.id];
              const targetKey = [...targetRootIds].sort().join('::');
              const activeKey = subtreeRootIds ? [...subtreeRootIds].sort().join('::') : null;
              const isCurrentRoot = activeKey === targetKey;

              return (
                <div className="mb-4">
                  {isCurrentRoot ? (
                    <button
                      type="button"
                      onClick={() => onSelectSubtreeRoot(null)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Pokaż całe drzewo (usuń filtr gałęzi)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectSubtreeRoot(targetRootIds)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1f3a2e]/25 bg-[#1f3a2e]/5 px-3 py-2 text-xs font-semibold text-[#1f3a2e] transition hover:bg-[#1f3a2e]/10 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                      {primaryPartner
                        ? 'Pokaż drzewo od tej pary'
                        : 'Ustaw jako korzeń widoku'}
                    </button>
                  )}
                </div>
              );
            })()}

            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Relacje rodzinne
            </h3>

            {/* Quick Add Buttons */}
            <div className="mt-3 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  setRelationPanelRole(relationPanelRole === 'parent' ? null : 'parent')
                }
                className={[
                  'flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-medium transition',
                  relationPanelRole === 'parent'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800',
                ].join(' ')}
              >
                <ArrowDown className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Dodaj rodzica
              </button>

              <button
                type="button"
                onClick={() =>
                  setRelationPanelRole(relationPanelRole === 'child' ? null : 'child')
                }
                className={[
                  'flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-medium transition',
                  relationPanelRole === 'child'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800',
                ].join(' ')}
              >
                <ArrowUp className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                Dodaj dziecko
              </button>

              <button
                type="button"
                onClick={() =>
                  setRelationPanelRole(relationPanelRole === 'partner' ? null : 'partner')
                }
                className={[
                  'flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-medium transition',
                  relationPanelRole === 'partner'
                    ? 'border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800',
                ].join(' ')}
              >
                <Heart className="h-4 w-4 text-rose-500" />
                Dodaj partnera
              </button>
            </div>

            {/* Inline Quick-Relation Creator / Linker */}
            {relationPanelRole && (
              <div className="mt-3 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5 dark:border-slate-700/80 dark:bg-slate-950/60">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {relationPanelRole === 'parent'
                      ? 'Dodaj rodzica'
                      : relationPanelRole === 'child'
                        ? 'Dodaj dziecko'
                        : 'Dodaj partnera / małżonka'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRelationPanelRole(null)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {relationPanelRole !== 'partner' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedSubtype('biological')}
                      className={[
                        'flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition',
                        selectedSubtype === 'biological'
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400',
                      ].join(' ')}
                    >
                      Biologiczna
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSubtype('adoptive')}
                      className={[
                        'flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition',
                        selectedSubtype === 'adoptive'
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400',
                      ].join(' ')}
                    >
                      Adopcyjna (przerywana)
                    </button>
                  </div>
                )}

                {/* Option A: Create new person right away */}
                <button
                  type="button"
                  onClick={() =>
                    onStartCreateRelated({
                      anchorPersonId: person.id,
                      role: relationPanelRole,
                      subtype: selectedSubtype,
                    })
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-medium text-white shadow-2xs transition hover:bg-emerald-700"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Utwórz nową osobę jako{' '}
                  {relationPanelRole === 'parent'
                    ? 'rodzica'
                    : relationPanelRole === 'child'
                      ? 'dziecko'
                      : 'partnera'}
                </button>

                {/* Option B: Link existing person */}
                {eligibleExistingPeople.length > 0 && (
                  <div className="space-y-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Lub połącz z istniejącą osobą w drzewie:
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={selectedExistingId}
                        onChange={(e) => setSelectedExistingId(e.target.value)}
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        <option value="">Wybierz osobę...</option>
                        {eligibleExistingPeople.map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.fullName}
                            {candidate.birthDate
                              ? ` (ur. ${formatDateDisplay(candidate.birthDate)})`
                              : ''}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!selectedExistingId}
                        onClick={handleConnectExisting}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Połącz
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Existing Relations Lists */}
            <div className="mt-4 space-y-3.5">
              <RelationGroup
                title="Rodzice"
                items={relatedLists.parents}
                showSubtypeToggle
                onJump={onJumpToPerson}
                onRemove={onRemoveRelationship}
                onToggleSubtype={onToggleSubtype}
              />
              <RelationGroup
                title="Partnerzy / Małżonkowie"
                items={relatedLists.partners}
                showSubtypeToggle={false}
                showMarriageDateEditor
                onJump={onJumpToPerson}
                onRemove={onRemoveRelationship}
                onToggleSubtype={onToggleSubtype}
                onUpdateMarriageDate={onUpdateMarriageDate}
              />
              <RelationGroup
                title="Dzieci"
                items={relatedLists.children}
                showSubtypeToggle
                onJump={onJumpToPerson}
                onRemove={onRemoveRelationship}
                onToggleSubtype={onToggleSubtype}
              />
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/40">
        {isEditMode && person ? (
          <button
            type="button"
            onClick={() => onRequestDeletePerson(person)}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
          >
            <Trash2 className="h-4 w-4" />
            Usuń osobę
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            Anuluj
          </button>
        )}

        <button
          type="submit"
          form="person-editor-form"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700"
        >
          {isEditMode ? (
            <>
              <Check className="h-4 w-4" />
              Zapisz zmiany
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              Dodaj osobę
            </>
          )}
        </button>
      </div>

      <PhotoCropModal
        isOpen={isCropModalOpen}
        imageSrc={cropSourceUrl}
        defaultShape={cardShape === 'classic' ? 'rect' : 'round'}
        onCancel={() => {
          setIsCropModalOpen(false);
          setRecropPhotoId(null);
        }}
        onConfirm={handleConfirmCrop}
        onError={onNotifyError}
      />

      <PhotoLightboxModal
        isOpen={lightboxIndex !== null}
        personName={form.fullName}
        photos={form.photos}
        activeIndex={lightboxIndex ?? 0}
        primaryPhotoId={form.primaryPhotoId}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
        onSetPrimary={handleSetPrimaryPhoto}
        onUpdateCaption={handleUpdatePhotoCaption}
        onRequestRecrop={handleOpenRecrop}
        onDeletePhoto={handleDeletePhoto}
      />
    </aside>
  );
}

interface RelationGroupProps {
  title: string;
  items: { rel: Relationship; other: Person }[];
  showSubtypeToggle: boolean;
  showMarriageDateEditor?: boolean;
  onJump: (personId: string) => void;
  onRemove: (relationshipId: string) => void;
  onToggleSubtype: (relationshipId: string) => void;
  onUpdateMarriageDate?: (relationshipId: string, marriageDate?: string) => void;
}

function RelationGroup({
  title,
  items,
  showSubtypeToggle,
  showMarriageDateEditor = false,
  onJump,
  onRemove,
  onToggleSubtype,
  onUpdateMarriageDate,
}: RelationGroupProps) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {title} ({items.length})
        </span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs italic text-slate-400 dark:text-slate-600">Brak powiązań</p>
      ) : (
        <ul className="space-y-2">
          {items.map(({ rel, other }) => (
            <li
              key={rel.id}
              className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/50"
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onJump(other.id)}
                  className="group flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span className="truncate font-medium text-slate-800 group-hover:text-emerald-600 dark:text-slate-200 dark:group-hover:text-emerald-400">
                    {other.fullName}
                  </span>
                  <ArrowRight className="h-3 w-3 shrink-0 text-slate-300 opacity-0 transition group-hover:opacity-100 dark:text-slate-600" />
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  {showSubtypeToggle && (
                    <button
                      type="button"
                      onClick={() => onToggleSubtype(rel.id)}
                      title="Kliknij, aby przełączyć relację biologiczną / adopcyjną"
                      className={[
                        'rounded-full px-2 py-0.5 text-[10px] font-medium transition',
                        rel.subtype === 'adoptive'
                          ? 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300',
                      ].join(' ')}
                    >
                      {rel.subtype === 'adoptive' ? 'Adopcja' : 'Biol.'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemove(rel.id)}
                    title="Usuń relację"
                    className="rounded-md p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {showMarriageDateEditor && onUpdateMarriageDate && (
                <MarriageDateInlineRow
                  relationshipId={rel.id}
                  marriageDate={rel.marriageDate}
                  onSave={onUpdateMarriageDate}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MarriageDateInlineRow({
  relationshipId,
  marriageDate,
  onSave,
}: {
  relationshipId: string;
  marriageDate?: string;
  onSave: (relationshipId: string, marriageDate?: string) => void;
}) {
  const [value, setValue] = useState(marriageDate ?? '');

  useEffect(() => {
    setValue(marriageDate ?? '');
  }, [marriageDate]);

  const isDirty = value.trim() !== (marriageDate ?? '').trim();

  return (
    <div className="mt-2 border-t border-slate-100 pt-2 dark:border-slate-800/80">
      <label
        htmlFor={`marriage-date-${relationshipId}`}
        className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400"
      >
        <CalendarHeart className="h-3 w-3 text-[#6b4f3a] dark:text-amber-300" />
        Data ślubu / zawarcia małżeństwa
      </label>
      <div className="flex items-center gap-1.5">
        <input
          id={`marriage-date-${relationshipId}`}
          type="text"
          placeholder="np. 1994-09-10 lub 1994"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onSave(relationshipId, value);
            }
          }}
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
        {isDirty && (
          <button
            type="button"
            onClick={() => onSave(relationshipId, value)}
            title="Zapisz datę ślubu"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1f3a2e] px-2 py-1 text-[11px] font-semibold text-white transition hover:bg-[#2d4c3b] dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Check className="h-3 w-3" />
            Zapisz
          </button>
        )}
        {marriageDate && !isDirty && (
          <button
            type="button"
            onClick={() => onSave(relationshipId, undefined)}
            title="Wyczyść datę ślubu"
            className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50"
          >
            Wyczyść
          </button>
        )}
      </div>
    </div>
  );
}
