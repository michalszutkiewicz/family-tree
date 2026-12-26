import type { LayeredFamilyGraph, LayoutUnit } from './types';

function computeUndirectedComponents(unitById: Map<string, LayoutUnit>): Map<string, number> {
  const compMap = new Map<string, number>();
  let compId = 0;

  for (const id of unitById.keys()) {
    if (compMap.has(id)) continue;
    const queue = [id];
    compMap.set(id, compId);

    while (queue.length > 0) {
      const curr = unitById.get(queue.shift()!)!;
      for (const nbId of [...curr.lowerNeighbors, ...curr.upperNeighbors]) {
        if (!compMap.has(nbId)) {
          compMap.set(nbId, compId);
          queue.push(nbId);
        }
      }
    }
    compId++;
  }
  return compMap;
}

/**
 * Counts exact pairwise edge crossings between two adjacent layers.
 */
export function countCrossingsBetweenLayers(
  lowerLayer: LayoutUnit[],
  upperLayer: LayoutUnit[]
): number {
  const upperPos = new Map<string, number>();
  upperLayer.forEach((n, idx) => upperPos.set(n.id, idx));

  const edges: [number, number][] = [];
  lowerLayer.forEach((node, lowIdx) => {
    for (const upId of node.upperNeighbors) {
      const upIdx = upperPos.get(upId);
      if (upIdx !== undefined) {
        edges.push([lowIdx, upIdx]);
      }
    }
  });

  let crossings = 0;
  for (let i = 0; i < edges.length; i++) {
    const [u1, v1] = edges[i];
    for (let j = i + 1; j < edges.length; j++) {
      const [u2, v2] = edges[j];
      if ((u1 < u2 && v1 > v2) || (u1 > u2 && v1 < v2)) {
        crossings++;
      }
    }
  }
  return crossings;
}

function countTotalCrossings(layers: LayoutUnit[][]): number {
  let total = 0;
  for (let r = 0; r < layers.length - 1; r++) {
    total += countCrossingsBetweenLayers(layers[r], layers[r + 1]);
  }
  return total;
}

/**
 * Measures normalized horizontal edge span across all adjacent layers so equal-crossing
 * solutions strongly prefer tight, compact parent-above-child alignment (no long spans!).
 */
function computeNormalizedEdgeSpan(layers: LayoutUnit[][]): number {
  let span = 0;
  for (let r = 0; r < layers.length - 1; r++) {
    const low = layers[r];
    const high = layers[r + 1];
    if (low.length === 0 || high.length === 0) continue;

    const highPos = new Map<string, number>();
    high.forEach((n, idx) => highPos.set(n.id, high.length > 1 ? idx / (high.length - 1) : 0.5));

    low.forEach((n, idx) => {
      const lowNorm = low.length > 1 ? idx / (low.length - 1) : 0.5;
      for (const upId of n.upperNeighbors) {
        const upNorm = highPos.get(upId);
        if (upNorm !== undefined) {
          const diff = lowNorm - upNorm;
          span += diff * diff;
        }
      }
    });
  }
  return span;
}

function computeBarycenterMedian(positions: number[]): number {
  const sorted = [...positions].sort((a, b) => a - b);
  const barycenter = sorted.reduce((acc, v) => acc + v, 0) / sorted.length;
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return barycenter * 0.72 + median * 0.28;
}

/**
 * Generates a DFS-based initial layer ordering (either starting from bottom roots upward,
 * or from top leaves downward) so multi-start crossing reduction escapes local minima.
 */
