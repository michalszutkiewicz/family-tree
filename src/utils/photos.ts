import type { Person, PersonPhoto } from '../types/family';

export function generatePhotoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ph-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `ph-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Normalizes a person's photo gallery and migrates legacy single-photo fields
 * (`photoDataUrl` or legacy `photo`) into the `photos` array + `primaryPhotoId`.
 */
export function normalizePersonPhotos(
  rawPerson: Person & { photo?: string }
): Person {
  const existingPhotos: PersonPhoto[] = Array.isArray(rawPerson.photos)
    ? rawPerson.photos
        .filter((ph) => ph && typeof ph.dataUrl === 'string' && ph.dataUrl.trim().length > 0)
        .map((ph) => ({
          id: typeof ph.id === 'string' && ph.id ? ph.id : generatePhotoId(),
          dataUrl: ph.dataUrl,
          sourceDataUrl: typeof ph.sourceDataUrl === 'string' ? ph.sourceDataUrl : undefined,
          caption: typeof ph.caption === 'string' && ph.caption.trim() ? ph.caption.trim() : undefined,
          createdAt: typeof ph.createdAt === 'number' ? ph.createdAt : Date.now(),
        }))
    : [];

  // Backward compatibility: migrate single legacy `photoDataUrl` or `photo` if gallery is empty
  const legacyUrl =
    typeof rawPerson.photoDataUrl === 'string' && rawPerson.photoDataUrl.trim()
      ? rawPerson.photoDataUrl.trim()
      : typeof rawPerson.photo === 'string' && rawPerson.photo.trim()
        ? rawPerson.photo.trim()
        : undefined;

  if (existingPhotos.length === 0 && legacyUrl) {
    existingPhotos.push({
      id: generatePhotoId(),
      dataUrl: legacyUrl,
      sourceDataUrl: rawPerson.photoSourceDataUrl,
      createdAt: rawPerson.updatedAt || rawPerson.createdAt || Date.now(),
    });
  }

  return applyPhotosToPerson(rawPerson, existingPhotos, rawPerson.primaryPhotoId);
}

/**
 * Synchronizes `photos`, `primaryPhotoId`, `photoDataUrl`, and `photoSourceDataUrl`
 * so all consumers (cards, calendar, search, JSON export) stay consistent.
 */
export function applyPhotosToPerson(
  person: Person,
  photos: PersonPhoto[],
  preferredPrimaryId?: string
): Person {
  const cleanPhotos = photos.filter((ph) => ph && typeof ph.dataUrl === 'string' && ph.dataUrl);

  if (cleanPhotos.length === 0) {
    const rest = { ...person };
    delete (rest as Person & { photo?: string }).photo;
    return {
      ...rest,
      photos: [],
      primaryPhotoId: undefined,
      photoDataUrl: undefined,
      photoSourceDataUrl: undefined,
    };
  }

  const primary =
    cleanPhotos.find((ph) => ph.id === preferredPrimaryId) ?? cleanPhotos[0];

  const rest = { ...person };
  delete (rest as Person & { photo?: string }).photo;

  return {
    ...rest,
    photos: cleanPhotos,
    primaryPhotoId: primary.id,
    photoDataUrl: primary.dataUrl,
    photoSourceDataUrl: primary.sourceDataUrl,
  };
}

/**
 * Resolves the active primary photo URL for a person (or undefined if no photos).
 */
export function getPrimaryPhotoUrl(person: Person): string | undefined {
  if (person.photos && person.photos.length > 0) {
    const primary =
      person.photos.find((ph) => ph.id === person.primaryPhotoId) ?? person.photos[0];
    return primary?.dataUrl;
  }
  return person.photoDataUrl;
}

/**
 * Converts a Polish tree name into a safe `.json` filename slug (e.g. "Strona mamy" -> "strona-mamy").
 */
export function slugifyFilename(name: string): string {
  const normalized = name
    .trim()
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'drzewo-genealogiczne';
}
