import {
  CANVAS_MARGIN,
  DUMMY_GAP,
  FAMILY_GAP,
  NODE_GAP,
  NODE_WIDTH,
  PARTNER_GAP,
  type LayeredFamilyGraph,
  type LayoutUnit,
} from './types';

interface SubtreeContours {
  left: Map<number, number>;
  right: Map<number, number>;
  unitIds: string[];
}

export function getRequiredHorizontalGap(left: LayoutUnit, right: LayoutUnit): number {
  if (left.isDummy || right.isDummy) return DUMMY_GAP;
  const shareParent = left.realParentUnitIds.some((pid) =>
    right.realParentUnitIds.includes(pid)
  );
  const shareChild = left.realChildUnitIds.some((cid) =>
    right.realChildUnitIds.includes(cid)
  );
  return shareParent || shareChild ? NODE_GAP : FAMILY_GAP;
}

export function getMemberCenterX(
  unit: LayoutUnit,
  memberId: string,
  measuredDimensions?: Record<string, { width: number; height: number }>
): number {
  let offset = 0;
  for (let i = 0; i < unit.members.length; i++) {
    const id = unit.members[i];
    const w = measuredDimensions?.[id]?.width ?? NODE_WIDTH;
    if (id === memberId) {
      return unit.x + offset + w / 2;
    }
    offset += w + PARTNER_GAP;
  }
  return unit.x + unit.width / 2;
}

/**
 * STEP 4: Reingold-Tilford / Buchheim Contour-Based Subtree Layout
 *         + Multi-Pass Bidirectional Neighbor-Pull Compaction
 * - First constructs compact multi-layer subtree contours (Buchheim) and merges independent
 *   trees with `FAMILY_GAP`.
 * - Then runs 10 bidirectional relaxation + block-compaction iterations where every unit
 *   (including childless leaves/uncles/aunts!) pulls toward its ACTUAL connected neighbors
 *   (parents below AND children above) — eliminating stale-X concrete walls and huge empty
 *   horizontal voids in wide multi-family 5-generation trees.
 */