function buildDfsInitialOrder(
  layers: LayoutUnit[][],
  unitById: Map<string, LayoutUnit>,
  direction: 'bottom-up' | 'top-down'
): LayoutUnit[][] {
  const visited = new Set<string>();
  const visitRank = new Map<string, number>();
  let timer = 0;

  const dfs = (id: string) => {
    if (visited.has(id)) return;
    visited.add(id);
    visitRank.set(id, timer++);
    const node = unitById.get(id)!;
    const primary = direction === 'bottom-up' ? node.upperNeighbors : node.lowerNeighbors;
    const secondary = direction === 'bottom-up' ? node.lowerNeighbors : node.upperNeighbors;
    for (const nb of primary) dfs(nb);
    for (const nb of secondary) dfs(nb);
  };

  if (direction === 'bottom-up') {
    for (let r = 0; r < layers.length; r++) {
      const sorted = [...layers[r]].sort(
        (a, b) => b.upperNeighbors.length - a.upperNeighbors.length || a.stableOrder - b.stableOrder
      );
      for (const node of sorted) dfs(node.id);
    }
  } else {
    for (let r = layers.length - 1; r >= 0; r--) {
      const sorted = [...layers[r]].sort(
        (a, b) => b.lowerNeighbors.length - a.lowerNeighbors.length || a.stableOrder - b.stableOrder
      );
      for (const node of sorted) dfs(node.id);
    }
  }

  return layers.map((layer) =>
    [...layer].sort((a, b) => (visitRank.get(a.id) ?? 0) - (visitRank.get(b.id) ?? 0))
  );
}

/**
 * STEP 3: Multi-Start Crossing Reduction (Barycenter / Median + Adjacent & Family-Block Swaps)
 * - Runs crossing reduction from 3 complementary starting permutations (component+birth,
 *   bottom-up DFS, top-down DFS) to escape local minima on complex multi-family trees.
 * - Keeps sibling blocks contiguous and tests swapping whole sibling blocks to eliminate
 *   cross-family X-crossings.
 * - Orients partners inside Virtual Pair Units so marriage bridges face their own parents
 *   and in-law spouses stand on the OUTER edge of their sibling block.
 */
export function reduceCrossings(
  layered: LayeredFamilyGraph,
  sweeps = 8
): LayoutUnit[][] {
  const { layers, unitById, personParentUnits } = layered;
  const compIdByUnit = computeUndirectedComponents(unitById);

  const startComponentOrder = layers.map((layer) =>
    [...layer].sort((a, b) => {
      const ca = compIdByUnit.get(a.id) ?? 0;
      const cb = compIdByUnit.get(b.id) ?? 0;
      if (ca !== cb) return ca - cb;
      if (a.stableOrder !== b.stableOrder) return a.stableOrder - b.stableOrder;
      return a.id.localeCompare(b.id);
    })
  );

  const startBottomUpDfs = buildDfsInitialOrder(layers, unitById, 'bottom-up');
  const startTopDownDfs = buildDfsInitialOrder(layers, unitById, 'top-down');

  const candidates = [startComponentOrder, startBottomUpDfs, startTopDownDfs];

  let globalBest: LayoutUnit[][] = startComponentOrder.map((l) => [...l]);
  let globalBestCrossings = Infinity;
  let globalBestSpan = Infinity;

  const isBetter = (crossings: number, span: number, refCrossings: number, refSpan: number) => {
    if (crossings !== refCrossings) return crossings < refCrossings;
    return span < refSpan - 1e-6;
  };

  for (const seed of candidates) {
    const solved = runCrossingSweeps(seed, sweeps);
    const c = countTotalCrossings(solved);
    const s = computeNormalizedEdgeSpan(solved);
    if (isBetter(c, s, globalBestCrossings, globalBestSpan)) {
      globalBestCrossings = c;
      globalBestSpan = s;
      globalBest = solved;
    }
  }

  // Final spouse orientation inside Virtual Pair Units
  orientSpousesInUnits(globalBest, personParentUnits);

  return globalBest;
}

