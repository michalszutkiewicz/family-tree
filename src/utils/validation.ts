import type { Relationship, RelationshipType } from '../types/family';

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Checks whether `potentialAncestorId` is an ancestor of `personId`
 * by walking up existing parent-child relationships.
 */
function isAncestor(
  potentialAncestorId: string,
  personId: string,
  relationships: Relationship[]
): boolean {
  const visited = new Set<string>();
  const queue: string[] = [personId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);

    for (const rel of relationships) {
      if (rel.type === 'parent-child' && rel.targetId === current) {
        if (rel.sourceId === potentialAncestorId) {
          return true;
        }
        if (!visited.has(rel.sourceId)) {
          queue.push(rel.sourceId);
        }
      }
    }
  }
  return false;
}

/**
 * Validates a proposed relationship against existing relationships.
 */
export function validateRelationship(
  sourceId: string,
  targetId: string,
  type: RelationshipType,
  relationships: Relationship[]
): ValidationResult {
  if (!sourceId || !targetId) {
    return { valid: false, error: 'Wybierz obie osoby do połączenia.' };
  }

  if (sourceId === targetId) {
    return {
      valid: false,
      error:
        type === 'partner'
          ? 'Osoba nie może być własnym partnerem.'
          : 'Osoba nie może być własnym rodzicem ani dzieckiem.',
    };
  }

  // Check duplicate
  const alreadyExists = relationships.some((rel) => {
    if (rel.type !== type) return false;
    if (type === 'partner') {
      return (
        (rel.sourceId === sourceId && rel.targetId === targetId) ||
        (rel.sourceId === targetId && rel.targetId === sourceId)
      );
    }
    return rel.sourceId === sourceId && rel.targetId === targetId;
  });

  if (alreadyExists) {
    return {
      valid: false,
      error:
        type === 'partner'
          ? 'Te osoby są już połączone jako partnerzy.'
          : 'Taka relacja rodzic–dziecko już istnieje.',
    };
  }

  // Prevent mixing direct parent-child and partner between the same two people
  const conflictingDirectRelation = relationships.some((rel) => {
    const samePair =
      (rel.sourceId === sourceId && rel.targetId === targetId) ||
      (rel.sourceId === targetId && rel.targetId === sourceId);
    return samePair && rel.type !== type;
  });

  if (conflictingDirectRelation) {
    return {
      valid: false,
      error:
        type === 'partner'
          ? 'Osoby w relacji rodzic–dziecko nie mogą być jednocześnie partnerami.'
          : 'Partnerzy nie mogą być połączeni relacją rodzic–dziecko.',
    };
  }

  if (type === 'parent-child') {
    // Check direct reverse parent-child
    const reverseExists = relationships.some(
      (rel) =>
        rel.type === 'parent-child' &&
        rel.sourceId === targetId &&
        rel.targetId === sourceId
    );
    if (reverseExists) {
      return {
        valid: false,
        error: 'Wybrana osoba jest już rodzicem tej osoby — nie można odwrócić relacji.',
      };
    }

    // Check cycle: if targetId is already an ancestor of sourceId, adding sourceId -> targetId creates a cycle
    if (isAncestor(targetId, sourceId, relationships)) {
      return {
        valid: false,
        error:
          'Ta relacja utworzyłaby cykl pokoleń (potomek nie może być przodkiem własnego przodka).',
      };
    }
  }

  return { valid: true };
}
