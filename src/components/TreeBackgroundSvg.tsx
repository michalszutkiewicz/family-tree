import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { BackgroundTemplate, ThemeMode } from '../types/family';
import { NODE_HEIGHT, NODE_WIDTH } from '../utils/layout';
import type { PersonFlowNode } from './PersonNode';

export interface SvgBackdropBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Computes the dynamic padded poster frame around all current cards so both the live
 * backdrop SVG and high-DPI PNG / PDF print exports frame the entire family tree cleanly.
 * Returns `null` for the working `technical` template (which uses the dot grid only).
 */
export function computeBackgroundBounds(
  nodes: Pick<PersonFlowNode, 'position' | 'measured'>[],
  template: BackgroundTemplate
): SvgBackdropBounds | null {
  if (nodes.length === 0 || template === 'technical') return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    const w = node.measured?.width ?? NODE_WIDTH;
    const h = node.measured?.height ?? NODE_HEIGHT;
    if (node.position.x < minX) minX = node.position.x;
    if (node.position.y < minY) minY = node.position.y;
    if (node.position.x + w > maxX) maxX = node.position.x + w;
    if (node.position.y + h > maxY) maxY = node.position.y + h;
  }

  const contentW = Math.max(NODE_WIDTH, maxX - minX);
  const contentH = Math.max(NODE_HEIGHT, maxY - minY);
  const centerX = (minX + maxX) / 2;

  // Generous poster margins; top headroom holds the centered poster title & subtitle cleanly
  const padX = Math.min(220, Math.max(136, Math.round(contentW * 0.095)));
  const padTop = 238;
  const padBottom = 118;

  const rawWidth = Math.round(contentW + padX * 2);
  const width = Math.max(760, rawWidth);
  const x = Math.round(centerX - width / 2);
  const y = Math.round(minY - padTop);
  const height = Math.round(contentH + padTop + padBottom);

  return { x, y, width, height, minX, maxX, minY, maxY };
}

interface TreeBackgroundSvgProps {
  nodes: PersonFlowNode[];
  template: BackgroundTemplate;
  theme: ThemeMode;
  posterTitle?: string;
  posterSubtitle?: string;
}

/**
 * Portals fine-art vector poster backdrops & headers directly inside React Flow's
 * `.react-flow__viewport` layer underneath edges & nodes so they pan, zoom, adapt live
 * to card changes, and render crisply in high-DPI PNG / PDF exports.
 */
