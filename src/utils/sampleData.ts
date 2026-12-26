import type { Person, Relationship, TreeSettings } from '../types/family';
import { computeGenealogyLayout } from './layout';

export const DEFAULT_SETTINGS: TreeSettings = {
  theme: 'light',
  cardShape: 'rounded',
  edgeColor: '#4a3728',
  showMinimap: true,
  backgroundTemplate: 'technical',
  groupByColor: true,
  posterTitle: 'Drzewo Genealogiczne',
  posterSubtitle: 'Rodziny Kowalskich',
};

export function createSampleFamilyData(): {
  people: Person[];
  relationships: Relationship[];
} {
  const now = Date.now();

  const rawPeople: Person[] = [
    {
      id: 'p-jan',
      fullName: 'Jan Kowalski',
      gender: 'male',
      colorTag: 'amber',
      birthDate: '1942-03-14',
      deathDate: '2019-11-02',
      bio: 'Nestor rodu, mistrz stolarski z Krakowa i pasjonat historii lokalnej.',
      position: { x: 0, y: 0 },
      createdAt: now - 7000,
      updatedAt: now - 7000,
    },
    {
      id: 'p-maria',
      fullName: 'Maria Kowalska',
      maidenName: 'Wiśniewska',
      gender: 'female',
      colorTag: 'amber',
      birthDate: '1945-08-21',
      bio: 'Emerytowana nauczycielka języka polskiego, autorka rodzinnej kroniki kulinarnej.',
      position: { x: 300, y: 0 },
      createdAt: now - 6000,
      updatedAt: now - 6000,
    },
    {
      id: 'p-piotr',
      fullName: 'Piotr Kowalski',
      gender: 'male',
      colorTag: 'emerald',
      birthDate: '1968-05-09',
      bio: 'Architekt, miłośnik górskich wędrówek i fotografii analogowej.',
      position: { x: 0, y: 200 },
      createdAt: now - 5000,
      updatedAt: now - 5000,
    },
    {
      id: 'p-anna',
      fullName: 'Anna Nowak-Kowalska',
      maidenName: 'Nowak',
      gender: 'female',
      colorTag: 'emerald',
      birthDate: '1970-10-17',
      bio: 'Lekarka pediatra, założycielka rodzinnego ogrodu botanicznego.',
      position: { x: 300, y: 200 },
      createdAt: now - 4000,
      updatedAt: now - 4000,
    },
    {
      id: 'p-katarzyna',
      fullName: 'Katarzyna Kowalska',
      gender: 'female',
      colorTag: 'emerald',
      birthDate: '1973',
      bio: 'Konserwatorka zabytków w Gdańsku, podróżniczka.',
      position: { x: 600, y: 200 },
      createdAt: now - 3000,
      updatedAt: now - 3000,
    },
    {
      id: 'p-zofia',
      fullName: 'Zofia Kowalska',
      gender: 'female',
      colorTag: 'sky',
      birthDate: '1996-04-28',
      bio: 'Projektantka UX/UI i skrzypaczka amatorka.',
      position: { x: 0, y: 400 },
      createdAt: now - 2000,
      updatedAt: now - 2000,
    },
    {
      id: 'p-marek',
      fullName: 'Marek Kowalski',
      gender: 'male',
      colorTag: 'sky',
      birthDate: '2001',
      bio: 'Student informatyki i kapitan uczelnianej drużyny wioślarskiej.',
      position: { x: 300, y: 400 },
      createdAt: now - 1000,
      updatedAt: now - 1000,
    },
  ];

  const relationships: Relationship[] = [
    // Generation 1 partners
    {
      id: 'rel-jan-maria',
      type: 'partner',
      marriageDate: '1966-06-18',
      sourceId: 'p-jan',
      targetId: 'p-maria',
    },
    // Gen 1 -> Gen 2 (Piotr)
    {
      id: 'rel-jan-piotr',
      type: 'parent-child',
      subtype: 'biological',
      sourceId: 'p-jan',
      targetId: 'p-piotr',
    },
    {
      id: 'rel-maria-piotr',
      type: 'parent-child',
      subtype: 'biological',
      sourceId: 'p-maria',
      targetId: 'p-piotr',
    },
    // Gen 1 -> Gen 2 (Katarzyna)
    {
      id: 'rel-jan-katarzyna',
      type: 'parent-child',
      subtype: 'biological',
      sourceId: 'p-jan',
      targetId: 'p-katarzyna',
    },
    {
      id: 'rel-maria-katarzyna',
      type: 'parent-child',
      subtype: 'biological',
      sourceId: 'p-maria',
      targetId: 'p-katarzyna',
    },
    // Gen 2 partners
    {
      id: 'rel-piotr-anna',
      type: 'partner',
      marriageDate: '1994-09-10',
      sourceId: 'p-piotr',
      targetId: 'p-anna',
    },
    // Gen 2 -> Gen 3 (Zofia - biological)
    {
      id: 'rel-piotr-zofia',
      type: 'parent-child',
      subtype: 'biological',
      sourceId: 'p-piotr',
      targetId: 'p-zofia',
    },
    {
      id: 'rel-anna-zofia',
      type: 'parent-child',
      subtype: 'biological',
      sourceId: 'p-anna',
      targetId: 'p-zofia',
    },
    // Gen 2 -> Gen 3 (Marek - adoptive)
    {
      id: 'rel-piotr-marek',
      type: 'parent-child',
      subtype: 'adoptive',
      sourceId: 'p-piotr',
      targetId: 'p-marek',
    },
    {
      id: 'rel-anna-marek',
      type: 'parent-child',
      subtype: 'adoptive',
      sourceId: 'p-anna',
      targetId: 'p-marek',
    },
  ];

  const people = computeGenealogyLayout(rawPeople, relationships);

  return { people, relationships };
}
