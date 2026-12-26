import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteSavedTreeFromDb,
  getActiveTreeIdFromDb,
  getAllSavedTreesFromDb,
  getSavedTreeByIdFromDb,
  loadLegacyTreeFromDb,
  putSavedTreeToDb,
  setActiveTreeIdInDb,
} from '../db/indexedDb';
import type {
  FamilyTreeExport,
  FamilyTreeState,
  ParentChildSubtype,
  Person,
  PersonFormValues,
  PersonPhoto,
  Position,
  Relationship,
  RelationshipType,
  SavedTreeRecord,
  SavedTreeSummary,
  ToastMessage,
  TreeSettings,
} from '../types/family';
import {
  computeGenealogyLayout,
  NODE_HEIGHT,
  NODE_WIDTH,
  PARTNER_GAP,
  RANK_GAP,
} from '../utils/layout';
import {
  applyPhotosToPerson,
  normalizePersonPhotos,
  slugifyFilename,
} from '../utils/photos';
import { createSampleFamilyData, DEFAULT_SETTINGS } from '../utils/sampleData';
import { normalizeBackgroundTemplate } from '../utils/styles';
import { validateRelationship } from '../utils/validation';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const BG_TEMPLATE_STORAGE_KEY = 'drzewo-genealogiczne-bg-template';
const DEFAULT_TREE_NAME = 'Moja rodzina';