export function TreeBackgroundSvg({
  nodes,
  template,
  posterTitle,
  posterSubtitle,
}: TreeBackgroundSvgProps) {
  const [viewportEl, setViewportEl] = useState<Element | null>(null);

  useEffect(() => {
    const findViewport = () => document.querySelector('.react-flow__viewport');
    const existing = findViewport();
    if (existing) {
      setViewportEl(existing);
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      setViewportEl(findViewport());
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const bounds = useMemo(
    () => computeBackgroundBounds(nodes, template),
    [nodes, template]
  );

  if (!viewportEl || template === 'technical' || !bounds) {
    return null;
  }

  const resolvedTitle = (posterTitle ?? 'Drzewo Genealogiczne').trim();
  const resolvedSubtitle = (posterSubtitle ?? '').trim();

  return createPortal(
    <div
      className="family-svg-backdrop"
      style={{
        position: 'absolute',
        left: `${bounds.x}px`,
        top: `${bounds.y}px`,
        width: `${bounds.width}px`,
        height: `${bounds.height}px`,
        pointerEvents: 'none',
        zIndex: 0,
        transition:
          'left 240ms ease-out, top 240ms ease-out, width 240ms ease-out, height 240ms ease-out',
      }}
    >
      {template === 'vintage' && (
        <>
          <VintagePosterFrameSvg width={bounds.width} height={bounds.height} />
          <VintagePosterHeader title={resolvedTitle} subtitle={resolvedSubtitle} />
        </>
      )}

      {template === 'botanical' && (
        <>
          <BotanicalPosterFrameSvg width={bounds.width} height={bounds.height} />
          <BotanicalPosterHeader title={resolvedTitle} subtitle={resolvedSubtitle} />
        </>
      )}

      {template === 'luxury' && (
        <>
          <LuxuryPosterFrameSvg width={bounds.width} height={bounds.height} />
          <LuxuryPosterHeader title={resolvedTitle} subtitle={resolvedSubtitle} />
        </>
      )}
    </div>,
    viewportEl
  );
}

/* ============================================================================
   TEMPLATE 2: VINTAGE / PERGAMIN (Warm Paper Grain + Double Ornamental Frame)
   ============================================================================ */

function VintagePosterFrameSvg({ width, height }: { width: number; height: number }) {
  const m = 22;
  const inner = 32;
  const cx = width / 2;

  const cornerFlourish = (
    <g>
      {/* Crisp double archival corner lines */}
      <path
        d="M 22 72 L 22 22 L 72 22"
        fill="none"
        stroke="#6B543A"
        strokeWidth={2}
        strokeOpacity={0.78}
      />
      <path
        d="M 32 62 L 32 32 L 62 32"
        fill="none"
        stroke="#8C6D46"
        strokeWidth={1.1}
        strokeOpacity={0.62}
      />
      {/* Corner rosette / inlaid diamond */}
      <path
        d="M 32 26 L 38 32 L 32 38 L 26 32 Z"
        fill="#F4EFE6"
        stroke="#6B543A"
        strokeWidth={1.2}
        strokeOpacity={0.8}
      />
      <circle cx="32" cy="32" r="2" fill="#8C6D46" fillOpacity={0.85} />
      {/* Delicate curved corner scrolls */}
      <path
        d="M 42 42 C 52 38, 62 40, 70 46 C 60 48, 50 48, 42 42 Z"
        fill="#8C6D46"
        fillOpacity={0.18}
        stroke="#6B543A"
        strokeWidth={0.9}
        strokeOpacity={0.55}
      />
      <path
        d="M 42 42 C 38 52, 40 62, 46 70 C 48 60, 48 50, 42 42 Z"
        fill="#8C6D46"
        fillOpacity={0.18}
        stroke="#6B543A"
        strokeWidth={0.9}
        strokeOpacity={0.55}
      />
    </g>
  );

  const edgeMedallion = (
    <g>
      <path d="M -42 0 L -10 0 M 10 0 L 42 0" stroke="#6B543A" strokeWidth={1.2} strokeOpacity={0.65} />
      <path
        d="M 0 -6 L 7 0 L 0 6 L -7 0 Z"
        fill="#F4EFE6"
        stroke="#6B543A"
        strokeWidth={1.2}
        strokeOpacity={0.8}
      />
      <circle cx="0" cy="0" r="2" fill="#8C6D46" />
      <circle cx="-18" cy="0" r="1.5" fill="#6B543A" fillOpacity={0.6} />
      <circle cx="18" cy="0" r="1.5" fill="#6B543A" fillOpacity={0.6} />
    </g>
  );

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        {/* Subtle handmade paper grain */}
        <filter id="vintage-paper-noise" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.72"
            numOctaves="3"
            stitchTiles="stitch"
            result="noise"
          />
          <feColorMatrix type="saturate" values="0" in="noise" result="grayNoise" />
        </filter>
        {/* Warm archival edge vignette */}
        <radialGradient id="vintage-paper-vignette" cx="50%" cy="48%" r="64%">
          <stop offset="68%" stopColor="#F4EFE6" stopOpacity="0" />
          <stop offset="100%" stopColor="#D9CBB4" stopOpacity="0.34" />
        </radialGradient>
      </defs>

      {/* Base paper tone + warm vignette + ultra-light grain */}
      <rect x={0} y={0} width={width} height={height} fill="#F4EFE6" />
      <rect x={0} y={0} width={width} height={height} fill="url(#vintage-paper-vignette)" />
      <rect
        x={0}
        y={0}
        width={width}
        height={height}
        filter="url(#vintage-paper-noise)"
        opacity={0.045}
      />

      {/* Double ornamental border */}
      <rect
        x={m}
        y={m}
        width={Math.max(0, width - m * 2)}
        height={Math.max(0, height - m * 2)}
        rx={2}
        fill="none"
        stroke="#6B543A"
        strokeWidth={1.6}
        strokeOpacity={0.65}
      />
      <rect
        x={inner}
        y={inner}
        width={Math.max(0, width - inner * 2)}
        height={Math.max(0, height - inner * 2)}
        rx={1}
        fill="none"
        stroke="#8C6D46"
        strokeWidth={0.9}
        strokeOpacity={0.5}
      />

      {/* Top & bottom center filigree */}
      <g transform={`translate(${cx}, ${m})`}>{edgeMedallion}</g>
      <g transform={`translate(${cx}, ${height - m})`}>{edgeMedallion}</g>

      {/* 4 symmetric corners */}
      <g>{cornerFlourish}</g>
      <g transform={`translate(${width}, 0) scale(-1, 1)`}>{cornerFlourish}</g>
      <g transform={`translate(0, ${height}) scale(1, -1)`}>{cornerFlourish}</g>
      <g transform={`translate(${width}, ${height}) scale(-1, -1)`}>{cornerFlourish}</g>
    </svg>
  );
}

function VintagePosterHeader({ title, subtitle }: { title: string; subtitle: string }) {
  if (!title && !subtitle) return null;
  return (
    <div className="absolute top-[52px] right-[88px] left-[88px] flex flex-col items-center text-center">
      {title && (
        <h2
          style={{ fontFamily: 'var(--font-cormorant)' }}
          className="text-[44px] leading-[1.08] font-semibold tracking-[0.06em] text-[#2E2218]"
        >
          {title}
        </h2>
      )}
      <div className="my-2.5 flex items-center justify-center gap-3">
        <span className="h-[1px] w-20 bg-[#8C6D46]/55" />
        <svg viewBox="0 0 18 12" className="h-3 w-4.5 text-[#8C6D46]" aria-hidden="true">
          <path d="M 9 1 L 15 6 L 9 11 L 3 6 Z" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="9" cy="6" r="1.5" fill="currentColor" />
        </svg>
        <span className="h-[1px] w-20 bg-[#8C6D46]/55" />
      </div>
      {subtitle && (
        <p
          style={{ fontFamily: 'var(--font-cormorant)' }}
          className="text-[22px] leading-snug font-medium italic tracking-[0.1em] text-[#6B543A]"
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

/* ============================================================================
   TEMPLATE 3: BOTANICAL / AKWARELA (Off-White + Watercolor Sage & Bottle-Green Corner Sprigs)
   ============================================================================ */

function BotanicalPosterFrameSvg({ width, height }: { width: number; height: number }) {
  const m = 28;
  const cx = width / 2;

  const botanicalCorner = (
    <g>
      {/* Soft watercolor sage washes behind leaves */}
      <ellipse cx="64" cy="58" rx="52" ry="34" transform="rotate(-18 64 58)" fill="#5F7A61" fillOpacity={0.07} />
      <ellipse cx="42" cy="96" rx="34" ry="48" transform="rotate(14 42 96)" fill="#2D4C3B" fillOpacity={0.055} />

      {/* Main curving eucalyptus / olive stems */}
      <path
        d="M 24 24 C 74 30, 128 52, 182 96"
        fill="none"
        stroke="#2D4C3B"
        strokeWidth={1.35}
        strokeLinecap="round"
        strokeOpacity={0.55}
      />
      <path
        d="M 26 26 C 36 78, 56 132, 98 184"
        fill="none"
        stroke="#4A6B53"
        strokeWidth={1.2}
        strokeLinecap="round"
        strokeOpacity={0.5}
      />
      <path
        d="M 76 40 C 118 28, 162 24, 214 30"
        fill="none"
        stroke="#5F7A61"
        strokeWidth={1}
        strokeLinecap="round"
        strokeOpacity={0.45}
      />
      <path
        d="M 42 84 C 28 128, 24 170, 32 218"
        fill="none"
        stroke="#5F7A61"
        strokeWidth={1}
        strokeLinecap="round"
        strokeOpacity={0.45}
      />

      {/* Watercolor-tinted dark-green & sage leaves along upper bough */}
      <g fill="#2D4C3B" fillOpacity={0.14} stroke="#2D4C3B" strokeWidth={1.05} strokeOpacity={0.46}>
        <path d="M 68 38 C 78 18, 102 15, 114 28 C 98 38, 82 42, 68 38 Z" />
        <path d="M 116 56 C 130 36, 154 36, 164 50 C 146 60, 130 62, 116 56 Z" />
        <path d="M 152 78 C 168 64, 190 68, 196 84 C 178 88, 164 86, 152 78 Z" />
        <path d="M 106 50 C 94 64, 96 84, 112 90 C 120 74, 118 60, 106 50 Z" />
      </g>
      <g fill="#5F7A61" fillOpacity={0.16} stroke="#4A6B53" strokeWidth={0.95} strokeOpacity={0.42}>
        <path d="M 154 28 C 170 12, 194 14, 206 26 C 190 34, 170 34, 154 28 Z" />
        <path d="M 40 72 C 20 82, 16 104, 30 116 C 40 100, 44 86, 40 72 Z" />
        <path d="M 60 116 C 42 132, 44 154, 58 164 C 66 146, 68 130, 60 116 Z" />
        <path d="M 82 152 C 68 170, 74 190, 90 194 C 94 178, 92 162, 82 152 Z" />
        <path d="M 52 106 C 68 94, 88 98, 94 112 C 78 118, 64 116, 52 106 Z" />
        <path d="M 32 162 C 16 176, 18 198, 30 210 C 38 194, 38 178, 32 162 Z" />
      </g>

      {/* Delicate leaf veins & tiny sage buds */}
      <g fill="#2D4C3B" fillOpacity={0.42}>
        <circle cx="188" cy="100" r="2.2" />
        <circle cx="102" cy="189" r="2.2" />
        <circle cx="220" cy="32" r="1.8" />
        <circle cx="34" cy="224" r="1.8" />
      </g>
    </g>
  );

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="h-full w-full overflow-visible"
      aria-hidden="true"
    >
      {/* Off-white museum cotton background */}
      <rect x={0} y={0} width={width} height={height} fill="#FAF9F6" />

      {/* Minimal delicate sage frame */}
      <rect
        x={m}
        y={m}
        width={Math.max(0, width - m * 2)}
        height={Math.max(0, height - m * 2)}
        rx={4}
        fill="none"
        stroke="#4A6B53"
        strokeWidth={1.1}
        strokeOpacity={0.34}
      />

      {/* Subtle bottom center botanical sprig accent */}
      <g transform={`translate(${cx}, ${height - m})`} opacity={0.55}>
        <path d="M -32 0 L -8 0 M 8 0 L 32 0" stroke="#4A6B53" strokeWidth={1} />
        <path
          d="M 0 0 C -5 -5, -12 -5, -15 0 C -12 5, -5 5, 0 0 Z"
          fill="#5F7A61"
          fillOpacity={0.28}
          stroke="#2D4C3B"
          strokeWidth={0.9}
        />
        <path
          d="M 0 0 C 5 -5, 12 -5, 15 0 C 12 5, 5 5, 0 0 Z"
          fill="#5F7A61"
          fillOpacity={0.28}
          stroke="#2D4C3B"
          strokeWidth={0.9}
        />
      </g>

      {/* 4 botanical corner sprays */}
      <g>{botanicalCorner}</g>
      <g transform={`translate(${width}, 0) scale(-1, 1)`}>{botanicalCorner}</g>
      <g transform={`translate(0, ${height}) scale(1, -1)`}>{botanicalCorner}</g>
      <g transform={`translate(${width}, ${height}) scale(-1, -1)`}>{botanicalCorner}</g>
    </svg>
  );
}

function BotanicalPosterHeader({ title, subtitle }: { title: string; subtitle: string }) {
  if (!title && !subtitle) return null;
  return (
    <div className="absolute top-[56px] right-[120px] left-[120px] flex flex-col items-center text-center">
      {title && (
        <h2
          style={{ fontFamily: 'var(--font-lora)' }}
          className="text-[36px] leading-[1.14] font-semibold tracking-[0.04em] text-[#1F3A2E]"
        >
          {title}
        </h2>
      )}
      <div className="my-2.5 flex items-center justify-center gap-2.5 text-[#4A6B53]">
        <span className="h-[1px] w-16 bg-[#5F7A61]/45" />
        <svg viewBox="0 0 28 12" className="h-3 w-7" aria-hidden="true">
          <path
            d="M 14 6 C 10 2, 5 2, 2 6 C 5 10, 10 10, 14 6 Z"
            fill="#5F7A61"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1"
          />
          <path
            d="M 14 6 C 18 2, 23 2, 26 6 C 23 10, 18 10, 14 6 Z"
            fill="#5F7A61"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1"
          />
        </svg>
        <span className="h-[1px] w-16 bg-[#5F7A61]/45" />
      </div>
      {subtitle && (
        <p
          style={{ fontFamily: 'var(--font-lora)' }}
          className="text-[13px] font-medium uppercase tracking-[0.26em] text-[#5F7A61]"
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

/* ============================================================================
   TEMPLATE 4: LUXURY — SZMARAGD / GRANAT I ZŁOTO (Deep Matte Emerald + Double Gold Frame)
   ============================================================================ */

function LuxuryPosterFrameSvg({ width, height }: { width: number; height: number }) {
  const m = 22;
  const inner = 31;
  const cx = width / 2;

  const goldCorner = (
    <g>
      {/* Crisp Art Deco double gold bracket */}
      <path
        d="M 22 68 L 22 22 L 68 22"
        fill="none"
        stroke="#D4AF37"
        strokeWidth={2}
        strokeOpacity={0.92}
      />
      <path
        d="M 31 58 L 31 31 L 58 31"
        fill="none"
        stroke="#D4AF37"
        strokeWidth={1}
        strokeOpacity={0.62}
      />
      {/* Corner geometric gold square & diamond */}
      <rect
        x={22}
        y={22}
        width={9}
        height={9}
        fill="#10201C"
        stroke="#D4AF37"
        strokeWidth={1.1}
        strokeOpacity={0.85}
      />
      <path
        d="M 39 34 L 44 39 L 39 44 L 34 39 Z"
        fill="#D4AF37"
        fillOpacity={0.68}
      />
    </g>
  );

  const goldCrest = (
    <g>
      <path d="M -46 0 L -12 0 M 12 0 L 46 0" stroke="#D4AF37" strokeWidth={1.1} strokeOpacity={0.75} />
      <path
        d="M 0 -6 L 8 0 L 0 6 L -8 0 Z"
        fill="#10201C"
        stroke="#D4AF37"
        strokeWidth={1.25}
      />
      <path d="M 0 -2.5 L 3 0 L 0 2.5 L -3 0 Z" fill="#D4AF37" />
    </g>
  );

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="luxury-emerald-glow" cx="50%" cy="46%" r="65%">
          <stop offset="0%" stopColor="#162D27" />
          <stop offset="68%" stopColor="#10201C" />
          <stop offset="100%" stopColor="#0B1714" />
        </radialGradient>
      </defs>

      {/* Deep matte bottle-green / dark navy gala background */}
      <rect x={0} y={0} width={width} height={height} fill="url(#luxury-emerald-glow)" />

      {/* Minimalist double gold frame */}
      <rect
        x={m}
        y={m}
        width={Math.max(0, width - m * 2)}
        height={Math.max(0, height - m * 2)}
        fill="none"
        stroke="#D4AF37"
        strokeWidth={1.5}
        strokeOpacity={0.78}
      />
      <rect
        x={inner}
        y={inner}
        width={Math.max(0, width - inner * 2)}
        height={Math.max(0, height - inner * 2)}
        fill="none"
        stroke="#D4AF37"
        strokeWidth={0.85}
        strokeOpacity={0.42}
      />

      {/* Top & bottom gold crests */}
      <g transform={`translate(${cx}, ${m})`}>{goldCrest}</g>
      <g transform={`translate(${cx}, ${height - m})`}>{goldCrest}</g>

      {/* 4 symmetric Art Deco gold corners */}
      <g>{goldCorner}</g>
      <g transform={`translate(${width}, 0) scale(-1, 1)`}>{goldCorner}</g>
      <g transform={`translate(0, ${height}) scale(1, -1)`}>{goldCorner}</g>
      <g transform={`translate(${width}, ${height}) scale(-1, -1)`}>{goldCorner}</g>
    </svg>
  );
}

function LuxuryPosterHeader({ title, subtitle }: { title: string; subtitle: string }) {
  if (!title && !subtitle) return null;
  return (
    <div className="absolute top-[56px] right-[88px] left-[88px] flex flex-col items-center text-center">
      {title && (
        <h2
          style={{ fontFamily: 'var(--font-cinzel)' }}
          className="text-[34px] leading-[1.15] font-semibold uppercase tracking-[0.18em] text-[#F3EFE6]"
        >
          {title}
        </h2>
      )}
      <div className="my-3 flex items-center justify-center gap-3">
        <span className="h-[1px] w-24 bg-[#D4AF37]/65" />
        <svg viewBox="0 0 14 14" className="h-3 w-3 text-[#D4AF37]" aria-hidden="true">
          <path d="M 7 1 L 13 7 L 7 13 L 1 7 Z" fill="currentColor" />
        </svg>
        <span className="h-[1px] w-24 bg-[#D4AF37]/65" />
      </div>
      {subtitle && (
        <p
          style={{ fontFamily: 'var(--font-cormorant)' }}
          className="text-[21px] leading-snug font-medium italic tracking-[0.14em] text-[#C5A059]"
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
