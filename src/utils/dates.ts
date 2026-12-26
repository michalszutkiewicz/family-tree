export interface ParsedFullDate {
  year: number;
  month: number; // 1-12
  day: number;   // 1-31
}

/**
 * Parses a full date string ("YYYY-MM-DD" or "DD.MM.YYYY") into numeric year, month (1-12), and day (1-31).
 * Returns null if only a year ("1973") or an invalid date is provided.
 */
export function parseFullDate(dateStr?: string): ParsedFullDate | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  let year: number;
  let month: number;
  let day: number;

  const iso = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dmy = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);

  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  } else {
    return null;
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const maxDayInMonth = new Date(year, month, 0).getDate();
  if (day > maxDayInMonth) return null;

  return { year, month, day };
}

/**
 * Extract 4-digit year from date strings like "1954-06-12", "12.06.1954", or "1954".
 */
export function extractYear(dateStr?: string): string | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;
  const yearMatch = trimmed.match(/\b(\d{4})\b/);
  return yearMatch ? yearMatch[1] : trimmed;
}

/**
 * Format full date nicely for display in details panel (e.g. "1954-06-12" -> "12.06.1954", "1954" -> "1954").
 */
export function formatDateDisplay(dateStr?: string): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${isoMatch[3]}.${isoMatch[2]}.${isoMatch[1]}`;
  }
  return trimmed;
}

/**
 * Format lifespan for card display:
 * - Both dates: "1954 – 2021"
 * - Only birth: "1990"
 * - Only death: "– 2010"
 * - Neither: ""
 */
export function formatLifespan(birthDate?: string, deathDate?: string): string {
  const birthYear = extractYear(birthDate);
  const deathYear = extractYear(deathDate);

  if (birthYear && deathYear) {
    return `${birthYear} – ${deathYear}`;
  }
  if (birthYear) {
    return birthYear;
  }
  if (deathYear) {
    return `– ${deathYear}`;
  }
  return '';
}

/**
 * Get up to 2 uppercase initials from a full name.
 */
export function getInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
