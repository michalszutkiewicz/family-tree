import type { FamilyFlowEdge } from '../../components/FamilyEdge';
import type { PersonFlowNode } from '../../components/PersonNode';
import type { BackgroundTemplate, Person, Relationship, ThemeMode } from '../../types/family';
import { resolveTemplateEdgeAppearance } from '../styles';
import { getMemberCenterX, getRequiredHorizontalGap } from './step4BuchheimLayout';
import {
  CANVAS_MARGIN,
  NODE_HEIGHT,
  NODE_WIDTH,
  PARTNER_GAP,
  RANK_GAP,
  type LayeredFamilyGraph,
  type LayoutUnit,
} from './types';

// =============================================================================
// STEP 5A: Final Collision Detection + Symmetry Preservation + Exact Layer Y
// =============================================================================

/**
 * Performs a final per-layer Collision Detection pass accounting for actual card widths & heights:
 * 1. Guarantees strict non-overlap and minimum `NODE_GAP` / `FAMILY_GAP` on every layer.
 * 2. Re-centers parent units under their children's final coordinates (clamped by collision bounds)
 *    to preserve symmetry after any push.
 * 3. Enforces the exact same integer Y coordinate for every card on the same layer (and same color).
 * 4. Normalizes coordinates cleanly to start at `CANVAS_MARGIN`.
 */
export function resolveCollisionsAndFinalizePositions(
  people: Person[],
  orderedLayers: LayoutUnit[][],
  layered: LayeredFamilyGraph,
  measuredDimensions?: Record<string, { width: number; height: number }>
): Person[] {
  const { unitById, personParentUnits } = layered;
  const maxRank = orderedLayers.length - 1;

  // 1. Per-layer collision resolution (left-to-right sweep)
  for (let r = 0; r <= maxRank; r++) {
    const layer = orderedLayers[r];
    for (let i = 1; i < layer.length; i++) {
      const prev = layer[i - 1];
      const curr = layer[i];
      const minGap = getRequiredHorizontalGap(prev, curr);
      const minAllowedX = prev.x + prev.width + minGap;
      if (curr.x < minAllowedX) {
        curr.x = minAllowedX;
      }
    }
  }

  // 2. Final symmetric parent centering strictly clamped within collision-free intervals
  for (let r = maxRank - 1; r >= 0; r--) {
    const layer = orderedLayers[r];
    for (let i = 0; i < layer.length; i++) {
      const unit = layer[i];
      if (unit.isDummy || unit.realChildUnitIds.length === 0) continue;

      const childXs: number[] = [];
      for (const cid of unit.realChildUnitIds) {
        const childUnit = unitById.get(cid);
        if (!childUnit) continue;
        for (const m of childUnit.members) {
          if (personParentUnits.get(m)?.has(unit.id)) {
            childXs.push(getMemberCenterX(childUnit, m, measuredDimensions));
          }
        }
      }
      if (childXs.length === 0) continue;

      const idealLeft = (Math.min(...childXs) + Math.max(...childXs)) / 2 - unit.width / 2;
      const minAllowed =
        i > 0
          ? layer[i - 1].x + layer[i - 1].width + getRequiredHorizontalGap(layer[i - 1], unit)
          : -Infinity;
      const maxAllowed =
        i < layer.length - 1
          ? layer[i + 1].x - getRequiredHorizontalGap(unit, layer[i + 1]) - unit.width
          : Infinity;

      if (minAllowed <= maxAllowed) {
        unit.x = Math.max(minAllowed, Math.min(maxAllowed, idealLeft));
      }
    }
  }

  // 3. Final safety collision check across every layer (guarantees 0 overlaps!)
  for (let r = 0; r <= maxRank; r++) {
    const layer = orderedLayers[r];
    for (let i = 1; i < layer.length; i++) {
      const prev = layer[i - 1];
      const curr = layer[i];
      const minAllowedX = prev.x + prev.width + getRequiredHorizontalGap(prev, curr);
      if (curr.x < minAllowedX) {
        curr.x = minAllowedX;
      }
    }
  }

  // 4. Normalize X so leftmost real card begins at CANVAS_MARGIN
  let minRealX = Infinity;
  for (const layer of orderedLayers) {
    for (const unit of layer) {
      if (!unit.isDummy && unit.x < minRealX) {
        minRealX = unit.x;
      }
    }
  }
  const shiftX = Number.isFinite(minRealX) ? CANVAS_MARGIN - minRealX : 0;

  // 5. Compute exact shared Y per layer (Bottom-to-Top: rank 0 at bottom, maxRank at top),
  //    accounting for maximum actual card height on each layer so large portraits never collide vertically
  const layerY = new Map<number, number>();
  let cursorY = CANVAS_MARGIN;
  for (let r = maxRank; r >= 0; r--) {
    layerY.set(r, Math.round(cursorY));
    const maxCardH = orderedLayers[r].reduce(
      (maxH, u) => (u.isDummy ? maxH : Math.max(maxH, u.height)),
      NODE_HEIGHT
    );
    cursorY += maxCardH + RANK_GAP;
  }

  // Unpack final person coordinates
  const finalPositions = new Map<string, { x: number; y: number }>();

  for (let r = 0; r <= maxRank; r++) {
    const exactY = layerY.get(r)!;
    for (const unit of orderedLayers[r]) {
      if (unit.isDummy) continue;
      let memberOffsetX = 0;
      for (const memberId of unit.members) {
        const memberW = measuredDimensions?.[memberId]?.width ?? NODE_WIDTH;
        finalPositions.set(memberId, {
          x: Math.round(unit.x + shiftX + memberOffsetX),
          y: exactY,
        });
        memberOffsetX += memberW + PARTNER_GAP;
      }
    }
  }

  return people.map((person) => {
    const pos = finalPositions.get(person.id);
    return pos ? { ...person, position: pos } : person;
  });
}

