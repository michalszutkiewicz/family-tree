import type { Person, Relationship } from '../../types/family';
import { extractYear } from '../dates';
import {
  DUMMY_WIDTH,
  getUnitHeight,
  getUnitWidth,
  type GenealogyGraph,
  type LayeredFamilyGraph,
  type LayoutUnit,
} from './types';

export function getNumericBirthYear(person: Person): number | null {
  const yearStr = extractYear(person.birthDate);
  if (!yearStr) return null;
  const num = Number(yearStr);
  return Number.isFinite(num) ? num : null;
}

/**
 * STEP 1: Genealogy Data Analysis
 * Parses all people and relationships into fast lookups for parents, partners/spouses,
 * biological & adoptive children, and sibling groups.
 */
export function analyzeGenealogyGraph(
  people: Person[],
  relationships: Relationship[]
): GenealogyGraph {
  const personById = new Map<string, Person>(people.map((p) => [p.id, p]));
  const partnerAdj = new Map<string, Set<string>>();
  const childrenOfPerson = new Map<string, string[]>();
  const parentsOfPerson = new Map<string, string[]>();
  const siblingsOfPerson = new Map<string, Set<string>>();

  for (const p of people) {
    partnerAdj.set(p.id, new Set());
    childrenOfPerson.set(p.id, []);
    parentsOfPerson.set(p.id, []);
    siblingsOfPerson.set(p.id, new Set());
  }

  for (const rel of relationships) {
    if (!personById.has(rel.sourceId) || !personById.has(rel.targetId)) continue;
    if (rel.sourceId === rel.targetId) continue;

    if (rel.type === 'partner') {
      partnerAdj.get(rel.sourceId)!.add(rel.targetId);
      partnerAdj.get(rel.targetId)!.add(rel.sourceId);
    } else if (rel.type === 'parent-child') {
      const children = childrenOfPerson.get(rel.sourceId)!;
      if (!children.includes(rel.targetId)) children.push(rel.targetId);

      const parents = parentsOfPerson.get(rel.targetId)!;
      if (!parents.includes(rel.sourceId)) parents.push(rel.sourceId);
    }
  }

  // Derive sibling sets (people sharing at least one parent)
  for (const children of childrenOfPerson.values()) {
    if (children.length < 2) continue;
    for (let i = 0; i < children.length; i++) {
      for (let j = i + 1; j < children.length; j++) {
        siblingsOfPerson.get(children[i])!.add(children[j]);
        siblingsOfPerson.get(children[j])!.add(children[i]);
      }
    }
  }

  return {
    people,
    relationships,
    personById,
    partnerAdj,
    childrenOfPerson,
    parentsOfPerson,
    siblingsOfPerson,
  };
}

/**
 * Builds indivisible Family Units (Virtual Pair Units) for partners on the same rank,
 * links parents -> children, and inserts Sugiyama dummy nodes for edges spanning > 1 layer.
 */
