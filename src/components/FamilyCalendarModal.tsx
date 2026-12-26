import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Cake,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  Info,
  X,
} from 'lucide-react';
import type { Person, Relationship } from '../types/family';
import {
  buildFamilyCalendarData,
  dateKey,
  POLISH_MONTHS,
  POLISH_MONTHS_GENITIVE,
  POLISH_WEEKDAYS_SHORT,
  type CalendarEventType,
  type FamilyCalendarEvent,
} from '../utils/calendar';
import { getInitials } from '../utils/dates';
import { COLOR_TAGS } from '../utils/styles';

interface FamilyCalendarModalProps {
  isOpen: boolean;
  people: Person[];
  relationships: Relationship[];
  onClose: () => void;
  onSelectPersonInTree: (personId: string) => void;
}

const CATEGORY_META: Record<
  CalendarEventType,
  {
    label: string;
    dotClass: string;
    badgeBg: string;
    pillActive: string;
    dayRing: string;
  }
> = {
  birthday: {
    label: 'Urodziny',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
    pillActive:
      'border-[#1f3a2e] bg-[#1f3a2e]/10 text-[#1f3a2e] dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300',
    dayRing: 'bg-emerald-50/90 text-emerald-900 ring-1 ring-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-700',
  },
  anniversary: {
    label: 'Rocznice ślubu',
    dotClass: 'bg-[#8c5a32] dark:bg-amber-400',
    badgeBg: 'bg-amber-50/90 text-[#5c3d22] border-amber-200/90 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    pillActive:
      'border-[#6b4f3a] bg-[#6b4f3a]/12 text-[#4a3728] dark:border-amber-500 dark:bg-amber-950/60 dark:text-amber-300',
    dayRing: 'bg-amber-50/90 text-[#4a3728] ring-1 ring-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-700',
  },
  death: {
    label: 'Rocznice śmierci',
    dotClass: 'bg-slate-600 dark:bg-slate-400',
    badgeBg: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    pillActive:
      'border-slate-500 bg-slate-200/70 text-slate-800 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-200',
    dayRing: 'bg-slate-100 text-slate-800 ring-1 ring-slate-300 dark:bg-slate-800/80 dark:text-slate-200 dark:ring-slate-600',
  },
};

function CategoryIcon({ type, className }: { type: CalendarEventType; className?: string }) {
  if (type === 'birthday') return <Cake className={className} />;
  if (type === 'anniversary') return <Heart className={className} />;
  return <Flame className={className} />;
}