function readStoredBgTemplate(): TreeSettings['backgroundTemplate'] | null {
  try {
    const val = window.localStorage.getItem(BG_TEMPLATE_STORAGE_KEY);
    if (val) {
      return normalizeBackgroundTemplate(val);
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function toSummary(record: SavedTreeRecord): SavedTreeSummary {
  return {
    id: record.id,
    name: record.name,
    updatedAt: record.updatedAt,
    peopleCount: record.data.people.length,
    relationshipsCount: record.data.relationships.length,
  };
}

function normalizeTreeState(raw: Partial<FamilyTreeState> | null | undefined): FamilyTreeState {
  const storedBg = readStoredBgTemplate();
  const rawPeople = Array.isArray(raw?.people) ? raw.people : [];
  const people = rawPeople.map((p) => normalizePersonPhotos(p as Person & { photo?: string }));
  const validIds = new Set(people.map((p) => p.id));
  const rawRels = Array.isArray(raw?.relationships) ? raw.relationships : [];
  const relationships: Relationship[] = rawRels
    .filter(
      (r) =>
        r &&
        typeof r.id === 'string' &&
        (r.type === 'parent-child' || r.type === 'partner') &&
        validIds.has(r.sourceId) &&
        validIds.has(r.targetId) &&
        r.sourceId !== r.targetId
    )
    .map((r) => ({
      id: r.id,
      type: r.type,
      subtype: r.type === 'parent-child' ? (r.subtype ?? 'biological') : undefined,
      marriageDate:
        r.type === 'partner' && typeof r.marriageDate === 'string' && r.marriageDate.trim()
          ? r.marriageDate.trim()
          : undefined,
      sourceId: r.sourceId,
      targetId: r.targetId,
    }));

  const settings: TreeSettings = {
    ...DEFAULT_SETTINGS,
    ...(raw?.settings ?? {}),
    backgroundTemplate: normalizeBackgroundTemplate(
      raw?.settings?.backgroundTemplate ?? storedBg ?? DEFAULT_SETTINGS.backgroundTemplate
    ),
  };

  return { people, relationships, settings };
}

function triggerJsonDownload(name: string, data: FamilyTreeState): void {
  const payload: FamilyTreeExport = {
    version: 2,
    name,
    exportedAt: new Date().toISOString(),
    people: data.people,
    relationships: data.relationships,
    settings: data.settings,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slugifyFilename(name)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function useFamilyStore() {
  const [people, setPeople] = useState<Person[]>([]);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [settings, setSettings] = useState<TreeSettings>(DEFAULT_SETTINGS);
  const [savedTrees, setSavedTrees] = useState<SavedTreeSummary[]>([]);
  const [activeTreeId, setActiveTreeId] = useState<string | null>(null);
  const [activeTreeName, setActiveTreeName] = useState<string>(DEFAULT_TREE_NAME);
  const [isLoaded, setIsLoaded] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const saveTimerRef = useRef<number | null>(null);
  const suppressNextAutosaveRef = useRef(false);

  const addToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshSavedTreesSummaries = useCallback(async () => {
    const all = await getAllSavedTreesFromDb();
    setSavedTrees(all.map(toSummary));
  }, []);

  // Load initial multi-tree state from IndexedDB (migrating legacy v1 tree if needed)
  useEffect(() => {
    let active = true;
    (async () => {
      let allTrees = await getAllSavedTreesFromDb();
      if (!active) return;

      if (allTrees.length === 0) {
        // Check legacy v1 store first for zero-data-loss migration
        const legacy = await loadLegacyTreeFromDb();
        if (!active) return;

        const initialData: FamilyTreeState =
          legacy && Array.isArray(legacy.people) && Array.isArray(legacy.relationships)
            ? normalizeTreeState(legacy)
            : (() => {
                const sample = createSampleFamilyData();
                return normalizeTreeState({
                  people: sample.people,
                  relationships: sample.relationships,
                  settings: DEFAULT_SETTINGS,
                });
              })();

        const firstTree: SavedTreeRecord = {
          id: generateId('tree'),
          name: DEFAULT_TREE_NAME,
          updatedAt: Date.now(),
          data: initialData,
        };
        await putSavedTreeToDb(firstTree);
        await setActiveTreeIdInDb(firstTree.id);
        allTrees = [firstTree];
      }

      if (!active) return;

      const storedActiveId = await getActiveTreeIdFromDb();
      if (!active) return;

      const activeRecord =
        allTrees.find((t) => t.id === storedActiveId) ?? allTrees[0];

      const normalized = normalizeTreeState(activeRecord.data);
      suppressNextAutosaveRef.current = true;
      setPeople(normalized.people);
      setRelationships(normalized.relationships);
      setSettings(normalized.settings);
      setActiveTreeId(activeRecord.id);
      setActiveTreeName(activeRecord.name);
      setSavedTrees(allTrees.map(toSummary));
      if (storedActiveId !== activeRecord.id) {
        await setActiveTreeIdInDb(activeRecord.id);
      }
      setIsLoaded(true);
    })();

    return () => {
      active = false;
    };
  }, []);

  // Apply dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Flush current active tree to IndexedDB immediately (used before switching trees)
  const flushActiveTreeNow = useCallback(
    async (
      override?: {
        id?: string;
        name?: string;
        people?: Person[];
        relationships?: Relationship[];
        settings?: TreeSettings;
      }
    ) => {
      const targetId = override?.id ?? activeTreeId;
      if (!targetId) return;

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      const record: SavedTreeRecord = {
        id: targetId,
        name: override?.name ?? activeTreeName,
        updatedAt: Date.now(),
        data: {
          people: override?.people ?? people,
          relationships: override?.relationships ?? relationships,
          settings: override?.settings ?? settings,
        },
      };

      await putSavedTreeToDb(record);
      setSavedTrees((prev) => {
        const next = prev.filter((item) => item.id !== record.id);
        next.unshift(toSummary(record));
        return next;
      });
    },
    [activeTreeId, activeTreeName, people, relationships, settings]
  );

  // Autosave changes to the currently active tree in IndexedDB
  useEffect(() => {
    if (!isLoaded || !activeTreeId) return;

    if (suppressNextAutosaveRef.current) {
      suppressNextAutosaveRef.current = false;
      return;
    }

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(() => {
      void flushActiveTreeNow();
    }, 120);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [people, relationships, settings, activeTreeId, activeTreeName, isLoaded, flushActiveTreeNow]);

  // ---------------------------------------------------------------------------
  // Person CRUD & Multi-Photo Gallery Actions
  // ---------------------------------------------------------------------------
  const addPerson = useCallback(
    (values: PersonFormValues, position?: Position): Person => {
      const now = Date.now();
      const computedPosition: Position =
        position ??
        (() => {
          if (people.length === 0) return { x: 120, y: 120 };
          const maxX = Math.max(...people.map((p) => p.position.x));
          const minY = Math.min(...people.map((p) => p.position.y));
          return { x: maxX + NODE_WIDTH + 60, y: minY };
        })();

      const basePerson: Person = {
        id: generateId('p'),
        fullName: values.fullName.trim(),
        maidenName:
          values.gender === 'female' ? values.maidenName.trim() || undefined : undefined,
        gender: values.gender,
        colorTag: values.colorTag,
        birthDate: values.birthDate.trim() || undefined,
        deathDate: values.deathDate.trim() || undefined,
        bio: values.bio.trim() || undefined,
        position: computedPosition,
        createdAt: now,
        updatedAt: now,
      };

      const newPerson = applyPhotosToPerson(basePerson, values.photos, values.primaryPhotoId);

      setPeople((prev) => [...prev, newPerson]);
      addToast(`Dodano osobę: ${newPerson.fullName}`, 'success');
      return newPerson;
    },
    [people, addToast]
  );

  const updatePerson = useCallback(
    (id: string, values: PersonFormValues) => {
      setPeople((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const updatedBase: Person = {
            ...p,
            fullName: values.fullName.trim(),
            maidenName:
              values.gender === 'female' ? values.maidenName.trim() || undefined : undefined,
            gender: values.gender,
            colorTag: values.colorTag,
            birthDate: values.birthDate.trim() || undefined,
            deathDate: values.deathDate.trim() || undefined,
            bio: values.bio.trim() || undefined,
            updatedAt: Date.now(),
          };
          return applyPhotosToPerson(updatedBase, values.photos, values.primaryPhotoId);
        })
      );
      addToast('Zapisano zmiany w profilu osoby.', 'success');
    },
    [addToast]
  );

  const updatePersonPhotos = useCallback(
    (id: string, photos: PersonPhoto[], primaryPhotoId?: string, toastMessage?: string) => {
      setPeople((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          return applyPhotosToPerson(
            { ...p, updatedAt: Date.now() },
            photos,
            primaryPhotoId
          );
        })
      );
      if (toastMessage) {
        addToast(toastMessage, 'success');
      }
    },
    [addToast]
  );

  const deletePerson = useCallback(
    (id: string) => {
      const target = people.find((p) => p.id === id);
      setPeople((prev) => prev.filter((p) => p.id !== id));
      setRelationships((prev) => prev.filter((r) => r.sourceId !== id && r.targetId !== id));
      if (target) {
        addToast(`Usunięto osobę: ${target.fullName}`, 'info');
      }
    },
    [people, addToast]
  );

  const updatePersonPosition = useCallback((id: string, position: Position) => {
    setPeople((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, position: { x: Math.round(position.x), y: Math.round(position.y) } }
          : p
      )
    );
  }, []);

  // ---------------------------------------------------------------------------
  // Relationship Actions
  // ---------------------------------------------------------------------------
  const addRelationship = useCallback(
    (
      sourceId: string,
      targetId: string,
      type: RelationshipType,
      subtype: ParentChildSubtype = 'biological'
    ): boolean => {
      const result = validateRelationship(sourceId, targetId, type, relationships);
      if (!result.valid) {
        addToast(result.error ?? 'Nieprawidłowa relacja.', 'error');
        return false;
      }

      const newRel: Relationship = {
        id: generateId('rel'),
        type,
        subtype: type === 'parent-child' ? subtype : undefined,
        sourceId,
        targetId,
      };

      setRelationships((prev) => [...prev, newRel]);
      addToast(
        type === 'partner' ? 'Dodano relację partnerską.' : 'Dodano relację rodzic–dziecko.',
        'success'
      );
      return true;
    },
    [relationships, addToast]
  );

  const addPersonWithRelation = useCallback(
    (
      anchorPersonId: string,
      relationRole: 'parent' | 'child' | 'partner',
      values: PersonFormValues,
      subtype: ParentChildSubtype = 'biological'
    ): Person | null => {
      const anchor = people.find((p) => p.id === anchorPersonId);
      if (!anchor) return null;

      let pos: Position;
      if (relationRole === 'parent') {
        pos = { x: anchor.position.x, y: anchor.position.y + NODE_HEIGHT + RANK_GAP };
      } else if (relationRole === 'child') {
        pos = { x: anchor.position.x, y: anchor.position.y - NODE_HEIGHT - RANK_GAP };
      } else {
        pos = { x: anchor.position.x + NODE_WIDTH + PARTNER_GAP, y: anchor.position.y };
      }

      const now = Date.now();
      const basePerson: Person = {
        id: generateId('p'),
        fullName: values.fullName.trim(),
        maidenName:
          values.gender === 'female' ? values.maidenName.trim() || undefined : undefined,
        gender: values.gender,
        colorTag: values.colorTag,
        birthDate: values.birthDate.trim() || undefined,
        deathDate: values.deathDate.trim() || undefined,
        bio: values.bio.trim() || undefined,
        position: pos,
        createdAt: now,
        updatedAt: now,
      };
      const newPerson = applyPhotosToPerson(basePerson, values.photos, values.primaryPhotoId);

      const newRel: Relationship =
        relationRole === 'parent'
          ? {
              id: generateId('rel'),
              type: 'parent-child',
              subtype,
              sourceId: newPerson.id,
              targetId: anchorPersonId,
            }
          : relationRole === 'child'
            ? {
                id: generateId('rel'),
                type: 'parent-child',
                subtype,
                sourceId: anchorPersonId,
                targetId: newPerson.id,
              }
            : {
                id: generateId('rel'),
                type: 'partner',
                sourceId: anchorPersonId,
                targetId: newPerson.id,
              };

      const nextPeople = computeGenealogyLayout([...people, newPerson], [...relationships, newRel], {
        groupByColor: settings.groupByColor,
      });
      setPeople(nextPeople);
      setRelationships((prev) => [...prev, newRel]);

      const roleLabel =
        relationRole === 'parent' ? 'rodzica' : relationRole === 'child' ? 'dziecko' : 'partnera';
      addToast(`Dodano ${roleLabel}: ${newPerson.fullName}`, 'success');
      return newPerson;
    },
    [people, relationships, settings.groupByColor, addToast]
  );

  const removeRelationship = useCallback(
    (relationshipId: string) => {
      setRelationships((prev) => prev.filter((r) => r.id !== relationshipId));
      addToast('Usunięto połączenie.', 'info');
    },
    [addToast]
  );

  const removeRelationships = useCallback(
    (relationshipIds: string[]) => {
      if (relationshipIds.length === 0) return;
      const idSet = new Set(relationshipIds);
      setRelationships((prev) => prev.filter((r) => !idSet.has(r.id)));
      addToast('Usunięto połączenie.', 'info');
    },
    [addToast]
  );

  const toggleParentChildSubtype = useCallback(
    (relationshipId: string) => {
      setRelationships((prev) =>
        prev.map((r) => {
          if (r.id !== relationshipId || r.type !== 'parent-child') return r;
          const nextSubtype: ParentChildSubtype =
            r.subtype === 'adoptive' ? 'biological' : 'adoptive';
          return { ...r, subtype: nextSubtype };
        })
      );
      addToast('Zmieniono rodzaj relacji (biologiczna / adopcyjna).', 'info');
    },
    [addToast]
  );

  const updateRelationshipMarriageDate = useCallback(
    (relationshipId: string, marriageDate?: string) => {
      const cleaned = marriageDate?.trim() || undefined;
      setRelationships((prev) =>
        prev.map((r) =>
          r.id === relationshipId && r.type === 'partner'
            ? { ...r, marriageDate: cleaned }
            : r
        )
      );
      addToast(
        cleaned ? 'Zapisano datę zawarcia małżeństwa.' : 'Usunięto datę zawarcia małżeństwa.',
        'success'
      );
    },
    [addToast]
  );

  const runAutoLayout = useCallback(
    (measuredDimensions?: Record<string, { width: number; height: number }>) => {
      setPeople((prev) =>
        computeGenealogyLayout(prev, relationships, {
          groupByColor: settings.groupByColor,
          measuredDimensions,
        })
      );
      addToast('Zastosowano automatyczny układ pokoleń.', 'success');
    },
    [relationships, settings.groupByColor, addToast]
  );

  const updateSettings = useCallback((partial: Partial<TreeSettings>) => {
    if (partial.backgroundTemplate) {
      try {
        window.localStorage.setItem(BG_TEMPLATE_STORAGE_KEY, partial.backgroundTemplate);
      } catch {
        // Ignore storage errors
      }
    }
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const clearTree = useCallback(() => {
    setPeople([]);
    setRelationships([]);
    addToast('Wyczyszczono bieżące drzewo genealogiczne.', 'info');
  }, [addToast]);

  const loadSampleTree = useCallback(() => {
    const sample = createSampleFamilyData();
    setPeople(sample.people);
    setRelationships(sample.relationships);
    addToast('Załadowano przykładową 3-pokoleniową rodzinę.', 'success');
  }, [addToast]);

  // ---------------------------------------------------------------------------
  // Multi-Tree Manager Actions (IndexedDB `savedTrees`)
  // ---------------------------------------------------------------------------
  const switchTree = useCallback(
    async (treeId: string): Promise<boolean> => {
      if (treeId === activeTreeId) return true;

      // Flush current active tree before switching so no changes are ever lost
      await flushActiveTreeNow();

      const target = await getSavedTreeByIdFromDb(treeId);
      if (!target) {
        addToast('Nie znaleziono wybranego drzewa.', 'error');
        return false;
      }

      const normalized = normalizeTreeState(target.data);
      suppressNextAutosaveRef.current = true;
      setPeople(normalized.people);
      setRelationships(normalized.relationships);
      setSettings(normalized.settings);
      setActiveTreeId(target.id);
      setActiveTreeName(target.name);
      await setActiveTreeIdInDb(target.id);
      await refreshSavedTreesSummaries();
      addToast(`Przełączono na drzewo: ${target.name}`, 'info');
      return true;
    },
    [activeTreeId, flushActiveTreeNow, refreshSavedTreesSummaries, addToast]
  );

  const saveTreeAs = useCallback(
    async (newName: string, alsoDownloadJson = false): Promise<SavedTreeRecord | null> => {
      const cleanedName = newName.trim();
      if (!cleanedName) {
        addToast('Podaj nazwę dla zapisywanego drzewa.', 'error');
        return null;
      }

      // First persist any pending changes to the previous active tree
      await flushActiveTreeNow();

      const snapshot: FamilyTreeState = {
        people: people.map((p) => ({
          ...p,
          position: { ...p.position },
          photos: p.photos ? p.photos.map((ph) => ({ ...ph })) : undefined,
        })),
        relationships: relationships.map((r) => ({ ...r })),
        settings: { ...settings },
      };

      const newRecord: SavedTreeRecord = {
        id: generateId('tree'),
        name: cleanedName,
        updatedAt: Date.now(),
        data: snapshot,
      };

      await putSavedTreeToDb(newRecord);
      await setActiveTreeIdInDb(newRecord.id);

      suppressNextAutosaveRef.current = true;
      setActiveTreeId(newRecord.id);
      setActiveTreeName(newRecord.name);
      await refreshSavedTreesSummaries();

      if (alsoDownloadJson) {
        triggerJsonDownload(newRecord.name, snapshot);
        addToast(`Zapisano i pobrano drzewo: ${newRecord.name}`, 'success');
      } else {
        addToast(`Zapisano drzewo jako: ${newRecord.name}`, 'success');
      }
      return newRecord;
    },
    [people, relationships, settings, flushActiveTreeNow, refreshSavedTreesSummaries, addToast]
  );

  const createNewEmptyTree = useCallback(
    async (name: string): Promise<SavedTreeRecord | null> => {
      const cleanedName = name.trim() || 'Nowe drzewo';
      await flushActiveTreeNow();

      const emptyData: FamilyTreeState = {
        people: [],
        relationships: [],
        settings: { ...settings },
      };

      const newRecord: SavedTreeRecord = {
        id: generateId('tree'),
        name: cleanedName,
        updatedAt: Date.now(),
        data: emptyData,
      };

      await putSavedTreeToDb(newRecord);
      await setActiveTreeIdInDb(newRecord.id);

      suppressNextAutosaveRef.current = true;
      setPeople([]);
      setRelationships([]);
      setActiveTreeId(newRecord.id);
      setActiveTreeName(newRecord.name);
      await refreshSavedTreesSummaries();
      addToast(`Utworzono nowe puste drzewo: ${newRecord.name}`, 'success');
      return newRecord;
    },
    [settings, flushActiveTreeNow, refreshSavedTreesSummaries, addToast]
  );

  const renameSavedTree = useCallback(
    async (treeId: string, newName: string) => {
      const cleaned = newName.trim();
      if (!cleaned) {
        addToast('Nazwa drzewa nie może być pusta.', 'error');
        return;
      }

      if (treeId === activeTreeId) {
        setActiveTreeName(cleaned);
        await flushActiveTreeNow({ id: treeId, name: cleaned });
      } else {
        const record = await getSavedTreeByIdFromDb(treeId);
        if (!record) return;
        await putSavedTreeToDb({ ...record, name: cleaned, updatedAt: Date.now() });
        await refreshSavedTreesSummaries();
      }
      addToast(`Zmieniono nazwę drzewa na: ${cleaned}`, 'success');
    },
    [activeTreeId, flushActiveTreeNow, refreshSavedTreesSummaries, addToast]
  );

  const deleteSavedTree = useCallback(
    async (treeId: string): Promise<boolean> => {
      const target = savedTrees.find((t) => t.id === treeId);
      await deleteSavedTreeFromDb(treeId);

      const remaining = await getAllSavedTreesFromDb();
      if (remaining.length === 0) {
        // Ensure at least one active tree exists
        const fallback: SavedTreeRecord = {
          id: generateId('tree'),
          name: DEFAULT_TREE_NAME,
          updatedAt: Date.now(),
          data: { people: [], relationships: [], settings: { ...settings } },
        };
        await putSavedTreeToDb(fallback);
        await setActiveTreeIdInDb(fallback.id);
        suppressNextAutosaveRef.current = true;
        setPeople([]);
        setRelationships([]);
        setActiveTreeId(fallback.id);
        setActiveTreeName(fallback.name);
        setSavedTrees([toSummary(fallback)]);
      } else if (treeId === activeTreeId) {
        const nextTree = remaining[0];
        const normalized = normalizeTreeState(nextTree.data);
        await setActiveTreeIdInDb(nextTree.id);
        suppressNextAutosaveRef.current = true;
        setPeople(normalized.people);
        setRelationships(normalized.relationships);
        setSettings(normalized.settings);
        setActiveTreeId(nextTree.id);
        setActiveTreeName(nextTree.name);
        setSavedTrees(remaining.map(toSummary));
      } else {
        setSavedTrees(remaining.map(toSummary));
      }

      if (target) {
        addToast(`Usunięto drzewo: ${target.name}`, 'info');
      }
      return treeId === activeTreeId;
    },
    [savedTrees, activeTreeId, settings, addToast]
  );

  const exportSavedTreeJson = useCallback(
    async (treeId?: string) => {
      const idToExport = treeId ?? activeTreeId;
      if (!idToExport || idToExport === activeTreeId) {
        triggerJsonDownload(activeTreeName, { people, relationships, settings });
        addToast(`Pobrano plik JSON: ${slugifyFilename(activeTreeName)}.json`, 'success');
        return;
      }

      const record = await getSavedTreeByIdFromDb(idToExport);
      if (!record) {
        addToast('Nie udało się odczytać wybranego drzewa.', 'error');
        return;
      }
      triggerJsonDownload(record.name, record.data);
      addToast(`Pobrano plik JSON: ${slugifyFilename(record.name)}.json`, 'success');
    },
    [activeTreeId, activeTreeName, people, relationships, settings, addToast]
  );

  const importJsonAsNewTree = useCallback(
    async (file: File): Promise<SavedTreeRecord | null> => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as Partial<FamilyTreeExport>;

        if (!parsed || !Array.isArray(parsed.people) || !Array.isArray(parsed.relationships)) {
          addToast('Nieprawidłowy format pliku JSON.', 'error');
          return null;
        }

        // Flush current active tree before adding & opening the imported one
        await flushActiveTreeNow();

        const validPeople: Person[] = parsed.people
          .filter((p) => p && typeof p.id === 'string' && typeof p.fullName === 'string')
          .map((p, idx) =>
            normalizePersonPhotos({
              ...(p as Person & { photo?: string }),
              id: p.id,
              fullName: p.fullName.trim() || 'Bez imienia',
              maidenName:
                typeof p.maidenName === 'string' && p.maidenName.trim()
                  ? p.maidenName.trim()
                  : undefined,
              gender: p.gender ?? 'unspecified',
              colorTag: p.colorTag ?? 'default',
              birthDate: p.birthDate,
              deathDate: p.deathDate,
              bio: p.bio,
              position:
                p.position && typeof p.position.x === 'number' && typeof p.position.y === 'number'
                  ? p.position
                  : { x: idx * 260, y: 100 },
              createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
              updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
            })
          );

        const validIds = new Set(validPeople.map((p) => p.id));
        const validRels: Relationship[] = parsed.relationships
          .filter(
            (r) =>
              r &&
              typeof r.id === 'string' &&
              (r.type === 'parent-child' || r.type === 'partner') &&
              validIds.has(r.sourceId) &&
              validIds.has(r.targetId) &&
              r.sourceId !== r.targetId
          )
          .map((r) => ({
            id: r.id,
            type: r.type,
            subtype: r.type === 'parent-child' ? (r.subtype ?? 'biological') : undefined,
            marriageDate:
              r.type === 'partner' && typeof r.marriageDate === 'string' && r.marriageDate.trim()
                ? r.marriageDate.trim()
                : undefined,
            sourceId: r.sourceId,
            targetId: r.targetId,
          }));

        const mergedSettings: TreeSettings = {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings ?? {}),
          backgroundTemplate: normalizeBackgroundTemplate(
            parsed.settings?.backgroundTemplate ?? DEFAULT_SETTINGS.backgroundTemplate
          ),
        };

        // Derive clean name from filename without .json extension (or embedded name)
        const baseName =
          file.name.replace(/\.json$/i, '').trim() ||
          (typeof parsed.name === 'string' && parsed.name.trim()) ||
          'Zaimportowane drzewo';

        const existingNames = new Set(savedTrees.map((t) => t.name.toLowerCase()));
        let uniqueName = baseName;
        let suffix = 2;
        while (existingNames.has(uniqueName.toLowerCase())) {
          uniqueName = `${baseName} (${suffix++})`;
        }

        const importedRecord: SavedTreeRecord = {
          id: generateId('tree'),
          name: uniqueName,
          updatedAt: Date.now(),
          data: {
            people: validPeople,
            relationships: validRels,
            settings: mergedSettings,
          },
        };

        await putSavedTreeToDb(importedRecord);
        await setActiveTreeIdInDb(importedRecord.id);

        suppressNextAutosaveRef.current = true;
        setPeople(validPeople);
        setRelationships(validRels);
        setSettings(mergedSettings);
        setActiveTreeId(importedRecord.id);
        setActiveTreeName(importedRecord.name);
        await refreshSavedTreesSummaries();

        addToast(
          `Zaimportowano jako nowe drzewo „${importedRecord.name}” (${validPeople.length} osób).`,
          'success'
        );
        return importedRecord;
      } catch {
        addToast('Nie udało się odczytać pliku JSON. Sprawdź poprawność pliku.', 'error');
        return null;
      }
    },
    [savedTrees, flushActiveTreeNow, refreshSavedTreesSummaries, addToast]
  );

  // Keep summaries sorted by most recently updated
  const sortedSavedTrees = useMemo(
    () => [...savedTrees].sort((a, b) => b.updatedAt - a.updatedAt),
    [savedTrees]
  );

  return {
    people,
    relationships,
    settings,
    savedTrees: sortedSavedTrees,
    activeTreeId,
    activeTreeName,
    isLoaded,
    toasts,
    addToast,
    dismissToast,
    addPerson,
    updatePerson,
    updatePersonPhotos,
    deletePerson,
    updatePersonPosition,
    addRelationship,
    addPersonWithRelation,
    removeRelationship,
    removeRelationships,
    toggleParentChildSubtype,
    updateRelationshipMarriageDate,
    runAutoLayout,
    updateSettings,
    clearTree,
    loadSampleTree,
    switchTree,
    saveTreeAs,
    createNewEmptyTree,
    renameSavedTree,
    deleteSavedTree,
    exportSavedTreeJson,
    importJsonAsNewTree,
  };
}
