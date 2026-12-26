import type { Person, Relationship } from '../../types/family';

export const NODE_WIDTH = 206;
export const NODE_HEIGHT = 232;
export const PARTNER_GAP = 76;
export const NODE_GAP = 84;
export const FAMILY_GAP = 176;
export const RANK_GAP = 192;
export const DUMMY_WIDTH = 24;
export const DUMMY_GAP = 48;
export const CANVAS_MARGIN = 48;

export interface AutoLayoutOptions {
  /**
   * When true (default), all people sharing the same non-default `colorTag`
   * are assigned to the exact same generation layer (`rank` / `Y`).
   */
  groupByColor?: boolean;
  /** Number of bidirectional barycenter/median crossing-reduction passes (default: 8). */
  crossingSweeps?: number;
  /** Optional measured DOM dimensions per person ID for exact collision checks. */
  measuredDimensions?: Record<string, { width: number; height: number }>;
}

/**
 * Result of Step 1: Genealogy analysis of people, relationships, siblings, and family units.
 */
export interface GenealogyGraph {
  people: Person[];
  relationships: Relationship[];
  personById: Map<string, Person>;
  partnerAdj: Map<string, Set<string>>;
  childrenOfPerson: Map<string, string[]>;
  parentsOfPerson: Map<string, string[]>;
  siblingsOfPerson: Map<string, Set<string>>;
}

/**
 * An indivisible horizontal unit on a Sugiyama layer:
 * either a real Family/Virtual Pair Unit (1 person or a married/partnered couple)
 * or a lightweight Sugiyama dummy node for multi-layer edges.
 */
export interface LayoutUnit {
  id: string;
  isDummy: boolean;
  members: string[];
  rank: number;
  width: number;
  height: number;
  x: number;
  /** Adjacent layer neighbors in rank - 1 */
  lowerNeighbors: string[];
  /** Adjacent layer neighbors in rank + 1 */
  upperNeighbors: string[];
  /** Real parent unit IDs for sibling-block grouping */
  realParentUnitIds: string[];
  /** Real child unit IDs */
  realChildUnitIds: string[];
  /** Stable tie-breaking key based on birth year / creation time */
  stableOrder: number;
}

export interface LayeredFamilyGraph {
  maxRank: number;
  layers: LayoutUnit[][];
  unitById: Map<string, LayoutUnit>;
  personToUnitId: Map<string, string>;
  personParentUnits: Map<string, Set<string>>;
  personRank: Map<string, number>;
}

export function getUnitWidth(
  members: string[],
  measuredDimensions?: Record<string, { width: number; height: number }>
): number {
  if (members.length === 0) return DUMMY_WIDTH;
  let total = 0;
  for (let i = 0; i < members.length; i++) {
    total += measuredDimensions?.[members[i]]?.width ?? NODE_WIDTH;
    if (i > 0) total += PARTNER_GAP;
  }
  return total;
}

export function getUnitHeight(
  members: string[],
  measuredDimensions?: Record<string, { width: number; height: number }>
): number {
  if (members.length === 0) return 0;
  let maxH = NODE_HEIGHT;
  for (const id of members) {
    const h = measuredDimensions?.[id]?.height ?? NODE_HEIGHT;
    if (h > maxH) maxH = h;
  }
  return maxH;
}
