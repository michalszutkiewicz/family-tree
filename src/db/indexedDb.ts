import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { FamilyTreeState, SavedTreeRecord } from '../types/family';

interface FamilyTreeDB extends DBSchema {
  /** Legacy v1 single-tree store (retained for seamless migration) */
  state: {
    key: string;
    value: FamilyTreeState;
  };
  /** v2 multi-tree projects store */
  savedTrees: {
    key: string;
    value: SavedTreeRecord;
  };
  /** App metadata (e.g., activeTreeId) */
  meta: {
    key: string;
    value: string;
  };
}

const DB_NAME = 'drzewo-genealogiczne-db';
const DB_VERSION = 2;
const LEGACY_STORE = 'state';
const LEGACY_STATE_KEY = 'current-tree';
const TREES_STORE = 'savedTrees';
const META_STORE = 'meta';
const ACTIVE_TREE_KEY = 'activeTreeId';

let dbPromise: Promise<IDBPDatabase<FamilyTreeDB>> | null = null;

function getDb(): Promise<IDBPDatabase<FamilyTreeDB>> {
  if (!dbPromise) {
    dbPromise = openDB<FamilyTreeDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(LEGACY_STORE)) {
          db.createObjectStore(LEGACY_STORE);
        }
        if (!db.objectStoreNames.contains(TREES_STORE)) {
          db.createObjectStore(TREES_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE);
        }
      },
    });
  }
  return dbPromise;
}

export async function loadLegacyTreeFromDb(): Promise<FamilyTreeState | null> {
  try {
    const db = await getDb();
    const record = await db.get(LEGACY_STORE, LEGACY_STATE_KEY);
    return record ?? null;
  } catch (err) {
    console.error('Błąd odczytu starszej bazy IndexedDB:', err);
    return null;
  }
}

export async function getAllSavedTreesFromDb(): Promise<SavedTreeRecord[]> {
  try {
    const db = await getDb();
    const records = await db.getAll(TREES_STORE);
    return records.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    console.error('Błąd odczytu listy drzew z IndexedDB:', err);
    return [];
  }
}

export async function getSavedTreeByIdFromDb(id: string): Promise<SavedTreeRecord | null> {
  try {
    const db = await getDb();
    const record = await db.get(TREES_STORE, id);
    return record ?? null;
  } catch (err) {
    console.error('Błąd odczytu drzewa z IndexedDB:', err);
    return null;
  }
}

export async function putSavedTreeToDb(record: SavedTreeRecord): Promise<void> {
  try {
    const db = await getDb();
    await db.put(TREES_STORE, record);
  } catch (err) {
    console.error('Błąd zapisu drzewa do IndexedDB:', err);
  }
}

export async function deleteSavedTreeFromDb(id: string): Promise<void> {
  try {
    const db = await getDb();
    await db.delete(TREES_STORE, id);
  } catch (err) {
    console.error('Błąd usuwania drzewa z IndexedDB:', err);
  }
}

export async function getActiveTreeIdFromDb(): Promise<string | null> {
  try {
    const db = await getDb();
    const id = await db.get(META_STORE, ACTIVE_TREE_KEY);
    return id ?? null;
  } catch (err) {
    console.error('Błąd odczytu aktywnego drzewa z IndexedDB:', err);
    return null;
  }
}

export async function setActiveTreeIdInDb(id: string): Promise<void> {
  try {
    const db = await getDb();
    await db.put(META_STORE, id, ACTIVE_TREE_KEY);
  } catch (err) {
    console.error('Błąd zapisu aktywnego drzewa w IndexedDB:', err);
  }
}
