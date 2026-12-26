import { memo, useEffect, useState } from 'react';
import {
  EdgeLabelRenderer,
  getSmoothStepPath,
  getStraightPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import { CalendarHeart, Check, Trash2, X } from 'lucide-react';
import { extractYear, formatDateDisplay } from '../utils/dates';

export interface PartnerEdgeData extends Record<string, unknown> {
  kind: 'partner';
  relationshipId: string;
  relationshipIds: string[];
  hasChildren: boolean;
  marriageDate?: string;
  coupleLabel?: string;
  strokeColor: string;
  strokeWidth?: number;
  onDelete: (relationshipIds: string[]) => void;
  onUpdateMarriageDate: (marriageDate?: string) => void;
}

export interface FamilyDropEdgeData extends Record<string, unknown> {
  kind: 'family-drop';
  relationshipIds: string[];
  isAdoptive: boolean;
  isStandardBottomUp: boolean;
  trunkX: number;
  trunkStartY: number;
  busY: number;
  busStartX: number;
  busEndX: number;
  childX: number;
  childY: number;
  drawTrunk: boolean;
  drawBus: boolean;
  strokeColor: string;
  strokeWidth?: number;
  haloColor?: string;
  onDelete: (relationshipIds: string[]) => void;
}

export type FamilyEdgeData = PartnerEdgeData | FamilyDropEdgeData;
export type FamilyFlowEdge = Edge<FamilyEdgeData, 'family'>;

/** Minimal interlocking rings icon for discreet marriage date badges */
function RingsIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 14"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      className={className}
      aria-hidden="true"
    >
      <circle cx="7" cy="7" r="4.5" />
      <circle cx="13" cy="7" r="4.5" />
    </svg>
  );
}

function FamilyEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
}: EdgeProps<FamilyFlowEdge>) {
  const [isEditingMarriage, setIsEditingMarriage] = useState(false);
  const [marriageDraft, setMarriageDraft] = useState('');

  const partnerMarriageDate = data?.kind === 'partner' ? data.marriageDate : undefined;

  useEffect(() => {
    if (!selected) {
      setIsEditingMarriage(false);
    }
  }, [selected]);

  useEffect(() => {
    setMarriageDraft(partnerMarriageDate ?? '');
  }, [partnerMarriageDate, isEditingMarriage]);

  if (!data) return null;

  const baseColor = data.strokeColor;
  const activeColor = selected ? '#10b981' : baseColor;
  const baseStrokeWidth = data.strokeWidth ?? 2;
  const selectedStrokeWidth = baseStrokeWidth + 0.75;
  const junctionRadius = baseStrokeWidth <= 1.5 ? 2.2 : 2.8;
  const childDotRadius = baseStrokeWidth <= 1.5 ? 2.0 : 2.5;
  const pillStyle = {
    backgroundColor: 'var(--poster-pill-bg)',
    borderColor: 'var(--poster-pill-border)',
    color: 'var(--poster-pill-text)',
  };

  // 1. Classic Straight Horizontal Partner Line + Discreet Marriage Year + Quick Inline Editor
  if (data.kind === 'partner') {
    const [edgePath, midX, midY] = getStraightPath({
      sourceX,
      sourceY,
      targetX,
      targetY,
    });

    const marriageYear = extractYear(data.marriageDate);
    const fullMarriageDisplay = formatDateDisplay(data.marriageDate);

    return (
      <>
        <g className="react-flow__edge-path-group">
          <path
            d={edgePath}
            fill="none"
            stroke="transparent"
            strokeWidth={24}
            className="react-flow__edge-interaction"
          />
          <path
            id={id}
            d={edgePath}
            fill="none"
            stroke={activeColor}
            strokeWidth={selected ? selectedStrokeWidth : baseStrokeWidth}
            strokeLinecap="square"
          />
          {data.hasChildren && (
            <circle cx={midX} cy={midY} r={junctionRadius} fill={activeColor} />
          )}
        </g>

        <EdgeLabelRenderer>
          {/* Discreet marriage year pill placed cleanly beneath the horizontal partner line
              so it never interferes with the upward inverted-T trunk */}
          {marriageYear && !isEditingMarriage && (
            <div
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${midX}px, ${midY + 18}px)`,
                pointerEvents: 'all',
                zIndex: selected ? 900 : 18,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              className="nodrag nopan"
            >
              <button
                type="button"
                title={`Data ślubu: ${fullMarriageDisplay} (kliknij, aby edytować)`}
                onClick={(e) => {
                  e.stopPropagation();
                  setMarriageDraft(data.marriageDate ?? '');
                  setIsEditingMarriage(true);
                }}
                style={pillStyle}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium tracking-wide shadow-2xs backdrop-blur-xs transition hover:opacity-90"
              >
                <RingsIcon className="h-2.5 w-3.5 opacity-80" />
                <span>{marriageYear}</span>
              </button>
            </div>
          )}

          {/* Selected partner line quick toolbar: Edit Marriage Date + Delete */}
          {selected && !isEditingMarriage && (
            <div
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${midX}px, ${midY - 22}px)`,
                pointerEvents: 'all',
                zIndex: 1000,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              className="nodrag nopan poster-edit-chrome flex items-center gap-1.5"
            >
              <button
                type="button"
                aria-label="Edytuj datę ślubu"
                title={
                  data.marriageDate
                    ? `Data ślubu: ${fullMarriageDisplay} — kliknij, aby zmienić`
                    : 'Dodaj datę ślubu'
                }
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setMarriageDraft(data.marriageDate ?? '');
                  setIsEditingMarriage(true);
                }}
                className="flex h-7 cursor-pointer items-center gap-1 rounded-full border border-[#6b4f3a]/35 bg-white px-2.5 text-[11px] font-medium text-[#4a3728] shadow-md transition hover:bg-[#faf8f5] dark:border-slate-700 dark:bg-slate-900 dark:text-[#d7c4b3] dark:hover:bg-slate-800"
              >
                <CalendarHeart className="h-3.5 w-3.5 text-[#6b4f3a] dark:text-amber-300" />
                <span>{data.marriageDate ? 'Ślub' : 'Data ślubu'}</span>
              </button>

              <button
                type="button"
                aria-label="Usuń relację"
                title="Usuń to połączenie (Delete)"
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  data.onDelete(data.relationshipIds);
                }}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-red-200 bg-white text-red-600 shadow-md transition hover:scale-105 hover:bg-red-50 active:scale-95 dark:border-red-800 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Inline quick marriage date editor popover directly on the partner edge */}
          {isEditingMarriage && (
            <div
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${midX}px, ${midY + 4}px)`,
                pointerEvents: 'all',
                zIndex: 1100,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="nodrag nopan poster-edit-chrome w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <CalendarHeart className="h-3.5 w-3.5 text-[#6b4f3a] dark:text-amber-300" />
                  Data ślubu
                </span>
                <button
                  type="button"
                  aria-label="Zamknij edycję daty ślubu"
                  onClick={() => setIsEditingMarriage(false)}
                  className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {data.coupleLabel && (
                <p className="mb-2 truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {data.coupleLabel}
                </p>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  data.onUpdateMarriageDate(marriageDraft);
                  setIsEditingMarriage(false);
                }}
                className="space-y-2"
              >
                <input
                  type="text"
                  autoFocus
                  placeholder="np. 1995-06-18 lub 1995"
                  value={marriageDraft}
                  onChange={(e) => setMarriageDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <div className="flex items-center justify-between gap-1.5">
                  {data.marriageDate ? (
                    <button
                      type="button"
                      onClick={() => {
                        data.onUpdateMarriageDate(undefined);
                        setIsEditingMarriage(false);
                      }}
                      className="rounded-lg px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                    >
                      Wyczyść
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400">RRRR-MM-DD lub RRRR</span>
                  )}
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#1f3a2e] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#2d4c3b] dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    <Check className="h-3 w-3" />
                    Zapisz
                  </button>
                </div>
              </form>
            </div>
          )}
        </EdgeLabelRenderer>
      </>
    );
  }

  // 2. Inverted Orthogonal "T" Trunk (rising UPWARD) + Horizontal Bus Bar + Upward Child Stem
  const {
    isAdoptive,
    isStandardBottomUp,
    trunkX,
    trunkStartY,
    busY,
    busStartX,
    busEndX,
    childX,
    childY,
    drawTrunk,
    drawBus,
  } = data;

  if (!isStandardBottomUp) {
    const [fallbackPath, labelX, labelY] = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      borderRadius: 0,
    });

    return (
      <>
        <g>
          <path
            d={fallbackPath}
            fill="none"
            stroke="transparent"
            strokeWidth={22}
            className="react-flow__edge-interaction"
          />
          <path
            id={id}
            d={fallbackPath}
            fill="none"
            stroke={activeColor}
            strokeWidth={selected ? selectedStrokeWidth : baseStrokeWidth}
            strokeDasharray={isAdoptive ? '6 4' : undefined}
          />
        </g>

        <EdgeLabelRenderer>
          {isAdoptive && (
            <div
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                pointerEvents: 'none',
                zIndex: 20,
              }}
              className="nodrag nopan"
            >
              <span
                style={pillStyle}
                className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-medium shadow-2xs"
              >
                adopcja
              </span>
            </div>
          )}

          {selected && (
            <div
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY + (isAdoptive ? 26 : 0)}px)`,
                pointerEvents: 'all',
                zIndex: 1000,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              className="nodrag nopan poster-edit-chrome"
            >
              <button
                type="button"
                aria-label="Usuń relację"
                title="Usuń to połączenie (Delete)"
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  data.onDelete(data.relationshipIds);
                }}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-red-200 bg-white text-red-600 shadow-md transition hover:scale-105 hover:bg-red-50 active:scale-95 dark:border-red-800 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </EdgeLabelRenderer>
      </>
    );
  }

  const trunkPath = `M ${trunkX} ${trunkStartY} L ${trunkX} ${busY}`;
  const trunkHaloPath =
    trunkStartY - busY > 12 ? `M ${trunkX} ${trunkStartY - 4} L ${trunkX} ${busY + 4}` : null;
  const busPath = `M ${busStartX} ${busY} L ${busEndX} ${busY}`;
  const childRisePath = `M ${childX} ${busY} L ${childX} ${childY}`;
  const childHaloPath =
    busY - childY > 12 ? `M ${childX} ${busY - 4} L ${childX} ${childY + 4}` : null;
  const selectedHighlightPath = `M ${trunkX} ${busY} L ${childX} ${busY} L ${childX} ${childY}`;

  const adoptiveBadgeY = Math.min(busY - 18, childY + 24);
  const trashY = isAdoptive
    ? Math.min(busY - 12, Math.max(adoptiveBadgeY + 28, Math.round((busY + adoptiveBadgeY) / 2)))
    : Math.round((busY + childY) / 2);

  return (
    <>
      <g>
        {/* 1. Single vertical trunk rising UPWARD from couple midpoint (or single parent top) to bus bar.
               Rendered with subtle background-colored casing halo so any unrelated crossing is visually unmistakable. */}
        {drawTrunk && (
          <>
            {data.haloColor && trunkHaloPath && (
              <path
                d={trunkHaloPath}
                fill="none"
                stroke={data.haloColor}
                strokeWidth={6}
                strokeOpacity={0.92}
                strokeLinecap="butt"
                style={{ pointerEvents: 'none' }}
              />
            )}
            <path
              d={trunkPath}
              fill="none"
              stroke={baseColor}
              strokeWidth={baseStrokeWidth}
              strokeLinecap="square"
              style={{ pointerEvents: 'none' }}
            />
          </>
        )}

        {/* 2. Single horizontal collector bus bar beneath the children row + crisp T-junction dot */}
        {drawBus && busEndX > busStartX && (
          <>
            {data.haloColor && (
              <path
                d={busPath}
                fill="none"
                stroke={data.haloColor}
                strokeWidth={6}
                strokeOpacity={0.85}
                strokeLinecap="butt"
                style={{ pointerEvents: 'none' }}
              />
            )}
            <path
              d={busPath}
              fill="none"
              stroke={baseColor}
              strokeWidth={baseStrokeWidth}
              strokeLinecap="square"
              style={{ pointerEvents: 'none' }}
            />
            <circle
              cx={trunkX}
              cy={busY}
              r={junctionRadius}
              fill={baseColor}
              style={{ pointerEvents: 'none' }}
            />
          </>
        )}

        {/* 3. Wide invisible hit target on this child's upward stem for easy clicking */}
        <path
          d={childRisePath}
          fill="none"
          stroke="transparent"
          strokeWidth={24}
          className="react-flow__edge-interaction"
        />

        {/* 4. Subtle crossing halo on child vertical drop stem */}
        {data.haloColor && childHaloPath && (
          <path
            d={childHaloPath}
            fill="none"
            stroke={data.haloColor}
            strokeWidth={6}
            strokeOpacity={0.92}
            strokeLinecap="butt"
            style={{ pointerEvents: 'none' }}
          />
        )}

        {/* 5. Selected highlight overlay on this child's branch */}
        {selected && (
          <path
            d={selectedHighlightPath}
            fill="none"
            stroke="#10b981"
            strokeWidth={selectedStrokeWidth}
            strokeDasharray={isAdoptive ? '6 4' : undefined}
            strokeLinejoin="miter"
          />
        )}

        {/* 6. Child's upward vertical stem — solid for biological, dashed ONLY here for adoptive */}
        {!selected && (
          <path
            id={id}
            d={childRisePath}
            fill="none"
            stroke={baseColor}
            strokeWidth={baseStrokeWidth}
            strokeDasharray={isAdoptive ? '6 4' : undefined}
            strokeLinecap="butt"
          />
        )}

        {/* 7. Crisp connection dot where child's vertical stem joins its own horizontal bus bar */}
        {busEndX > busStartX && (
          <circle
            cx={childX}
            cy={busY}
            r={childDotRadius}
            fill={selected ? '#10b981' : baseColor}
            style={{ pointerEvents: 'none' }}
          />
        )}
      </g>

      <EdgeLabelRenderer>
        {isAdoptive && (
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${childX}px, ${adoptiveBadgeY}px)`,
              pointerEvents: 'none',
              zIndex: 20,
            }}
            className="nodrag nopan"
          >
            <span
              style={pillStyle}
              className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-medium tracking-wide shadow-2xs backdrop-blur-xs"
            >
              adopcja
            </span>
          </div>
        )}

        {selected && (
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${childX}px, ${trashY}px)`,
              pointerEvents: 'all',
              zIndex: 1000,
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="nodrag nopan poster-edit-chrome"
          >
            <button
              type="button"
              aria-label="Usuń relację"
              title="Usuń to połączenie (Delete)"
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                data.onDelete(data.relationshipIds);
              }}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-red-200 bg-white text-red-600 shadow-md transition hover:scale-105 hover:bg-red-50 active:scale-95 dark:border-red-800 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </EdgeLabelRenderer>
    </>
  );
}

export const FamilyEdge = memo(FamilyEdgeComponent);