export function runBuchheimSubtreeLayout(
  orderedLayers: LayoutUnit[][],
  layered: LayeredFamilyGraph,
  measuredDimensions?: Record<string, { width: number; height: number }>
): void {
  const { unitById, personParentUnits } = layered;
  const maxRank = orderedLayers.length - 1;

  const layerOrderIdx = new Map<string, number>();
  for (const layer of orderedLayers) {
    layer.forEach((u, idx) => layerOrderIdx.set(u.id, idx));
  }

  // 1. Primary spanning forest for Buchheim contour layout
  const primaryChildren = new Map<string, string[]>();
  const primaryParent = new Map<string, string>();
  for (const id of unitById.keys()) {
    primaryChildren.set(id, []);
  }

  for (let r = 1; r <= maxRank; r++) {
    for (const unit of orderedLayers[r]) {
      if (unit.lowerNeighbors.length === 0) continue;
      const sortedLower = [...unit.lowerNeighbors].sort(
        (a, b) => (layerOrderIdx.get(a) ?? 0) - (layerOrderIdx.get(b) ?? 0)
      );
      const ownerId = sortedLower[0];
      primaryParent.set(unit.id, ownerId);
      primaryChildren.get(ownerId)!.push(unit.id);
    }
  }

  for (const children of primaryChildren.values()) {
    children.sort((a, b) => (layerOrderIdx.get(a) ?? 0) - (layerOrderIdx.get(b) ?? 0));
  }

  const shiftSubtree = (subtree: SubtreeContours, deltaX: number) => {
    if (Math.abs(deltaX) < 1e-6) return;
    for (const id of subtree.unitIds) {
      const u = unitById.get(id);
      if (u) u.x += deltaX;
    }
    for (const [rank, val] of subtree.left.entries()) {
      subtree.left.set(rank, val + deltaX);
    }
    for (const [rank, val] of subtree.right.entries()) {
      subtree.right.set(rank, val + deltaX);
    }
  };

  const computeContourShift = (
    leftSubtree: SubtreeContours,
    rightSubtree: SubtreeContours,
    gapAtBaseRank: number,
    baseRank: number
  ): number => {
    let requiredShift = -Infinity;
    let sharedRankFound = false;

    for (const [rank, rightLeftEdge] of rightSubtree.left.entries()) {
      const leftRightEdge = leftSubtree.right.get(rank);
      if (leftRightEdge === undefined) continue;
      sharedRankFound = true;
      const gap = rank === baseRank ? gapAtBaseRank : Math.max(gapAtBaseRank, FAMILY_GAP * 0.72);
      const needed = leftRightEdge + gap - rightLeftEdge;
      if (needed > requiredShift) requiredShift = needed;
    }

    if (!sharedRankFound) {
      const maxLeftRight = Math.max(...Array.from(leftSubtree.right.values()));
      const minRightLeft = Math.min(...Array.from(rightSubtree.left.values()));
      return maxLeftRight + gapAtBaseRank - minRightLeft;
    }

    return requiredShift;
  };

  const mergeContoursInto = (target: SubtreeContours, incoming: SubtreeContours) => {
    for (const id of incoming.unitIds) target.unitIds.push(id);
    for (const [rank, l] of incoming.left.entries()) {
      const prev = target.left.get(rank);
      target.left.set(rank, prev === undefined ? l : Math.min(prev, l));
    }
    for (const [rank, r] of incoming.right.entries()) {
      const prev = target.right.get(rank);
      target.right.set(rank, prev === undefined ? r : Math.max(prev, r));
    }
  };

  const visitedUnits = new Set<string>();

  const layoutSubtree = (unitId: string): SubtreeContours => {
    visitedUnits.add(unitId);
    const unit = unitById.get(unitId)!;
    const childIds = (primaryChildren.get(unitId) ?? []).filter((cid) => !visitedUnits.has(cid));

    if (childIds.length === 0) {
      unit.x = 0;
      return {
        left: new Map([[unit.rank, 0]]),
        right: new Map([[unit.rank, unit.width]]),
        unitIds: [unitId],
      };
    }

    const combined: SubtreeContours = {
      left: new Map(),
      right: new Map(),
      unitIds: [],
    };
    const placedChildIds: string[] = [];

    childIds.forEach((cid, idx) => {
      const childSubtree = layoutSubtree(cid);
      if (idx > 0) {
        const prevChild = unitById.get(placedChildIds[idx - 1])!;
        const currChild = unitById.get(cid)!;
        const baseGap = getRequiredHorizontalGap(prevChild, currChild);
        const shift = computeContourShift(combined, childSubtree, baseGap, currChild.rank);
        shiftSubtree(childSubtree, shift);
      }
      mergeContoursInto(combined, childSubtree);
      placedChildIds.push(cid);
    });

    const childCenterXs: number[] = [];
    for (const cid of placedChildIds) {
      const childUnit = unitById.get(cid)!;
      if (childUnit.isDummy) {
        childCenterXs.push(childUnit.x + childUnit.width / 2);
      } else {
        let matched = false;
        for (const m of childUnit.members) {
          if (personParentUnits.get(m)?.has(unit.id)) {
            childCenterXs.push(getMemberCenterX(childUnit, m, measuredDimensions));
            matched = true;
          }
        }
        if (!matched) childCenterXs.push(childUnit.x + childUnit.width / 2);
      }
    }

    const midChildrenX =
      childCenterXs.length > 0
        ? (Math.min(...childCenterXs) + Math.max(...childCenterXs)) / 2
        : 0;
    unit.x = midChildrenX - unit.width / 2;

    combined.unitIds.push(unitId);
    const prevL = combined.left.get(unit.rank);
    const prevR = combined.right.get(unit.rank);
    combined.left.set(unit.rank, prevL === undefined ? unit.x : Math.min(prevL, unit.x));
    combined.right.set(
      unit.rank,
      prevR === undefined ? unit.x + unit.width : Math.max(prevR, unit.x + unit.width)
    );

    return combined;
  };

  // Layout all root trees via Buchheim contours
  const rootUnits: LayoutUnit[] = [];
  for (let r = 0; r <= maxRank; r++) {
    for (const u of orderedLayers[r]) {
      if (!primaryParent.has(u.id)) rootUnits.push(u);
    }
  }

  const forestContour: SubtreeContours = {
    left: new Map(),
    right: new Map(),
    unitIds: [],
  };

  rootUnits.forEach((rootUnit, idx) => {
    if (visitedUnits.has(rootUnit.id)) return;
    const treeContour = layoutSubtree(rootUnit.id);
    if (idx > 0 && forestContour.unitIds.length > 0) {
      const shift = computeContourShift(forestContour, treeContour, FAMILY_GAP, rootUnit.rank);
      shiftSubtree(treeContour, shift);
    }
    mergeContoursInto(forestContour, treeContour);
  });

  // 2. Multi-pass Bidirectional Neighbor-Pull & Block Compaction
  //    Eliminates long horizontal stretches & empty voids by letting connected clusters
  //    (parents, children, AND childless aunts/uncles) slide smoothly toward their true neighbors.
  const getChildrenSpanMidpoint = (unit: LayoutUnit): number | null => {
    if (unit.isDummy) {
      if (unit.upperNeighbors.length === 0) return null;
      const xs = unit.upperNeighbors.map((id) => {
        const u = unitById.get(id)!;
        return u.x + u.width / 2;
      });
      return (Math.min(...xs) + Math.max(...xs)) / 2;
    }

    const xs: number[] = [];
    for (const cid of unit.realChildUnitIds) {
      const childUnit = unitById.get(cid);
      if (!childUnit) continue;
      for (const m of childUnit.members) {
        if (personParentUnits.get(m)?.has(unit.id)) {
          xs.push(getMemberCenterX(childUnit, m, measuredDimensions));
        }
      }
    }
    if (xs.length === 0) return null;
    return (Math.min(...xs) + Math.max(...xs)) / 2;
  };

  const getParentsCenterX = (unit: LayoutUnit): number | null => {
    if (unit.lowerNeighbors.length === 0) return null;
    const sum = unit.lowerNeighbors.reduce((acc, pid) => {
      const p = unitById.get(pid)!;
      return acc + p.x + p.width / 2;
    }, 0);
    return sum / unit.lowerNeighbors.length;
  };

  /**
   * Solves optimal 1D non-overlapping placement for a single layer (isotonic regression /
   * pool-adjacent-violators style block merging!):
   * Every unit wants to sit at `targetLeft[i]`; when two blocks collide, they merge into one
   * rigid block centered at the weighted average of their targets — preventing a single childless
   * leaf node from acting as a "concrete wall" that traps an entire parent family far away!
   */
  const solveLayerOptimalX = (
    layer: LayoutUnit[],
    targets: Map<string, { center: number; weight: number }>
  ) => {
    if (layer.length === 0) return;

    // Precompute required gaps between consecutive units
    const gaps: number[] = [];
    for (let i = 0; i < layer.length - 1; i++) {
      gaps.push(getRequiredHorizontalGap(layer[i], layer[i + 1]));
    }

    // Offset of unit i from start of layer if tightly packed
    const packedOffset: number[] = [0];
    for (let i = 1; i < layer.length; i++) {
      packedOffset.push(packedOffset[i - 1] + layer[i - 1].width + gaps[i - 1]);
    }

    // Pool-Adjacent-Violators (exact weighted least-squares optimum subject to x[i+1] - x[i] >= width[i] + gap[i]!)
    // Transform variable: z[i] = x[i] - packedOffset[i]; constraint becomes simply z[0] <= z[1] <= ... <= z[n-1]!
    interface Block {
      start: number;
      end: number;
      weightedSum: number;
      totalWeight: number;
      z: number;
    }

    const blocks: Block[] = [];
    for (let i = 0; i < layer.length; i++) {
      const u = layer[i];
      const t = targets.get(u.id);
      const desiredX = t ? t.center - u.width / 2 : u.x;
      const weight = t ? t.weight : 0.05;
      const desiredZ = desiredX - packedOffset[i];

      blocks.push({
        start: i,
        end: i,
        weightedSum: desiredZ * weight,
        totalWeight: weight,
        z: desiredZ,
      });

      // Merge any violating adjacent blocks (`prev.z > curr.z`)
      while (blocks.length >= 2) {
        const curr = blocks[blocks.length - 1];
        const prev = blocks[blocks.length - 2];
        if (prev.z <= curr.z) break;

        blocks.pop();
        prev.end = curr.end;
        prev.weightedSum += curr.weightedSum;
        prev.totalWeight += curr.totalWeight;
        prev.z = prev.weightedSum / prev.totalWeight;
      }
    }

    // Write exact optimal X coordinates back to units
    for (const block of blocks) {
      for (let i = block.start; i <= block.end; i++) {
        layer[i].x = block.z + packedOffset[i];
      }
    }
  };

  // Run 10 fast bidirectional PAVA relaxation cycles (eliminates all giant empty voids!)
  for (let iter = 0; iter < 10; iter++) {
    // Downward pass (children pull parents cleanly underneath them)
    for (let r = maxRank - 1; r >= 0; r--) {
      const layer = orderedLayers[r];
      const targets = new Map<string, { center: number; weight: number }>();

      for (const u of layer) {
        const childMid = getChildrenSpanMidpoint(u);
        const parentMid = getParentsCenterX(u);
        if (childMid !== null && parentMid !== null) {
          // Strong pull toward children above, gentle tether to parents below
          targets.set(u.id, { center: childMid * 0.72 + parentMid * 0.28, weight: 2.2 });
        } else if (childMid !== null) {
          targets.set(u.id, { center: childMid, weight: 2.0 });
        } else if (parentMid !== null) {
          // Childless aunt/uncle follows their parents below with lighter weight (never blocks a parent!)
          targets.set(u.id, { center: parentMid, weight: 0.75 });
        } else {
          targets.set(u.id, { center: u.x + u.width / 2, weight: 0.05 });
        }
      }
      solveLayerOptimalX(layer, targets);
    }

    // Upward pass (parents pull children & sibling blocks cleanly above them)
    for (let r = 1; r <= maxRank; r++) {
      const layer = orderedLayers[r];
      const targets = new Map<string, { center: number; weight: number }>();

      // Compute symmetric sibling-block targets for multi-child families
      const siblingBlockCenter = new Map<string, number>();
      const blocksByParent = new Map<string, LayoutUnit[]>();
      for (const u of layer) {
        if (!u.isDummy && u.realParentUnitIds.length === 1) {
          const pid = u.realParentUnitIds[0];
          const list = blocksByParent.get(pid) ?? [];
          list.push(u);
          blocksByParent.set(pid, list);
        }
      }

      for (const [pid, block] of blocksByParent.entries()) {
        if (block.length <= 1) continue;
        const pu = unitById.get(pid);
        if (!pu) continue;
        const pCenter = pu.x + pu.width / 2;
        let totalW = 0;
        for (let i = 0; i < block.length; i++) {
          totalW += block[i].width;
          if (i > 0) totalW += getRequiredHorizontalGap(block[i - 1], block[i]);
        }
        let lx = pCenter - totalW / 2;
        for (let i = 0; i < block.length; i++) {
          if (i > 0) lx += getRequiredHorizontalGap(block[i - 1], block[i]);
          siblingBlockCenter.set(block[i].id, lx + block[i].width / 2);
          lx += block[i].width;
        }
      }

      for (const u of layer) {
        const parentMid = siblingBlockCenter.get(u.id) ?? getParentsCenterX(u);
        const childMid = getChildrenSpanMidpoint(u);
        if (parentMid !== null && childMid !== null) {
          targets.set(u.id, { center: parentMid * 0.55 + childMid * 0.45, weight: 2.0 });
        } else if (parentMid !== null) {
          targets.set(u.id, { center: parentMid, weight: 1.4 });
        } else if (childMid !== null) {
          targets.set(u.id, { center: childMid, weight: 1.6 });
        } else {
          targets.set(u.id, { center: u.x + u.width / 2, weight: 0.05 });
        }
      }

      solveLayerOptimalX(layer, targets);
    }
  }

  // Final crisp downward alignment for top-level parents under their children
  for (let r = maxRank - 1; r >= 0; r--) {
    const layer = orderedLayers[r];
    const targets = new Map<string, { center: number; weight: number }>();
    for (const u of layer) {
      const childMid = getChildrenSpanMidpoint(u);
      const parentMid = getParentsCenterX(u);
      if (childMid !== null) {
        targets.set(u.id, { center: childMid, weight: 2.5 });
      } else if (parentMid !== null) {
        targets.set(u.id, { center: parentMid, weight: 0.6 });
      } else {
        targets.set(u.id, { center: u.x + u.width / 2, weight: 0.05 });
      }
    }
    solveLayerOptimalX(layer, targets);
  }

  // Normalize early so X is positive before Step 5
  let minX = Infinity;
  for (const layer of orderedLayers) {
    for (const u of layer) {
      if (!u.isDummy && u.x < minX) minX = u.x;
    }
  }
  if (Number.isFinite(minX)) {
    const shift = CANVAS_MARGIN - minX;
    for (const layer of orderedLayers) {
      for (const u of layer) u.x += shift;
    }
  }
}