function runCrossingSweeps(initialLayers: LayoutUnit[][], sweeps: number): LayoutUnit[][] {
  const working: LayoutUnit[][] = initialLayers.map((l) => [...l]);
  let best: LayoutUnit[][] = working.map((l) => [...l]);
  let bestCrossings = countTotalCrossings(working);
  let bestSpan = computeNormalizedEdgeSpan(working);

  const snapshotIfBetter = () => {
    const c = countTotalCrossings(working);
    const s = computeNormalizedEdgeSpan(working);
    if (c < bestCrossings || (c === bestCrossings && s < bestSpan - 1e-6)) {
      bestCrossings = c;
      bestSpan = s;
      best = working.map((l) => [...l]);
    }
  };

  const reorderLayer = (layerIdx: number, refIdx: number, isUpward: boolean) => {
    const layer = working[layerIdx];
    const refLayer = working[refIdx];
    if (layer.length <= 1 || refLayer.length === 0) return;

    const refPos = new Map<string, number>();
    refLayer.forEach((n, idx) => refPos.set(n.id, idx));

    const bridgeLeftOfParent = new Set<string>();
    const bridgeRightOfParent = new Set<string>();
    if (isUpward) {
      for (const node of layer) {
        if (!node.isDummy && node.lowerNeighbors.length >= 2) {
          const sortedLow = [...node.lowerNeighbors].sort(
            (a, b) => (refPos.get(a) ?? 0) - (refPos.get(b) ?? 0)
          );
          bridgeRightOfParent.add(sortedLow[0]);
          bridgeLeftOfParent.add(sortedLow[sortedLow.length - 1]);
        }
      }
    }

    const currPos = new Map<string, number>();
    layer.forEach((n, idx) => currPos.set(n.id, idx));

    const scoreById = new Map<string, number>();
    for (const node of layer) {
      const neighbors = isUpward ? node.lowerNeighbors : node.upperNeighbors;
      const positions = neighbors
        .map((id) => refPos.get(id))
        .filter((pos): pos is number => pos !== undefined);

      if (positions.length === 0) {
        scoreById.set(node.id, currPos.get(node.id) ?? 0);
        continue;
      }

      let score = computeBarycenterMedian(positions);

      // Keep single-parent siblings clustered on the non-bridge side of their parent
      if (isUpward && !node.isDummy && neighbors.length === 1) {
        const pId = neighbors[0];
        if (bridgeRightOfParent.has(pId) && !bridgeLeftOfParent.has(pId)) {
          score -= 0.18;
        } else if (bridgeLeftOfParent.has(pId) && !bridgeRightOfParent.has(pId)) {
          score += 0.18;
        }
      }

      scoreById.set(node.id, score);
    }

    layer.sort((a, b) => {
      const sa = scoreById.get(a.id) ?? 0;
      const sb = scoreById.get(b.id) ?? 0;
      if (Math.abs(sa - sb) > 1e-6) return sa - sb;
      return (currPos.get(a.id) ?? 0) - (currPos.get(b.id) ?? 0);
    });

    // Adjacent single-unit transpose refinement
    const layerCrossingCost = () =>
      (layerIdx > 0 ? countCrossingsBetweenLayers(working[layerIdx - 1], layer) : 0) +
      (layerIdx < working.length - 1
        ? countCrossingsBetweenLayers(layer, working[layerIdx + 1])
        : 0);

    let improved = true;
    let guard = 0;
    while (improved && guard < 16) {
      improved = false;
      guard++;
      for (let i = 0; i < layer.length - 1; i++) {
        const a = layer[i];
        const b = layer[i + 1];
        const before = layerCrossingCost();

        layer[i] = b;
        layer[i + 1] = a;
        const after = layerCrossingCost();

        if (after < before) {
          improved = true;
        } else {
          layer[i] = a;
          layer[i + 1] = b;
        }
      }
    }

    // Contiguous sibling-block swap refinement (escapes multi-unit family X-crossing local minima!)
    const blocks: LayoutUnit[][] = [];
    for (const node of layer) {
      const key =
        !node.isDummy && node.realParentUnitIds.length === 1
          ? `p:${node.realParentUnitIds[0]}`
          : `u:${node.id}`;
      const lastBlock = blocks[blocks.length - 1];
      const lastKey =
        lastBlock && !lastBlock[0].isDummy && lastBlock[0].realParentUnitIds.length === 1
          ? `p:${lastBlock[0].realParentUnitIds[0]}`
          : lastBlock
            ? `u:${lastBlock[0].id}`
            : null;
      if (lastBlock && lastKey === key) {
        lastBlock.push(node);
      } else {
        blocks.push([node]);
      }
    }

    if (blocks.length > 1) {
      let blockImproved = true;
      let blockGuard = 0;
      while (blockImproved && blockGuard < 8) {
        blockImproved = false;
        blockGuard++;
        for (let i = 0; i < blocks.length - 1; i++) {
          const before = layerCrossingCost();
          const tmp = blocks[i];
          blocks[i] = blocks[i + 1];
          blocks[i + 1] = tmp;

          // Apply swapped blocks into layer
          const flattened = blocks.flat();
          for (let k = 0; k < flattened.length; k++) layer[k] = flattened[k];

          const after = layerCrossingCost();
          if (after < before) {
            blockImproved = true;
          } else {
            // Revert
            blocks[i + 1] = blocks[i];
            blocks[i] = tmp;
            const reverted = blocks.flat();
            for (let k = 0; k < reverted.length; k++) layer[k] = reverted[k];
          }
        }
      }
    }
  };

  for (let sweep = 0; sweep < sweeps; sweep++) {
    for (let r = 1; r < working.length; r++) {
      reorderLayer(r, r - 1, true);
    }
    snapshotIfBetter();

    for (let r = working.length - 2; r >= 0; r--) {
      reorderLayer(r, r + 1, false);
    }
    snapshotIfBetter();
  }

  return best;
}

