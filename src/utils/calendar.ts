import type { Person, Relationship } from '../types/family';
import { extractYear, formatDateDisplay, parseFullDate } from './dates';
import { formatRootLabel } from './subtreeFilter';

export type CalendarEventType = 'birthday' | 'anniversary' | 'death';

export interface FamilyCalendarEvent {
  id: string;
  type: CalendarEventType;
  month: number; // 1-12
  day: number; // 1-31 (mapped cleanly for leap years)
  sourceDateDisplay: string;
  sourceYear: number;
  yearsCount: number;
  milestoneLabel: string;
  title: string;
  primaryPerson: Person;
  secondaryPerson?: Person;
}

export interface MissingExactDateItem {
  id: string;
  type: CalendarEventType;
  label: string;
  yearOnly: string;
  personId: string;
}

export const POLISH_MONTHS = [
  'Styczeń',
  'Luty',
  'Marzec',
  'Kwiecień',
  'Maj',
  'Czerwiec',
  'Lipiec',
  'Sierpień',
  'Wrzesień',
  'Październik',
  'Listopad',
  'Grudzień',
];

export const POLISH_MONTHS_GENITIVE = [
  'stycznia',
  'lutego',
  'marca',
  'kwietnia',
  'maja',
  'czerwca',
  'lipca',
  'sierpnia',
  'września',
  'października',
  'listopada',
  'grudnia',
];

export const POLISH_WEEKDAYS_SHORT = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function dateKey(month: number, day: number): string {
  return `${month}-${day}`;
}

function clampDayForYear(year: number, month: number, day: number): number {
  const maxDay = new Date(year, month, 0).getDate();
  return Math.min(day, maxDay);
}

/**
 * Extracts all family calendar events (birthdays of living people, wedding anniversaries,
 * and death anniversaries) for a given calendar year, plus a list of entries missing an exact day/month.
 */
export function buildFamilyCalendarData(
  people: Person[],
  relationships: Relationship[],
  targetYear: number
): {
  events: FamilyCalendarEvent[];
  missingExactDates: MissingExactDateItem[];
} {
  const personById = new Map(people.map((p) => [p.id, p]));
  const events: FamilyCalendarEvent[] = [];
  const missingExactDates: MissingExactDateItem[] = [];

  // 1. Birthdays (living persons) & Death Anniversaries (deceased persons)
  for (const person of people) {
    const isDeceased = Boolean(person.deathDate?.trim());

    if (!isDeceased) {
      if (person.birthDate?.trim()) {
        const parsed = parseFullDate(person.birthDate);
        if (parsed) {
          const yearsCount = targetYear - parsed.year;
          if (yearsCount >= 0) {
            events.push({
              id: `bday-${person.id}`,
              type: 'birthday',
              month: parsed.month,
              day: clampDayForYear(targetYear, parsed.month, parsed.day),
              sourceDateDisplay: formatDateDisplay(person.birthDate),
              sourceYear: parsed.year,
              yearsCount,
              milestoneLabel: yearsCount === 0 ? 'Narodziny' : `${yearsCount}. urodziny`,
              title: person.fullName,
              primaryPerson: person,
            });
          }
        } else {
          const year = extractYear(person.birthDate);
          if (year) {
            missingExactDates.push({
              id: `miss-bday-${person.id}`,
              type: 'birthday',
              label: person.fullName,
              yearOnly: `ur. ${year}`,
              personId: person.id,
            });
          }
        }
      }
    } else if (person.deathDate?.trim()) {
      const parsed = parseFullDate(person.deathDate);
      if (parsed) {
        const yearsCount = targetYear - parsed.year;
        if (yearsCount >= 0) {
          events.push({
            id: `death-${person.id}`,
            type: 'death',
            month: parsed.month,
            day: clampDayForYear(targetYear, parsed.month, parsed.day),
            sourceDateDisplay: formatDateDisplay(person.deathDate),
            sourceYear: parsed.year,
            yearsCount,
            milestoneLabel:
              yearsCount === 0 ? 'Rok odejścia' : `${yearsCount}. rocznica śmierci`,
            title: person.fullName,
            primaryPerson: person,
          });
        }
      } else {
        const year = extractYear(person.deathDate);
        if (year) {
          missingExactDates.push({
            id: `miss-death-${person.id}`,
            type: 'death',
            label: person.fullName,
            yearOnly: `zm. ${year}`,
            personId: person.id,
          });
        }
      }
    }
  }

  // 2. Wedding Anniversaries (partner relationships with marriageDate)
  const seenPairs = new Set<string>();
  for (const rel of relationships) {
    if (rel.type !== 'partner' || !rel.marriageDate?.trim()) continue;
    const pA = personById.get(rel.sourceId);
    const pB = personById.get(rel.targetId);
    if (!pA || !pB) continue;

    const key = pA.id < pB.id ? `${pA.id}::${pB.id}` : `${pB.id}::${pA.id}`;
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);

    const coupleTitle = formatRootLabel([pA.id, pB.id], people);
    const parsed = parseFullDate(rel.marriageDate);
    if (parsed) {
      const yearsCount = targetYear - parsed.year;
      if (yearsCount >= 0) {
        events.push({
          id: `anniv-${rel.id}`,
          type: 'anniversary',
          month: parsed.month,
          day: clampDayForYear(targetYear, parsed.month, parsed.day),
          sourceDateDisplay: formatDateDisplay(rel.marriageDate),
          sourceYear: parsed.year,
          yearsCount,
          milestoneLabel:
            yearsCount === 0 ? 'Ślub' : `${yearsCount}. rocznica ślubu`,
          title: coupleTitle,
          primaryPerson: pA,
          secondaryPerson: pB,
        });
      }
    } else {
      const year = extractYear(rel.marriageDate);
      if (year) {
        missingExactDates.push({
          id: `miss-anniv-${rel.id}`,
          type: 'anniversary',
          label: coupleTitle,
          yearOnly: `ślub ${year}`,
          personId: pA.id,
        });
      }
    }
  }

  // Sort chronologically (month, day, then category)
  const typeOrder: Record<CalendarEventType, number> = {
    birthday: 0,
    anniversary: 1,
    death: 2,
  };
  events.sort(
    (a, b) =>
      a.month - b.month ||
      a.day - b.day ||
      typeOrder[a.type] - typeOrder[b.type] ||
      a.title.localeCompare(b.title, 'pl')
  );

  return { events, missingExactDates };
}