export function buildLayeredFamilyUnits(
  graph: GenealogyGraph,
  personRank: Map<string, number>,
  measuredDimensions?: Record<string, { width: number; height: number }>
): LayeredFamilyGraph {
  const { people, relationships, personById, partnerAdj } = graph;
  const maxRank = Math.max(0, ...Array.from(personRank.values()));

  const visited = new Set<string>();
  const unitById = new Map<string, LayoutUnit>();
  const personToUnitId = new Map<string, string>();
  let unitCounter = 0;

  // Group married/partnered people who share the same layer into indivisible Virtual Pair Units
  for (const p of people) {
    if (visited.has(p.id)) continue;
    const rank = personRank.get(p.id) ?? 0;
    const members: string[] = [];
    const queue = [p.id];
    visited.add(p.id);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      members.push(curr);
      for (const nb of partnerAdj.get(curr) ?? []) {
        if (!visited.has(nb) && (personRank.get(nb) ?? 0) === rank) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }

    members.sort((a, b) => {
      const pa = personById.get(a)!;
      const pb = personById.get(b)!;
      const ya = getNumericBirthYear(pa) ?? 9999;
      const yb = getNumericBirthYear(pb) ?? 9999;
      if (ya !== yb) return ya - yb;
      return pa.createdAt - pb.createdAt;
    });

    const unitId = `fu_${unitCounter++}`;
    const years = members
      .map((m) => getNumericBirthYear(personById.get(m)!))
      .filter((y): y is number => y !== null);
    const stableOrder =
      years.length > 0
        ? years.reduce((a, b) => a + b, 0) / years.length
        : personById.get(members[0])!.createdAt;

    const unit: LayoutUnit = {
      id: unitId,
      isDummy: false,
      members,
      rank,
      width: getUnitWidth(members, measuredDimensions),
      height: getUnitHeight(members, measuredDimensions),
      x: 0,
      lowerNeighbors: [],
      upperNeighbors: [],
      realParentUnitIds: [],
      realChildUnitIds: [],
      stableOrder,
    };

    unitById.set(unitId, unit);
    for (const m of members) {
      personToUnitId.set(m, unitId);
    }
  }

  // Track each person's parent Family Unit(s) and create proper layered edges with dummy nodes
  const personParentUnits = new Map<string, Set<string>>();
  for (const p of people) {
    personParentUnits.set(p.id, new Set());
  }

  const seenUnitEdge = new Set<string>();
  let dummyCounter = 0;

  const linkAdjacent = (lowerId: string, upperId: string) => {
    const low = unitById.get(lowerId)!;
    const high = unitById.get(upperId)!;
    if (!low.upperNeighbors.includes(upperId)) low.upperNeighbors.push(upperId);
    if (!high.lowerNeighbors.includes(lowerId)) high.lowerNeighbors.push(lowerId);
  };

  for (const rel of relationships) {
    if (rel.type !== 'parent-child') continue;
    const pUnitId = personToUnitId.get(rel.sourceId);
    const cUnitId = personToUnitId.get(rel.targetId);
    if (!pUnitId || !cUnitId || pUnitId === cUnitId) continue;

    personParentUnits.get(rel.targetId)?.add(pUnitId);

    const pUnit = unitById.get(pUnitId)!;
    const cUnit = unitById.get(cUnitId)!;
    if (pUnit.rank >= cUnit.rank) continue;

    const edgeKey = `${pUnitId}->${cUnitId}`;
    if (seenUnitEdge.has(edgeKey)) continue;
    seenUnitEdge.add(edgeKey);

    pUnit.realChildUnitIds.push(cUnitId);
    cUnit.realParentUnitIds.push(pUnitId);

    // Insert Sugiyama dummy nodes for edges spanning more than 1 generation
    let prevId = pUnitId;
    for (let r = pUnit.rank + 1; r < cUnit.rank; r++) {
      const dummyId = `dummy_${dummyCounter++}`;
      const dummyUnit: LayoutUnit = {
        id: dummyId,
        isDummy: true,
        members: [],
        rank: r,
        width: DUMMY_WIDTH,
        height: 0,
        x: 0,
        lowerNeighbors: [],
        upperNeighbors: [],
        realParentUnitIds: [],
        realChildUnitIds: [],
        stableOrder: (pUnit.stableOrder + cUnit.stableOrder) / 2,
      };
      unitById.set(dummyId, dummyUnit);
      linkAdjacent(prevId, dummyId);
      prevId = dummyId;
    }
    linkAdjacent(prevId, cUnitId);
  }

  // Group into layers (0 = oldest/bottom -> maxRank = youngest/top)
  const layers: LayoutUnit[][] = Array.from({ length: maxRank + 1 }, () => []);
  for (const unit of unitById.values()) {
    layers[unit.rank].push(unit);
  }

  return {
    maxRank,
    layers,
    unitById,
    personToUnitId,
    personParentUnits,
    personRank,
  };
}
