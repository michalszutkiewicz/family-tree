import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import type { BackgroundTemplate, CardShape, Person } from '../types/family';
import { formatLifespan, getInitials } from '../utils/dates';
import { getPrimaryPhotoUrl } from '../utils/photos';
import { COLOR_TAGS } from '../utils/styles';

export interface PersonNodeData extends Record<string, unknown> {
  person: Person;
  cardShape: CardShape;
  backgroundTemplate: BackgroundTemplate;
  isHighlighted: boolean;
  onSelect: (personId: string) => void;
}

export type PersonFlowNode = Node<PersonNodeData, 'person'>;

function PersonNodeComponent({ data, selected }: NodeProps<PersonFlowNode>) {
  const { person, cardShape, backgroundTemplate, isHighlighted, onSelect } = data;
  const tagStyle = COLOR_TAGS[person.colorTag] ?? COLOR_TAGS.default;
  const lifespan = formatLifespan(person.birthDate, person.deathDate);
  const initials = getInitials(person.fullName);
  const isLiving = !person.deathDate;
  const isClassic = cardShape === 'classic';
  const primaryPhotoUrl = getPrimaryPhotoUrl(person);
  const isActive = selected || isHighlighted;

  return (
    <div
      onClick={() => onSelect(person.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(person.id);
        }
      }}
      className="group relative w-[206px] select-none cursor-pointer"
    >
      {/* 1. TECHNICAL (Working Editor Card: box, shadow, top color bar, status dot) */}
      {backgroundTemplate === 'technical' && (
        <div
          className={[
            'w-full overflow-hidden transition-all duration-200',
            'bg-white dark:bg-slate-900/95',
            isClassic ? 'rounded-xl border-2' : 'rounded-2xl border',
            isActive
              ? 'poster-selected-ring border-emerald-500 dark:border-emerald-400 shadow-lg shadow-emerald-500/15 ring-2 ring-emerald-500/25 -translate-y-0.5'
              : 'border-slate-200/90 dark:border-slate-700/80 shadow-sm group-hover:shadow-md group-hover:border-slate-300 dark:group-hover:border-slate-600',
          ].join(' ')}
        >
          {/* Top Color Accent Bar — flush inside overflow-hidden */}
          <div className={['h-1.5 w-full', tagStyle.accentBar].join(' ')} />

          {/* Compact Centered Vertical Portrait Layout */}
          <div className="flex flex-col items-center px-3 pt-3 pb-3.5 text-center">
            <div className="relative">
              {primaryPhotoUrl ? (
                <img
                  src={primaryPhotoUrl}
                  alt={person.fullName}
                  className={[
                    'h-[136px] w-[136px] object-cover shadow-xs ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-900',
                    isClassic ? 'rounded-xl' : 'rounded-full',
                    tagStyle.ring,
                  ].join(' ')}
                />
              ) : (
                <div
                  className={[
                    'flex h-[136px] w-[136px] items-center justify-center text-3xl font-semibold tracking-wide shadow-xs ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-900',
                    isClassic ? 'rounded-xl font-serif' : 'rounded-full',
                    tagStyle.avatarBg,
                    tagStyle.avatarText,
                    tagStyle.ring,
                  ].join(' ')}
                >
                  {initials}
                </div>
              )}

              {/* Subtle living/deceased indicator dot */}
              <span
                title={isLiving ? 'Osoba żyjąca' : 'Osoba zmarła'}
                className={[
                  'absolute bottom-1 right-1 h-4 w-4 rounded-full border-2 border-white dark:border-slate-900',
                  isLiving ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600',
                ].join(' ')}
              />
            </div>

            <h3
              title={person.fullName}
              className={[
                'mt-2.5 line-clamp-2 w-full text-[15px] font-bold leading-snug text-slate-900 dark:text-slate-100',
                isClassic ? 'font-serif tracking-tight' : '',
              ].join(' ')}
            >
              {person.fullName}
            </h3>

            {lifespan && (
              <p className="mt-0.5 text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
                {lifespan}
              </p>
            )}
          </div>
        </div>
      )}

      {/* 2. VINTAGE / PERGAMIN (Frameless Poster Node: no box, no shadow, no top bar) */}
      {backgroundTemplate === 'vintage' && (
        <div
          className={[
            'flex w-full flex-col items-center rounded-2xl px-2 pt-2.5 pb-2 text-center transition-transform duration-200',
            isActive
              ? 'poster-selected-ring ring-2 ring-[#8C6D46]/70 ring-offset-2 ring-offset-[#F4EFE6] -translate-y-0.5'
              : 'group-hover:-translate-y-0.5',
          ].join(' ')}
        >
          {primaryPhotoUrl ? (
            <img
              src={primaryPhotoUrl}
              alt={person.fullName}
              className="h-[136px] w-[136px] rounded-full border-[1.5px] border-[#8C6D46] object-cover ring-1 ring-[#8C6D46]/35 ring-offset-[3px] ring-offset-[#F4EFE6]"
            />
          ) : (
            <div
              style={{ fontFamily: 'var(--font-cormorant)' }}
              className="flex h-[136px] w-[136px] items-center justify-center rounded-full border-[1.5px] border-[#8C6D46] bg-[#EAE1D2] text-[34px] font-semibold tracking-wider text-[#4A3728] ring-1 ring-[#8C6D46]/35 ring-offset-[3px] ring-offset-[#F4EFE6]"
            >
              {initials}
            </div>
          )}

          <h3
            title={person.fullName}
            style={{ fontFamily: 'var(--font-cormorant)' }}
            className="mt-3 line-clamp-2 w-full text-[20px] font-semibold leading-[1.15] tracking-[0.015em] text-[#2E2218]"
          >
            {person.fullName}
          </h3>

          {lifespan && (
            <p
              style={{ fontFamily: 'var(--font-cormorant)' }}
              className="mt-0.5 text-[13.5px] font-medium italic tracking-[0.08em] text-[#6B543A]"
            >
              {lifespan}
            </p>
          )}
        </div>
      )}

      {/* 3. BOTANICAL / AKWARELA (Frameless Poster Node: Arch Portrait + Lora + Wide-Tracked Years) */}
      {backgroundTemplate === 'botanical' && (
        <div
          className={[
            'flex w-full flex-col items-center rounded-2xl px-2 pt-2 pb-2 text-center transition-transform duration-200',
            isActive
              ? 'poster-selected-ring ring-2 ring-[#2D4C3B]/60 ring-offset-2 ring-offset-[#FAF9F6] -translate-y-0.5'
              : 'group-hover:-translate-y-0.5',
          ].join(' ')}
        >
          {primaryPhotoUrl ? (
            <img
              src={primaryPhotoUrl}
              alt={person.fullName}
              className="h-[146px] w-[124px] rounded-t-full rounded-b-[10px] border-[1.5px] border-[#2D4C3B] object-cover ring-1 ring-[#5F7A61]/30 ring-offset-[3px] ring-offset-[#FAF9F6]"
            />
          ) : (
            <div
              style={{ fontFamily: 'var(--font-lora)' }}
              className="flex h-[146px] w-[124px] items-center justify-center rounded-t-full rounded-b-[10px] border-[1.5px] border-[#2D4C3B] bg-[#EEF2EC] text-[30px] font-medium tracking-wider text-[#2D4C3B] ring-1 ring-[#5F7A61]/30 ring-offset-[3px] ring-offset-[#FAF9F6]"
            >
              {initials}
            </div>
          )}

          <h3
            title={person.fullName}
            style={{ fontFamily: 'var(--font-lora)' }}
            className="mt-2.5 line-clamp-2 w-full text-[15.5px] font-semibold leading-snug text-[#1F3A2E]"
          >
            {person.fullName}
          </h3>

          {lifespan && (
            <p className="mt-0.5 text-[10.5px] font-medium uppercase tracking-widest text-[#5F7A61]">
              {lifespan}
            </p>
          )}
        </div>
      )}

      {/* 4. LUXURY — SZMARAGD I ZŁOTO (Frameless Gala Poster Node: Gold Ring + Cinzel + Muted Gold Years) */}
      {backgroundTemplate === 'luxury' && (
        <div
          className={[
            'flex w-full flex-col items-center rounded-2xl px-2 pt-2.5 pb-2 text-center transition-transform duration-200',
            isActive
              ? 'poster-selected-ring ring-2 ring-[#D4AF37]/80 ring-offset-2 ring-offset-[#10201C] -translate-y-0.5'
              : 'group-hover:-translate-y-0.5',
          ].join(' ')}
        >
          {primaryPhotoUrl ? (
            <img
              src={primaryPhotoUrl}
              alt={person.fullName}
              className="h-[136px] w-[136px] rounded-full border-[1.5px] border-[#D4AF37] object-cover ring-1 ring-[#D4AF37]/45 ring-offset-[3px] ring-offset-[#10201C]"
            />
          ) : (
            <div
              style={{ fontFamily: 'var(--font-cinzel)' }}
              className="flex h-[136px] w-[136px] items-center justify-center rounded-full border-[1.5px] border-[#D4AF37] bg-[#18302A] text-[28px] font-semibold tracking-[0.12em] text-[#D4AF37] ring-1 ring-[#D4AF37]/45 ring-offset-[3px] ring-offset-[#10201C]"
            >
              {initials}
            </div>
          )}

          <h3
            title={person.fullName}
            style={{ fontFamily: 'var(--font-cinzel)' }}
            className="mt-3 line-clamp-2 w-full text-[14px] font-semibold leading-snug tracking-[0.06em] text-[#F3EFE6]"
          >
            {person.fullName}
          </h3>

          {lifespan && (
            <p
              style={{ fontFamily: 'var(--font-cormorant)' }}
              className="mt-0.5 text-[13.5px] font-medium tracking-[0.14em] text-[#C5A059]"
            >
              {lifespan}
            </p>
          )}
        </div>
      )}

      {/* Handles positioned on outer relative wrapper so overflow-hidden never clips them.
          Hidden automatically during print export via `.is-exporting-poster .react-flow__handle`. */}
      <Handle
        type="source"
        position={Position.Top}
        id="child-source"
        title="Połącz z dzieckiem (przeciągnij w górę)"
        className="!h-3 !w-3 !border-2 !border-white dark:!border-slate-900 !bg-slate-400 group-hover:!bg-emerald-500 !opacity-0 group-hover:!opacity-100 transition-opacity"
      />

      <Handle
        type="target"
        position={Position.Bottom}
        id="parent-target"
        title="Połącz z rodzicem (przeciągnij w dół)"
        className="!h-3 !w-3 !border-2 !border-white dark:!border-slate-900 !bg-slate-400 group-hover:!bg-emerald-500 !opacity-0 group-hover:!opacity-100 transition-opacity"
      />

      <Handle
        type="target"
        position={Position.Left}
        id="partner-left"
        style={{ top: 82 }}
        title="Połącz z partnerem (przeciągnij)"
        className="!h-3 !w-3 !border-2 !border-white dark:!border-slate-900 !bg-rose-400 group-hover:!bg-rose-500 !opacity-0 group-hover:!opacity-100 transition-opacity"
      />

      <Handle
        type="source"
        position={Position.Right}
        id="partner-right"
        style={{ top: 82 }}
        title="Połącz z partnerem (przeciągnij)"
        className="!h-3 !w-3 !border-2 !border-white dark:!border-slate-900 !bg-rose-400 group-hover:!bg-rose-500 !opacity-0 group-hover:!opacity-100 transition-opacity"
      />
    </div>
  );
}

export const PersonNode = memo(PersonNodeComponent);