function orientSpousesInUnits(
  layers: LayoutUnit[][],
  personParentUnits: Map<string, Set<string>>
): void {
  const posInLayer = new Map<string, number>();
  for (const layer of layers) {
    layer.forEach((u, idx) => posInLayer.set(u.id, idx));
  }

  for (let r = 1; r < layers.length; r++) {
    const layer = layers[r];
    const bridgeLeftOfParent = new Set<string>();
    const bridgeRightOfParent = new Set<string>();

    // 1. Orient marriage bridge couples so each partner faces their own parents
    for (const unit of layer) {
      if (unit.isDummy || unit.members.length !== 2) continue;
      if (unit.realParentUnitIds.length >= 2) {
        const sortedParents = [...unit.realParentUnitIds].sort(
          (a, b) => (posInLayer.get(a) ?? 0) - (posInLayer.get(b) ?? 0)
        );
        const leftP = sortedParents[0];
        const rightP = sortedParents[sortedParents.length - 1];
        bridgeRightOfParent.add(leftP);
        bridgeLeftOfParent.add(rightP);

        const [m0, m1] = unit.members;
        const m0FromRight = personParentUnits.get(m0)?.has(rightP) ?? false;
        const m1FromLeft = personParentUnits.get(m1)?.has(leftP) ?? false;
        if (m0FromRight && m1FromLeft) {
          unit.members = [m1, m0];
        }
      }
    }

    // 2. Orient in-law spouses to the OUTER side of single-parent sibling blocks
    const siblingsByParent = new Map<string, LayoutUnit[]>();
    for (const unit of layer) {
      if (unit.isDummy || unit.realParentUnitIds.length !== 1) continue;
      const pid = unit.realParentUnitIds[0];
      const list = siblingsByParent.get(pid) ?? [];
      list.push(unit);
      siblingsByParent.set(pid, list);
    }

    for (const [pid, siblings] of siblingsByParent.entries()) {
      const hasBridgeRight = bridgeRightOfParent.has(pid);
      const hasBridgeLeft = bridgeLeftOfParent.has(pid);

      siblings.forEach((unit, idx) => {
        if (unit.members.length !== 2) return;
        const [m0, m1] = unit.members;
        const m0IsChild = personParentUnits.get(m0)?.has(pid) ?? false;
        const m1IsChild = personParentUnits.get(m1)?.has(pid) ?? false;
        if (m0IsChild === m1IsChild) return;

        const childId = m0IsChild ? m0 : m1;
        const spouseId = m0IsChild ? m1 : m0;

        let spouseOnLeft = false;
        if (hasBridgeRight && !hasBridgeLeft) {
          spouseOnLeft = true;
        } else if (hasBridgeLeft && !hasBridgeRight) {
          spouseOnLeft = false;
        } else if (siblings.length > 1) {
          spouseOnLeft = idx < siblings.length / 2;
        }

        unit.members = spouseOnLeft ? [spouseId, childId] : [childId, spouseId];
      });
    }
  }
}
