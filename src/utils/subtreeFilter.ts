import type { Person, Relationship } from '../types/family';

export interface SubtreeFilterResult {
  people: Person[];
  relationships: Relationship[];
  includedIds: Set<string>;
}

export interface BranchOption {
  id: string;
  rootPersonIds: string[];
  label: string;
  isPair: boolean;
  descendantCount: number;
}

/**
 * Filters the family graph down to a specific starting pair (or single person) and all of
 * their descendants (children, grandchildren, ...) plus all partners/spouses of those descendants.
 * Ancestors of the starting pair, in-laws' parents, and unrelated branches are excluded.
 */
export function filterSubtreeFromRoot(
  rootPersonIds: string[],
  people: Person[],
  relationships: Relationship[]
): SubtreeFilterResult {
  const personIds = new Set(people.map((p) => p.id));
  const validRoots = rootPersonIds.filter((id) => personIds.has(id));

  if (validRoots.length === 0) {
    return {
      people,
      relationships,
      includedIds: personIds,
    };
  }

  // Adjacency lookups
  const childrenOf = new Map<string, string[]>();
  const partnersOf = new Map<string, string[]>();

  for (const rel of relationships) {
    if (!personIds.has(rel.sourceId) || !personIds.has(rel.targetId)) continue;
    if (rel.type === 'parent-child') {
      const list = childrenOf.get(rel.sourceId) ?? [];
      list.push(rel.targetId);
      childrenOf.set(rel.sourceId, list);
    } else if (rel.type === 'partner') {
      const a = partnersOf.get(rel.sourceId) ?? [];
      a.push(rel.targetId);
      partnersOf.set(rel.sourceId, a);

      const b = partnersOf.get(rel.targetId) ?? [];
      b.push(rel.sourceId);
      partnersOf.set(rel.targetId, b);
    }
  }

  const includedIds = new Set<string>(validRoots);
  const visitedDescendants = new Set<string>(validRoots);
  const queue: string[] = [...validRoots];

  while (queue.length > 0) {
    const currId = queue.shift()!;
    const children = childrenOf.get(currId) ?? [];

    for (const childId of children) {
      includedIds.add(childId);

      // Include all partners/spouses of each descendant
      for (const spouseId of partnersOf.get(childId) ?? []) {
        includedIds.add(spouseId);
      }

      if (!visitedDescendants.has(childId)) {
        visitedDescendants.add(childId);
        queue.push(childId);
      }
    }
  }

  const filteredPeople = people.filter((p) => includedIds.has(p.id));
  const filteredRelationships = relationships.filter(
    (r) => includedIds.has(r.sourceId) && includedIds.has(r.targetId)
  );

  return {
    people: filteredPeople,
    relationships: filteredRelationships,
    includedIds,
  };
}

/**
 * Formats a concise human-readable label for a root pair or single person
 * (e.g. "Jan i Maria Kowalscy" / "Anna i Piotr Nowak").
 */
export function formatRootLabel(rootPersonIds: string[], people: Person[]): string {
  const byId = new Map(people.map((p) => [p.id, p]));
  const matched = rootPersonIds
    .map((id) => byId.get(id))
    .filter((p): p is Person => Boolean(p));

  if (matched.length === 0) return '';
  if (matched.length === 1) return matched[0].fullName;

  const [a, b] = matched;
  const partsA = a.fullName.trim().split(/\s+/);
  const partsB = b.fullName.trim().split(/\s+/);
  const lastA = partsA.length > 1 ? partsA[partsA.length - 1] : '';
  const lastB = partsB.length > 1 ? partsB[partsB.length - 1] : '';

  if (lastA && lastB && lastA.toLowerCase() === lastB.toLowerCase()) {
    const firstA = partsA.slice(0, -1).join(' ');
    const firstB = partsB.slice(0, -1).join(' ');
    return `${firstA} i ${firstB} ${lastA}`;
  }

  return `${a.fullName} i ${b.fullName}`;
}

/**
 * Builds the list of selectable starting pairs & single people for the Toolbar "Filtr widoku" dropdown.
 */
export function buildBranchOptions(
  people: Person[],
  relationships: Relationship[]
): { pairs: BranchOption[]; singles: BranchOption[] } {
  const byId = new Map(people.map((p) => [p.id, p]));
  const pairs: BranchOption[] = [];
  const seenPairs = new Set<string>();
  const pairedPersonIds = new Set<string>();

  for (const rel of relationships) {
    if (rel.type !== 'partner') continue;
    if (!byId.has(rel.sourceId) || !byId.has(rel.targetId)) continue;
    const key =
      rel.sourceId < rel.targetId
        ? `${rel.sourceId}::${rel.targetId}`
        : `${rel.targetId}::${rel.sourceId}`;
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);

    pairedPersonIds.add(rel.sourceId);
    pairedPersonIds.add(rel.targetId);

    const a = byId.get(rel.sourceId)!;
    const b = byId.get(rel.targetId)!;
    const orderedIds = a.position.x <= b.position.x ? [a.id, b.id] : [b.id, a.id];
    const filtered = filterSubtreeFromRoot(orderedIds, people, relationships);

    pairs.push({
      id: `pair:${key}`,
      rootPersonIds: orderedIds,
      label: formatRootLabel(orderedIds, people),
      isPair: true,
      descendantCount: filtered.people.length,
    });
  }

  pairs.sort((a, b) => b.descendantCount - a.descendantCount || a.label.localeCompare(b.label, 'pl'));

  const singles: BranchOption[] = people
    .filter((p) => !pairedPersonIds.has(p.id))
    .map((p) => {
      const filtered = filterSubtreeFromRoot([p.id], people, relationships);
      return {
        id: `single:${p.id}`,
        rootPersonIds: [p.id],
        label: p.fullName,
        isPair: false,
        descendantCount: filtered.people.length,
      };
    })
    .sort((a, b) => b.descendantCount - a.descendantCount || a.label.localeCompare(b.label, 'pl'));

  return { pairs, singles };
}
