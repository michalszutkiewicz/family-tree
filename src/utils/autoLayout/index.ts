import type { Person, Relationship } from '../../types/family';
import { analyzeGenealogyGraph, buildLayeredFamilyUnits } from './step1FamilyGraph';
import { assignSugiyamaLayers } from './step2LayerAssignment';
import { reduceCrossings } from './step3CrossingReduction';
import { runBuchheimSubtreeLayout } from './step4BuchheimLayout';
import {
  buildOrthogonalFamilyEdges,
  resolveCollisionsAndFinalizePositions,
} from './step5CollisionAndRouting';
import type { AutoLayoutOptions } from './types';

export {
  buildOrthogonalFamilyEdges,
  analyzeGenealogyGraph,
  buildLayeredFamilyUnits,
  assignSugiyamaLayers,
  reduceCrossings,
  runBuchheimSubtreeLayout,
  resolveCollisionsAndFinalizePositions,
};

export {
  CANVAS_MARGIN,
  DUMMY_GAP,
  DUMMY_WIDTH,
  FAMILY_GAP,
  NODE_GAP,
  NODE_HEIGHT,
  NODE_WIDTH,
  PARTNER_GAP,
  RANK_GAP,
  type AutoLayoutOptions,
  type GenealogyGraph,
  type LayeredFamilyGraph,
  type LayoutUnit,
} from './types';

/**
 * Full 5-stage genealogical Auto-Layout Pipeline (Bottom-to-Top `BT`):
 * 1. Genealogy Graph Analysis -> parents, partners, children (bio/adoptive), siblings, Virtual Pair Units
 * 2. Sugiyama Layer Assignment -> exact generation/color-tag layers (same color = same Y)
 * 3. Barycenter / Median Crossing Reduction -> 8 bidirectional sweeps + sibling contiguity + outer spouses
 * 4. Buchheim / Reingold-Tilford Subtree Layout -> contour-based subtree packing & parent-child centering
 * 5. Collision Detection + Exact Layer Y -> zero overlaps, preserved symmetry (paired with 90° Orthogonal Edge Routing)
 */
export function runAutoLayoutPipeline(
  people: Person[],
  relationships: Relationship[],
  options: AutoLayoutOptions = {}
): Person[] {
  if (people.length === 0) return [];

  const groupByColor = options.groupByColor ?? true;
  const crossingSweeps = options.crossingSweeps ?? 8;
  const measuredDimensions = options.measuredDimensions;

  // Step 1: Genealogy analysis
  const genealogyGraph = analyzeGenealogyGraph(people, relationships);

  // Step 2: Sugiyama layer assignment (BT + hard color-tag equivalence)
  const personRank = assignSugiyamaLayers(genealogyGraph, groupByColor);

  // Build indivisible Virtual Pair Units & multi-layer Sugiyama dummy nodes
  const layeredGraph = buildLayeredFamilyUnits(genealogyGraph, personRank, measuredDimensions);

  // Step 3: Barycenter / Median crossing reduction + sibling & spouse rules
  const orderedLayers = reduceCrossings(layeredGraph, crossingSweeps);

  // Step 4: Buchheim / Reingold-Tilford contour-based subtree layout
  runBuchheimSubtreeLayout(orderedLayers, layeredGraph, measuredDimensions);

  // Step 5: Final per-layer collision detection, symmetry preservation & exact shared Y
  return resolveCollisionsAndFinalizePositions(
    people,
    orderedLayers,
    layeredGraph,
    measuredDimensions
  );
}