export function FamilyCalendarModal({
  isOpen,
  people,
  relationships,
  onClose,
  onSelectPersonInTree,
}: FamilyCalendarModalProps) {
  const today = useMemo(() => new Date(), []);
  const currentYear = today.getFullYear();

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [activeCategories, setActiveCategories] = useState<Record<CalendarEventType, boolean>>({
    birthday: true,
    anniversary: true,
    death: true,
  });
  const [selectedDay, setSelectedDay] = useState<{ month: number; day: number } | null>(null);
  const [hoveredDay, setHoveredDay] = useState<{ month: number; day: number } | null>(null);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const { events: allEvents, missingExactDates } = useMemo(
    () => buildFamilyCalendarData(people, relationships, selectedYear),
    [people, relationships, selectedYear]
  );

  const countsByType = useMemo(() => {
    const counts: Record<CalendarEventType, number> = {
      birthday: 0,
      anniversary: 0,
      death: 0,
    };
    for (const ev of allEvents) {
      counts[ev.type]++;
    }
    return counts;
  }, [allEvents]);

  const filteredEvents = useMemo(
    () => allEvents.filter((ev) => activeCategories[ev.type]),
    [allEvents, activeCategories]
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<string, FamilyCalendarEvent[]>();
    for (const ev of filteredEvents) {
      const k = dateKey(ev.month, ev.day);
      const list = map.get(k) ?? [];
      list.push(ev);
      map.set(k, list);
    }
    return map;
  }, [filteredEvents]);

  const filteredMissing = useMemo(
    () => missingExactDates.filter((item) => activeCategories[item.type]),
    [missingExactDates, activeCategories]
  );

  if (!isOpen) return null;

  const focusedDay = hoveredDay ?? selectedDay;
  const focusedDayEvents = focusedDay
    ? eventsByDay.get(dateKey(focusedDay.month, focusedDay.day)) ?? []
    : [];

  const toggleCategory = (type: CalendarEventType) => {
    setActiveCategories((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#faf8f5] text-slate-900 animate-fade-in dark:bg-[#0c1110] dark:text-slate-100"
      role="dialog"
      aria-modal="true"
      aria-label="Kalendarz rodzinny"
    >
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#4a3728]/12 bg-white/90 px-4 py-3 shadow-2xs backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1f3a2e] text-white shadow-xs dark:bg-emerald-600">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-serif text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Kalendarz rodzinny
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {filteredEvents.length}{' '}
              {filteredEvents.length === 1
                ? 'wydarzenie'
                : filteredEvents.length % 10 >= 2 &&
                    filteredEvents.length % 10 <= 4 &&
                    (filteredEvents.length % 100 < 10 || filteredEvents.length % 100 >= 20)
                  ? 'wydarzenia'
                  : 'wydarzeń'}{' '}
              w {selectedYear} roku
            </p>
          </div>
        </div>

        {/* Year Switcher */}
        <div className="flex items-center gap-1.5 rounded-xl border border-[#4a3728]/15 bg-[#faf8f5] p-1 dark:border-slate-700 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setSelectedYear((y) => y - 1)}
            aria-label="Poprzedni rok"
            className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-16 text-center font-serif text-base font-bold tabular-nums text-[#1f3a2e] dark:text-emerald-300">
            {selectedYear}
          </span>
          <button
            type="button"
            onClick={() => setSelectedYear((y) => y + 1)}
            aria-label="Następny rok"
            className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {selectedYear !== currentYear && (
            <button
              type="button"
              onClick={() => setSelectedYear(currentYear)}
              className="ml-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4a3728] shadow-2xs transition hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200"
            >
              Dziś
            </button>
          )}
        </div>

        {/* Category Filter Toggles (Legend) + Close */}
        <div className="flex flex-wrap items-center gap-2">
          {(['birthday', 'anniversary', 'death'] as CalendarEventType[]).map((type) => {
            const meta = CATEGORY_META[type];
            const isOn = activeCategories[type];
            return (
              <button
                key={type}
                type="button"
                aria-pressed={isOn}
                onClick={() => toggleCategory(type)}
                className={[
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition',
                  isOn
                    ? meta.pillActive
                    : 'border-slate-200 bg-white/70 text-slate-400 line-through opacity-70 hover:opacity-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500',
                ].join(' ')}
              >
                <span className={['h-2 w-2 rounded-full', meta.dotClass].join(' ')} />
                <CategoryIcon type={type} className="h-3.5 w-3.5" />
                <span>{meta.label}</span>
                <span className="rounded-full bg-black/5 px-1.5 py-0.2 text-[10px] font-semibold tabular-nums dark:bg-white/10">
                  {countsByType[type]}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij kalendarz"
            className="ml-1 rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content: 12-Month Grid + Right Event Details Panel */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        {/* Left/Center: 12-Month Grid + Missing Exact Dates Footer */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {POLISH_MONTHS.map((monthName, monthIdx) => {
              const monthNumber = monthIdx + 1;
              return (
                <MonthCard
                  key={monthName}
                  year={selectedYear}
                  monthNumber={monthNumber}
                  monthName={monthName}
                  today={today}
                  eventsByDay={eventsByDay}
                  selectedDay={selectedDay}
                  onSelectDay={(day) =>
                    setSelectedDay((prev) =>
                      prev && prev.month === monthNumber && prev.day === day
                        ? null
                        : { month: monthNumber, day }
                    )
                  }
                  onHoverDay={(day) =>
                    setHoveredDay(day === null ? null : { month: monthNumber, day })
                  }
                />
              );
            })}
          </div>

          {/* Section: Missing Exact Date (Year-only entries) */}
          {filteredMissing.length > 0 && (
            <div className="mx-auto mt-6 max-w-6xl rounded-2xl border border-[#4a3728]/12 bg-white/85 p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900/80">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#4a3728] dark:text-slate-300">
                <Info className="h-4 w-4 text-[#6b4f3a] dark:text-amber-400" />
                Brak dokładnej daty dziennej ({filteredMissing.length}) — kliknij, aby uzupełnić dzień i miesiąc
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {filteredMissing.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectPersonInTree(item.personId);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#faf8f5] px-3 py-1 text-xs text-slate-700 transition hover:border-[#1f3a2e]/40 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-600"
                  >
                    <CategoryIcon type={item.type} className="h-3 w-3 opacity-70" />
                    <span className="font-medium">{item.label}</span>
                    <span className="text-[11px] text-slate-400">({item.yearOnly})</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Panel: Selected/Hovered Day Details OR Full-Year Chronological List */}
        <aside className="flex max-h-[40vh] w-full shrink-0 flex-col border-t border-[#4a3728]/12 bg-white/95 md:max-h-none md:w-[300px] md:border-t-0 md:border-l lg:w-[340px] xl:w-[360px] dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
            <div>
              {focusedDay ? (
                <>
                  <h3 className="font-serif text-base font-bold text-slate-900 dark:text-slate-100">
                    {focusedDay.day} {POLISH_MONTHS_GENITIVE[focusedDay.month - 1]} {selectedYear}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {focusedDayEvents.length === 0
                      ? 'Brak wydarzeń tego dnia'
                      : `${focusedDayEvents.length} ${focusedDayEvents.length === 1 ? 'wydarzenie' : 'wydarzenia'}`}
                  </p>
                </>
              ) : (
                <>
                  <h3 className="font-serif text-base font-bold text-slate-900 dark:text-slate-100">
                    Wszystkie wydarzenia ({selectedYear})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Kliknij dzień lub pozycję na liście
                  </p>
                </>
              )}
            </div>
            {selectedDay && (
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="rounded-lg px-2 py-1 text-xs font-medium text-[#1f3a2e] hover:bg-[#1f3a2e]/8 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
              >
                Pokaż cały rok
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {focusedDay ? (
              focusedDayEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400 dark:border-slate-800">
                  Brak zapisanych uroczystości w tym dniu.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {focusedDayEvents.map((ev) => (
                    <EventDetailCard
                      key={ev.id}
                      event={ev}
                      showDateBadge={false}
                      onJump={(personId) => {
                        onClose();
                        onSelectPersonInTree(personId);
                      }}
                    />
                  ))}
                </div>
              )
            ) : filteredEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400 dark:border-slate-800">
                Brak wydarzeń dla aktywnych filtrów w {selectedYear} roku. Uzupełnij pełne daty
                (dzień, miesiąc i rok), aby pojawiły się w kalendarzu.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredEvents.map((ev) => (
                  <EventDetailCard
                    key={ev.id}
                    event={ev}
                    showDateBadge
                    onJump={(personId) => {
                      onClose();
                      onSelectPersonInTree(personId);
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

interface MonthCardProps {
  year: number;
  monthNumber: number;
  monthName: string;
  today: Date;
  eventsByDay: Map<string, FamilyCalendarEvent[]>;
  selectedDay: { month: number; day: number } | null;
  onSelectDay: (day: number) => void;
  onHoverDay: (day: number | null) => void;
}

function MonthCard({
  year,
  monthNumber,
  monthName,
  today,
  eventsByDay,
  selectedDay,
  onSelectDay,
  onHoverDay,
}: MonthCardProps) {
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  // Monday-first offset: JS getDay() returns 0=Sun..6=Sat -> map to 0=Mon..6=Sun
  const firstWeekday = (new Date(year, monthNumber - 1, 1).getDay() + 6) % 7;

  const isCurrentMonth =
    today.getFullYear() === year && today.getMonth() + 1 === monthNumber;
  const todayDay = today.getDate();

  let monthEventCount = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    monthEventCount += eventsByDay.get(dateKey(monthNumber, d))?.length ?? 0;
  }

  return (
    <div className="rounded-2xl border border-[#4a3728]/12 bg-white/95 p-3.5 shadow-2xs transition hover:border-[#4a3728]/25 dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mb-2.5 flex items-center justify-between">
        <h3 className="font-serif text-sm font-bold text-[#1f3a2e] dark:text-slate-100">
          {monthName}
        </h3>
        {monthEventCount > 0 && (
          <span className="rounded-full bg-[#1f3a2e]/8 px-2 py-0.5 text-[10px] font-semibold text-[#1f3a2e] dark:bg-emerald-950/70 dark:text-emerald-300">
            {monthEventCount}
          </span>
        )}
      </div>

      {/* Weekday Headers */}
      <div className="mb-1 grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold text-slate-400 dark:text-slate-500">
        {POLISH_WEEKDAYS_SHORT.map((wd) => (
          <div key={wd} className="py-0.5">
            {wd}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div
        className="grid grid-cols-7 gap-0.5"
        onMouseLeave={() => onHoverDay(null)}
      >
        {Array.from({ length: firstWeekday }).map((_, idx) => (
          <div key={`empty-${idx}`} className="h-8" />
        ))}

        {Array.from({ length: daysInMonth }, (_, idx) => {
          const day = idx + 1;
          const dayEvents = eventsByDay.get(dateKey(monthNumber, day)) ?? [];
          const hasEvents = dayEvents.length > 0;
          const isSelected =
            selectedDay?.month === monthNumber && selectedDay?.day === day;
          const isToday = isCurrentMonth && day === todayDay;

          const uniqueTypes = Array.from(new Set(dayEvents.map((e) => e.type)));
          const primaryType = uniqueTypes[0];

          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDay(day)}
              onMouseEnter={() => {
                if (hasEvents) onHoverDay(day);
              }}
              aria-label={`${day} ${POLISH_MONTHS_GENITIVE[monthNumber - 1]} ${year}${hasEvents ? ` (${dayEvents.length} wydarzeń)` : ''}`}
              className={[
                'relative flex h-8 flex-col items-center justify-center rounded-lg text-xs transition',
                isSelected
                  ? 'bg-[#1f3a2e] font-bold text-white shadow-xs dark:bg-emerald-600'
                  : hasEvents && primaryType
                    ? `${CATEGORY_META[primaryType].dayRing} font-semibold hover:brightness-95`
                    : isToday
                      ? 'bg-[#4a3728]/10 font-bold text-[#4a3728] ring-1 ring-[#4a3728]/35 dark:bg-slate-800 dark:text-amber-300'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800',
              ].join(' ')}
            >
              <span className="leading-none">{day}</span>
              {hasEvents && (
                <span className="mt-0.5 flex items-center gap-0.5">
                  {uniqueTypes.map((t) => (
                    <span
                      key={t}
                      className={[
                        'h-1.5 w-1.5 rounded-full',
                        isSelected ? 'bg-white' : CATEGORY_META[t].dotClass,
                      ].join(' ')}
                    />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EventDetailCard({
  event,
  showDateBadge,
  onJump,
}: {
  event: FamilyCalendarEvent;
  showDateBadge: boolean;
  onJump: (personId: string) => void;
}) {
  const meta = CATEGORY_META[event.type];
  const tagPrimary = COLOR_TAGS[event.primaryPerson.colorTag] ?? COLOR_TAGS.default;
  const tagSecondary = event.secondaryPerson
    ? COLOR_TAGS[event.secondaryPerson.colorTag] ?? COLOR_TAGS.default
    : null;

  return (
    <button
      type="button"
      onClick={() => onJump(event.primaryPerson.id)}
      className="group flex w-full items-start gap-3 rounded-2xl border border-slate-200/80 bg-[#faf8f5]/60 p-3 text-left transition hover:border-[#1f3a2e]/35 hover:bg-white hover:shadow-xs dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-emerald-700 dark:hover:bg-slate-800/80"
    >
      {/* Avatar(s) */}
      <div className="relative flex shrink-0 items-center">
        {event.primaryPerson.photoDataUrl ? (
          <img
            src={event.primaryPerson.photoDataUrl}
            alt={event.primaryPerson.fullName}
            className="h-10 w-10 rounded-full object-cover ring-2 ring-white dark:ring-slate-900"
          />
        ) : (
          <span
            className={[
              'flex h-10 w-10 items-center justify-center rounded-full text-xs font-semibold ring-2 ring-white dark:ring-slate-900',
              tagPrimary.avatarBg,
              tagPrimary.avatarText,
            ].join(' ')}
          >
            {getInitials(event.primaryPerson.fullName)}
          </span>
        )}

        {event.secondaryPerson && tagSecondary && (
          event.secondaryPerson.photoDataUrl ? (
            <img
              src={event.secondaryPerson.photoDataUrl}
              alt={event.secondaryPerson.fullName}
              className="-ml-3 h-10 w-10 rounded-full object-cover ring-2 ring-white dark:ring-slate-900"
            />
          ) : (
            <span
              className={[
                '-ml-3 flex h-10 w-10 items-center justify-center rounded-full text-xs font-semibold ring-2 ring-white dark:ring-slate-900',
                tagSecondary.avatarBg,
                tagSecondary.avatarText,
              ].join(' ')}
            >
              {getInitials(event.secondaryPerson.fullName)}
            </span>
          )
        )}
      </div>

      {/* Details */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={[
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
              meta.badgeBg,
            ].join(' ')}
          >
            <CategoryIcon type={event.type} className="h-2.5 w-2.5" />
            {event.milestoneLabel}
          </span>
          {showDateBadge && (
            <span className="text-[11px] font-medium text-slate-400">
              {event.day} {POLISH_MONTHS_GENITIVE[event.month - 1]}
            </span>
          )}
        </div>

        <p className="mt-1 truncate text-xs font-bold text-slate-900 group-hover:text-[#1f3a2e] dark:text-slate-100 dark:group-hover:text-emerald-300">
          {event.title}
        </p>

        <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            {event.type === 'birthday'
              ? `Ur. ${event.sourceDateDisplay}`
              : event.type === 'anniversary'
                ? `Ślub: ${event.sourceDateDisplay}`
                : `Zm. ${event.sourceDateDisplay}`}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#1f3a2e] dark:text-slate-600 dark:group-hover:text-emerald-400" />
        </div>
      </div>
    </button>
  );
}