// =============================================================================
// STEP 5B: Orthogonal 90-Degree Edge Routing (Inverted-T + Staggered busY Offsets)
// =============================================================================

interface NodeRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ChildDropEntry {
  childId: string;
  relationshipIds: string[];
  isAdoptive: boolean;
}

interface PendingUnitSpec {
  unitKey: string;
  anchorSourceId: string;
  trunkX: number;
  trunkStartY: number;
  parentsTopY: number;
  children: {
    childId: string;
    relationshipIds: string[];
    isAdoptive: boolean;
    childX: number;
    childY: number;
  }[];
  maxChildBottomY: number;
  isStandardBottomUp: boolean;
  baseBusY: number;
  busStartX: number;
  busEndX: number;
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

/**
 * Generates strictly 90-degree orthogonal bottom-to-top genealogical edges:
 * - Straight horizontal partner line between couple side centers (with optional marriage year pill)
 * - Single vertical trunk rising UP from couple midpoint to horizontal collector bus (`busY`)
 * - Short vertical 90° stems rising UP from `busY` to each child's bottom edge
 *   (dashed `6 4` + discreet "adopcja" label directly beneath adopted children)
 * - Staggered `busY` offsets when multiple independent families occupy the same inter-layer band
 *   so no two family bus lines ever merge into one line.
 */
export function buildOrthogonalFamilyEdges(
  liveNodes: PersonFlowNode[],
  relationships: Relationship[],
  backgroundTemplate: BackgroundTemplate,
  edgeColor: string,
  theme: ThemeMode,
  canvasBgColor: string,
  selectedEdgeId: string | null,
  onDeleteRelationships: (relationshipIds: string[], edgeId: string) => void,
  onUpdateMarriageDate: (relationshipId: string, marriageDate?: string) => void
): FamilyFlowEdge[] {
  const rectById = new Map<string, NodeRect>();
  for (const node of liveNodes) {
    rectById.set(node.id, {
      id: node.id,
      x: node.position.x,
      y: node.position.y,
      width: node.measured?.width ?? NODE_WIDTH,
      height: node.measured?.height ?? NODE_HEIGHT,
    });
  }

  const { strokeColor: resolvedStroke, strokeWidth: resolvedStrokeWidth } =
    resolveTemplateEdgeAppearance(backgroundTemplate, edgeColor, theme);

  const partnerRels: Relationship[] = [];
  const partnerByPair = new Map<string, Relationship>();
  for (const rel of relationships) {
    if (rel.type === 'partner' && rectById.has(rel.sourceId) && rectById.has(rel.targetId)) {
      partnerRels.push(rel);
      partnerByPair.set(pairKey(rel.sourceId, rel.targetId), rel);
    }
  }

  const parentRelsByChild = new Map<string, Relationship[]>();
  for (const rel of relationships) {
    if (rel.type === 'parent-child' && rectById.has(rel.sourceId) && rectById.has(rel.targetId)) {
      const list = parentRelsByChild.get(rel.targetId) ?? [];
      list.push(rel);
      parentRelsByChild.set(rel.targetId, list);
    }
  }

  const coupleUnits = new Map<
    string,
    { partnerRel: Relationship; children: ChildDropEntry[] }
  >();
  const singleUnits = new Map<
    string,
    { parentId: string; children: ChildDropEntry[] }
  >();

  for (const [childId, rels] of parentRelsByChild.entries()) {
    const usedRelIds = new Set<string>();

    for (let i = 0; i < rels.length; i++) {
      if (usedRelIds.has(rels[i].id)) continue;
      for (let j = i + 1; j < rels.length; j++) {
        if (usedRelIds.has(rels[j].id)) continue;
        const pRel = partnerByPair.get(pairKey(rels[i].sourceId, rels[j].sourceId));
        if (pRel) {
          usedRelIds.add(rels[i].id);
          usedRelIds.add(rels[j].id);
          const existing = coupleUnits.get(pRel.id) ?? { partnerRel: pRel, children: [] };
          existing.children.push({
            childId,
            relationshipIds: [rels[i].id, rels[j].id],
            isAdoptive: rels[i].subtype === 'adoptive' || rels[j].subtype === 'adoptive',
          });
          coupleUnits.set(pRel.id, existing);
          break;
        }
      }
    }

    for (const rel of rels) {
      if (usedRelIds.has(rel.id)) continue;
      const existing = singleUnits.get(rel.sourceId) ?? {
        parentId: rel.sourceId,
        children: [],
      };
      existing.children.push({
        childId,
        relationshipIds: [rel.id],
        isAdoptive: rel.subtype === 'adoptive',
      });
      singleUnits.set(rel.sourceId, existing);
    }
  }

  const flowEdges: FamilyFlowEdge[] = [];

  // 1. Straight horizontal partner edges
  const nameById = new Map(liveNodes.map((n) => [n.id, n.data.person.fullName]));

  for (const rel of partnerRels) {
    const a = rectById.get(rel.sourceId)!;
    const b = rectById.get(rel.targetId)!;
    const aIsLeft = a.x <= b.x;
    const leftId = aIsLeft ? rel.sourceId : rel.targetId;
    const rightId = aIsLeft ? rel.targetId : rel.sourceId;
    const leftName = nameById.get(leftId) ?? '';
    const rightName = nameById.get(rightId) ?? '';

    flowEdges.push({
      id: rel.id,
      type: 'family',
      source: leftId,
      target: rightId,
      sourceHandle: 'partner-right',
      targetHandle: 'partner-left',
      selected: rel.id === selectedEdgeId,
      data: {
        kind: 'partner',
        relationshipId: rel.id,
        relationshipIds: [rel.id],
        hasChildren: coupleUnits.has(rel.id),
        marriageDate: rel.marriageDate,
        coupleLabel: leftName && rightName ? `${leftName} i ${rightName}` : undefined,
        strokeColor: resolvedStroke,
        strokeWidth: resolvedStrokeWidth,
        onDelete: (ids) => onDeleteRelationships(ids, rel.id),
        onUpdateMarriageDate: (date) => onUpdateMarriageDate(rel.id, date),
      },
    });
  }

  // 2. Collect parent-to-children units
  const pendingUnits: PendingUnitSpec[] = [];

  const registerUnit = (
    unitKey: string,
    anchorSourceId: string,
    trunkX: number,
    trunkStartY: number,
    parentsTopY: number,
    children: ChildDropEntry[]
  ) => {
    if (children.length === 0) return;

    const childCoords = children.map((entry) => {
      const rect = rectById.get(entry.childId)!;
      return {
        ...entry,
        childX: Math.round(rect.x + rect.width / 2),
        childY: Math.round(rect.y + rect.height),
      };
    });

    childCoords.sort((c1, c2) => c1.childX - c2.childX);

    const maxChildBottomY = Math.max(...childCoords.map((c) => c.childY));
    const isStandardBottomUp = parentsTopY > maxChildBottomY + 24;
    const baseBusY = Math.round(parentsTopY - (parentsTopY - maxChildBottomY) * 0.44);

    const allXs = [trunkX, ...childCoords.map((c) => c.childX)];
    const busStartX = Math.min(...allXs);
    const busEndX = Math.max(...allXs);

    pendingUnits.push({
      unitKey,
      anchorSourceId,
      trunkX,
      trunkStartY,
      parentsTopY,
      children: childCoords,
      maxChildBottomY,
      isStandardBottomUp,
      baseBusY,
      busStartX,
      busEndX,
    });
  };

  for (const [partnerRelId, unit] of coupleUnits.entries()) {
    const a = rectById.get(unit.partnerRel.sourceId)!;
    const b = rectById.get(unit.partnerRel.targetId)!;
    const leftRect = a.x <= b.x ? a : b;
    const rightRect = a.x <= b.x ? b : a;

    const leftEdgeX = leftRect.x + leftRect.width;
    const rightEdgeX = rightRect.x;
    const PARTNER_HANDLE_TOP = 82;
    const leftMidY = leftRect.y + PARTNER_HANDLE_TOP;
    const rightMidY = rightRect.y + PARTNER_HANDLE_TOP;

    const trunkX = Math.round((leftEdgeX + rightEdgeX) / 2);
    const trunkStartY = Math.round((leftMidY + rightMidY) / 2);
    const parentsTopY = Math.min(leftRect.y, rightRect.y);

    registerUnit(
      `couple-${partnerRelId}`,
      leftRect.id,
      trunkX,
      trunkStartY,
      parentsTopY,
      unit.children
    );
  }

  for (const [parentId, unit] of singleUnits.entries()) {
    const parentRect = rectById.get(parentId)!;
    const trunkX = Math.round(parentRect.x + parentRect.width / 2);
    const trunkStartY = Math.round(parentRect.y);

    registerUnit(
      `single-${parentId}`,
      parentId,
      trunkX,
      trunkStartY,
      trunkStartY,
      unit.children
    );
  }

  // 3. VLSI Interval-Graph Channel Routing for horizontal collector busY heights:
  //    - Non-overlapping families in the same band cleanly share the balanced middle track.
  //    - Overlapping families in X receive guaranteed distinct vertical tracks distributed
  //      widely across the inter-generation corridor (shorter spans closer to children,
  //      wider spans closer to parents) so no two independent bars EVER merge or clump!
  const bands: PendingUnitSpec[][] = [];
  const sortedUnits = [...pendingUnits].sort((a, b) => a.baseBusY - b.baseBusY);

  for (const spec of sortedUnits) {
    if (!spec.isStandardBottomUp) {
      bands.push([spec]);
      continue;
    }
    const matchingBand = bands.find(
      (band) =>
        band[0].isStandardBottomUp && Math.abs(band[0].baseBusY - spec.baseBusY) <= 52
    );
    if (matchingBand) {
      matchingBand.push(spec);
    } else {
      bands.push([spec]);
    }
  }

  const busYByUnitKey = new Map<string, number>();

  for (const band of bands) {
    if (band.length === 1) {
      busYByUnitKey.set(band[0].unitKey, band[0].baseBusY);
      continue;
    }

    // Sort by horizontal span ascending so compact local families take upper tracks (closest
    // to their children) while wider spanning families sit on cleanly separated lower tracks
    const bySpan = [...band].sort((a, b) => {
      const spanA = a.busEndX - a.busStartX;
      const spanB = b.busEndX - b.busStartX;
      if (spanA !== spanB) return spanA - spanB;
      return a.busStartX - b.busStartX;
    });

    const tracks: { start: number; end: number }[][] = [];
    const trackIndexByUnit = new Map<string, number>();
    const padX = 36;

    for (const spec of bySpan) {
      const intervalStart = spec.busStartX - padX;
      const intervalEnd = spec.busEndX + padX;

      let assignedTrack = -1;
      for (let t = 0; t < tracks.length; t++) {
        const collides = tracks[t].some(
          (seg) => !(intervalEnd < seg.start || intervalStart > seg.end)
        );
        if (!collides) {
          assignedTrack = t;
          tracks[t].push({ start: intervalStart, end: intervalEnd });
          break;
        }
      }

      if (assignedTrack === -1) {
        assignedTrack = tracks.length;
        tracks.push([{ start: intervalStart, end: intervalEnd }]);
      }
      trackIndexByUnit.set(spec.unitKey, assignedTrack);
    }

    const totalTracks = tracks.length;

    for (const spec of band) {
      const tIdx = trackIndexByUnit.get(spec.unitKey) ?? 0;
      if (totalTracks <= 1) {
        // Non-overlapping families in this band sit cleanly on the balanced center line
        busYByUnitKey.set(spec.unitKey, spec.baseBusY);
        continue;
      }

      // Distribute tracks evenly across the full safe vertical corridor between children & parents
      const minSafeY = spec.maxChildBottomY + 46;
      const maxSafeY = spec.parentsTopY - 26;
      const usableCorridor = Math.max(0, maxSafeY - minSafeY);
      const desiredStep = Math.min(36, Math.max(22, Math.floor(usableCorridor / (totalTracks + 0.5))));
      const totalSpread = (totalTracks - 1) * desiredStep;
      const startY = Math.max(
        minSafeY,
        Math.min(maxSafeY - totalSpread, Math.round((minSafeY + maxSafeY - totalSpread) / 2))
      );

      const finalY = Math.max(minSafeY, Math.min(maxSafeY, startY + tIdx * desiredStep));
      busYByUnitKey.set(spec.unitKey, finalY);
    }
  }

  // 4. Emit orthogonal inverted-T edges
  for (const spec of pendingUnits) {
    const finalBusY = busYByUnitKey.get(spec.unitKey) ?? spec.baseBusY;

    spec.children.forEach((child, index) => {
      const edgeId = `rise:${spec.unitKey}:${child.childId}`;
      flowEdges.push({
        id: edgeId,
        type: 'family',
        source: spec.anchorSourceId,
        target: child.childId,
        sourceHandle: 'child-source',
        targetHandle: 'parent-target',
        selected: edgeId === selectedEdgeId,
        data: {
          kind: 'family-drop',
          relationshipIds: child.relationshipIds,
          isAdoptive: child.isAdoptive,
          isStandardBottomUp: spec.isStandardBottomUp,
          trunkX: spec.trunkX,
          trunkStartY: spec.trunkStartY,
          busY: finalBusY,
          busStartX: spec.busStartX,
          busEndX: spec.busEndX,
          childX: child.childX,
          childY: child.childY,
          drawTrunk: index === 0,
          drawBus: index === 0,
          strokeColor: resolvedStroke,
          strokeWidth: resolvedStrokeWidth,
          haloColor: canvasBgColor,
          onDelete: (ids) => onDeleteRelationships(ids, edgeId),
        },
      });
    });
  }

  return flowEdges;
}
