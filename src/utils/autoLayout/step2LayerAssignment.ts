import { getNumericBirthYear } from './step1FamilyGraph';
import type { GenealogyGraph } from './types';

/**
 * STEP 2: Sugiyama Layer Assignment (Bottom-to-Top `BT`)
 * Assigns every person an integer generation `rank` (0 = oldest/bottom, increasing upward).
 *
 * Hard Genealogical Rules:
 * - Married/partnered people share the same layer unless explicitly separated by conflicting colors.
 * - Hard Color Rule (`groupByColor = true`): ALL people with the same non-default `colorTag`
 *   are strictly placed in the exact same layer (`rank`), guaranteeing identical Y coordinates.
 *   Vertical order of color layers is inferred from parent-child edges, falling back to
 *   average birth year when relations are absent.
 */
export function assignSugiyamaLayers(
  graph: GenealogyGraph,
  groupByColor: boolean
): Map<string, number> {
  const { people, relationships, personById, partnerAdj } = graph;
  const personToBucket = new Map<string, string>();
  const bucketMembers = new Map<string, string[]>();

  const addToBucket = (personId: string, bucketId: string) => {
    personToBucket.set(personId, bucketId);
    const list = bucketMembers.get(bucketId) ?? [];
    list.push(personId);
    bucketMembers.set(bucketId, list);
  };

  if (groupByColor) {
    // 1. Every person with a non-default colorTag joins that exact color equivalence class
    for (const p of people) {
      if (p.colorTag && p.colorTag !== 'default') {
        addToBucket(p.id, `color:${p.colorTag}`);
      }
    }

    // 2. Default-color people inherit their colored partner's bucket (keeping partner lines horizontal)
    //    or group into standard partner-component buckets
    const visitedDefault = new Set<string>();
    let defaultIdx = 0;

    for (const p of people) {
      if (personToBucket.has(p.id) || visitedDefault.has(p.id)) continue;

      const component: string[] = [];
      let inheritedColorBucket: string | null = null;
      const queue = [p.id];
      visitedDefault.add(p.id);

      while (queue.length > 0) {
        const curr = queue.shift()!;
        component.push(curr);
        for (const nb of partnerAdj.get(curr) ?? []) {
          const nbBucket = personToBucket.get(nb);
          if (nbBucket && nbBucket.startsWith('color:')) {
            if (!inheritedColorBucket) inheritedColorBucket = nbBucket;
          } else if (!visitedDefault.has(nb) && !personToBucket.has(nb)) {
            visitedDefault.add(nb);
            queue.push(nb);
          }
        }
      }

      const targetBucket = inheritedColorBucket ?? `default:${defaultIdx++}`;
      for (const mId of component) {
        addToBucket(mId, targetBucket);
      }
    }
  } else {
    // Pure relation-based partner-component buckets
    const visited = new Set<string>();
    let idx = 0;
    for (const p of people) {
      if (visited.has(p.id)) continue;
      const bucketId = `unit:${idx++}`;
      const queue = [p.id];
      visited.add(p.id);
      while (queue.length > 0) {
        const curr = queue.shift()!;
        addToBucket(curr, bucketId);
        for (const nb of partnerAdj.get(curr) ?? []) {
          if (!visited.has(nb)) {
            visited.add(nb);
            queue.push(nb);
          }
        }
      }
    }
  }

  const bucketIds = Array.from(bucketMembers.keys());

  // Average birth year per bucket (used for tie-breaking and unlinked color ordering)
  const bucketAvgBirth = new Map<string, number | null>();
  for (const [bId, memberIds] of bucketMembers.entries()) {
    const years = memberIds
      .map((id) => getNumericBirthYear(personById.get(id)!))
      .filter((y): y is number => y !== null);
    bucketAvgBirth.set(
      bId,
      years.length > 0 ? years.reduce((a, b) => a + b, 0) / years.length : null
    );
  }

  // Aggregate weighted parent -> child edges between buckets
  const edgeVotes = new Map<string, number>();
  for (const rel of relationships) {
    if (rel.type !== 'parent-child') continue;
    const bP = personToBucket.get(rel.sourceId);
    const bC = personToBucket.get(rel.targetId);
    if (!bP || !bC || bP === bC) continue;
    const key = `${bP}->${bC}`;
    edgeVotes.set(key, (edgeVotes.get(key) ?? 0) + 1);
  }

  interface WeightedEdge {
    from: string;
    to: string;
    weight: number;
  }

  const candidateEdges: WeightedEdge[] = [];
  const handledPairs = new Set<string>();

  for (const [key, fwdVotes] of edgeVotes.entries()) {
    const [from, to] = key.split('->');
    const pair = from < to ? `${from}|${to}` : `${to}|${from}`;
    if (handledPairs.has(pair)) continue;
    handledPairs.add(pair);

    const revVotes = edgeVotes.get(`${to}->${from}`) ?? 0;
    if (fwdVotes > revVotes) {
      candidateEdges.push({ from, to, weight: fwdVotes - revVotes });
    } else if (revVotes > fwdVotes) {
      candidateEdges.push({ from: to, to: from, weight: revVotes - fwdVotes });
    } else {
      const yFrom = bucketAvgBirth.get(from);
      const yTo = bucketAvgBirth.get(to);
      if (
        yFrom !== null &&
        yFrom !== undefined &&
        yTo !== null &&
        yTo !== undefined &&
        yFrom !== yTo
      ) {
        candidateEdges.push(
          yFrom < yTo ? { from, to, weight: 1 } : { from: to, to: from, weight: 1 }
        );
      }
    }
  }

  candidateEdges.sort((a, b) => b.weight - a.weight);

  const safeEdges: { from: string; to: string }[] = [];
  const canReach = (start: string, target: string, edges: { from: string; to: string }[]) => {
    const seen = new Set<string>([start]);
    const q = [start];
    while (q.length > 0) {
      const c = q.shift()!;
      if (c === target) return true;
      for (const e of edges) {
        if (e.from === c && !seen.has(e.to)) {
          seen.add(e.to);
          q.push(e.to);
        }
      }
    }
    return false;
  };

  for (const edge of candidateEdges) {
    if (!canReach(edge.to, edge.from, safeEdges)) {
      safeEdges.push({ from: edge.from, to: edge.to });
    }
  }

  // Forward longest-path layer assignment on Bucket DAG
  const bucketRank = new Map<string, number>();
  for (const bId of bucketIds) bucketRank.set(bId, 0);

  const maxIter = bucketIds.length + 2;
  for (let iter = 0; iter < maxIter; iter++) {
    let changed = false;
    for (const { from, to } of safeEdges) {
      const rf = bucketRank.get(from)!;
      const rt = bucketRank.get(to)!;
      if (rt < rf + 1) {
        bucketRank.set(to, rf + 1);
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Pull root buckets up to sit directly 1 generation beneath their lowest-ranked child
  const hasIncoming = new Set(safeEdges.map((e) => e.to));
  const outgoingByBucket = new Map<string, string[]>();
  for (const { from, to } of safeEdges) {
    const list = outgoingByBucket.get(from) ?? [];
    list.push(to);
    outgoingByBucket.set(from, list);
  }

  for (let iter = 0; iter < maxIter; iter++) {
    let changed = false;
    for (const bId of bucketIds) {
      const outs = outgoingByBucket.get(bId);
      if (!hasIncoming.has(bId) && outs && outs.length > 0) {
        const minChildRank = Math.min(...outs.map((cid) => bucketRank.get(cid)!));
        if (minChildRank - 1 > bucketRank.get(bId)!) {
          bucketRank.set(bId, minChildRank - 1);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  // Keep partnered peer buckets on the same layer whenever acyclic
  for (const rel of relationships) {
    if (rel.type !== 'partner') continue;
    const bA = personToBucket.get(rel.sourceId);
    const bB = personToBucket.get(rel.targetId);
    if (!bA || !bB || bA === bB) continue;
    if (!canReach(bA, bB, safeEdges) && !canReach(bB, bA, safeEdges)) {
      const target = Math.max(bucketRank.get(bA)!, bucketRank.get(bB)!);
      bucketRank.set(bA, target);
      bucketRank.set(bB, target);
    }
  }

  // Order unlinked color groups by average birth year (oldest bottom -> youngest top)
  if (groupByColor) {
    const linkedBuckets = new Set<string>();
    for (const e of safeEdges) {
      linkedBuckets.add(e.from);
      linkedBuckets.add(e.to);
    }
    const colorBuckets = bucketIds.filter((b) => b.startsWith('color:'));

    if (safeEdges.length === 0 && colorBuckets.length > 1) {
      const partnerBucketAdj = new Map<string, Set<string>>();
      for (const cb of colorBuckets) partnerBucketAdj.set(cb, new Set());
      for (const rel of relationships) {
        if (rel.type !== 'partner') continue;
        const bA = personToBucket.get(rel.sourceId);
        const bB = personToBucket.get(rel.targetId);
        if (bA && bB && bA !== bB && partnerBucketAdj.has(bA) && partnerBucketAdj.has(bB)) {
          partnerBucketAdj.get(bA)!.add(bB);
          partnerBucketAdj.get(bB)!.add(bA);
        }
      }

      const seenCb = new Set<string>();
      const groups: { buckets: string[]; avgYear: number }[] = [];
      for (const cb of colorBuckets) {
        if (seenCb.has(cb)) continue;
        const grp: string[] = [];
        const q = [cb];
        seenCb.add(cb);
        while (q.length > 0) {
          const c = q.shift()!;
          grp.push(c);
          for (const nb of partnerBucketAdj.get(c) ?? []) {
            if (!seenCb.has(nb)) {
              seenCb.add(nb);
              q.push(nb);
            }
          }
        }
        const years = grp
          .map((b) => bucketAvgBirth.get(b))
          .filter((y): y is number => y !== null && y !== undefined);
        const avgYear =
          years.length > 0
            ? years.reduce((a, b) => a + b, 0) / years.length
            : Number.MAX_SAFE_INTEGER;
        groups.push({ buckets: grp, avgYear });
      }

      if (groups.length > 1) {
        groups.sort((a, b) => a.avgYear - b.avgYear);
        groups.forEach((g, idx) => {
          for (const bId of g.buckets) bucketRank.set(bId, idx);
        });
      }
    } else if (safeEdges.length > 0) {
      const rankedColorAverages: { rank: number; avgYear: number }[] = [];
      for (const cb of colorBuckets) {
        if (!linkedBuckets.has(cb)) continue;
        const y = bucketAvgBirth.get(cb);
        if (y !== null && y !== undefined) {
          rankedColorAverages.push({ rank: bucketRank.get(cb)!, avgYear: y });
        }
      }
      if (rankedColorAverages.length > 0) {
        rankedColorAverages.sort((a, b) => a.avgYear - b.avgYear);
        for (const cb of colorBuckets) {
          if (linkedBuckets.has(cb)) continue;
          const y = bucketAvgBirth.get(cb);
          if (y === null || y === undefined) continue;
          let closest = rankedColorAverages[0];
          let minDiff = Math.abs(y - closest.avgYear);
          for (const cand of rankedColorAverages) {
            const d = Math.abs(y - cand.avgYear);
            if (d < minDiff) {
              minDiff = d;
              closest = cand;
            }
          }
          bucketRank.set(cb, closest.rank);
        }
      }
    }
  }

  // Normalize ranks to start at 0
  const minRank = Math.min(...Array.from(bucketRank.values()));
  const personRank = new Map<string, number>();
  for (const p of people) {
    const bId = personToBucket.get(p.id)!;
    personRank.set(p.id, bucketRank.get(bId)! - minRank);
  }
  return personRank;
}
