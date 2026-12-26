import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  getNodesBounds,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type OnNodeDrag,
} from '@xyflow/react';
import { toPng } from 'html-to-image';
import { GitBranch, Plus, RotateCcw, Sparkles, Trees } from 'lucide-react';
import type {
  Person,
  Position,
  Relationship,
  RelationshipType,
  TreeSettings,
} from '../types/family';
import { NODE_HEIGHT, NODE_WIDTH } from '../utils/layout';
import { buildOrthogonalFamilyEdges } from '../utils/orthogonalEdges';
import {
  COLOR_TAGS,
  getBackgroundTemplateMeta,
  getCanvasBackgroundColor,
  isPosterTemplate,
  resolveTemplateEdgeAppearance,
} from '../utils/styles';
import { FamilyEdge, type FamilyFlowEdge } from './FamilyEdge';
import { PersonNode, type PersonFlowNode, type PersonNodeData } from './PersonNode';
import { computeBackgroundBounds, TreeBackgroundSvg } from './TreeBackgroundSvg';

export interface PosterExportOptions {
  format: 'png' | 'pdf';
  pixelRatio: 3 | 4;
  paperSize: 'a3' | 'a2';
  fileName?: string;
}

export interface CanvasHandle {
  focusPerson: (personId: string, sidebarOpen?: boolean) => void;
  fitAll: () => void;
  exportPoster: (options: PosterExportOptions) => Promise<boolean>;
  getMeasuredDimensions: () => Record<string, { width: number; height: number }>;
}

interface CanvasProps {
  people: Person[];
  relationships: Relationship[];
  settings: TreeSettings;
  selectedPersonId: string | null;
  highlightedPersonId: string | null;
  subtreeFilterLabel: string | null;
  totalPeopleCount: number;
  onSelectPerson: (personId: string | null) => void;
  onClearSubtreeFilter: () => void;
  onUpdatePersonPosition: (personId: string, position: Position) => void;
  onConnectRelation: (sourceId: string, targetId: string, type: RelationshipType) => boolean;
  onDeleteRelationships: (relationshipIds: string[]) => void;
  onUpdateMarriageDate: (relationshipId: string, marriageDate?: string) => void;
  onAddFirstPerson: () => void;
  onLoadSample: () => void;
}

const nodeTypes = {
  person: PersonNode,
};

const edgeTypes = {
  family: FamilyEdge,
};

function sanitizeFileSlug(name?: string): string {
  const cleaned = (name ?? 'drzewo-genealogiczne')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'drzewo-genealogiczne';
}

function waitForNextFrames(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => resolve());
    });
  });
}

export const Canvas = forwardRef<CanvasHandle, CanvasProps>(function Canvas(
  {
    people,
    relationships,
    settings,
    selectedPersonId,
    highlightedPersonId,
    subtreeFilterLabel,
    totalPeopleCount,
    onSelectPerson,
    onClearSubtreeFilter,
    onUpdatePersonPosition,
    onConnectRelation,
    onDeleteRelationships,
    onUpdateMarriageDate,
    onAddFirstPerson,
    onLoadSample,
  },
  ref
) {
  const reactFlowInstance = useReactFlow();
  const canvasRootRef = useRef<HTMLDivElement | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  const personById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const templateMeta = getBackgroundTemplateMeta(settings.backgroundTemplate);
  const canvasBgColor = getCanvasBackgroundColor(settings.backgroundTemplate, settings.theme);
  const isPoster = isPosterTemplate(settings.backgroundTemplate);
  const isLuxuryDark = settings.backgroundTemplate === 'luxury';
  const { strokeColor: resolvedLegendStroke } = resolveTemplateEdgeAppearance(
    settings.backgroundTemplate,
    settings.edgeColor,
    settings.theme
  );

  const handleDeleteEdge = useCallback(
    (relationshipIds: string[], edgeId: string) => {
      onDeleteRelationships(relationshipIds);
      setSelectedEdgeId((curr) => (curr === edgeId ? null : curr));
    },
    [onDeleteRelationships]
  );

  // Clear selectedEdgeId whenever a person card is selected
  useEffect(() => {
    if (selectedPersonId) {
      setSelectedEdgeId(null);
    }
  }, [selectedPersonId]);

  const mappedNodes: PersonFlowNode[] = useMemo(
    () =>
      people.map((person) => ({
        id: person.id,
        type: 'person',
        position: person.position,
        selected: person.id === selectedPersonId,
        data: {
          person,
          cardShape: settings.cardShape,
          backgroundTemplate: settings.backgroundTemplate,
          isHighlighted: person.id === highlightedPersonId,
          onSelect: (id: string) => {
            setSelectedEdgeId(null);
            onSelectPerson(id);
          },
        },
      })),
    [
      people,
      selectedPersonId,
      highlightedPersonId,
      settings.cardShape,
      settings.backgroundTemplate,
      onSelectPerson,
    ]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<PersonFlowNode>(mappedNodes);

  useEffect(() => {
    setNodes(mappedNodes);
  }, [mappedNodes, setNodes]);

  // Compute orthogonal T-junction & horizontal bus edges directly from live `nodes`
  const computedEdges: FamilyFlowEdge[] = useMemo(
    () =>
      buildOrthogonalFamilyEdges(
        nodes,
        relationships,
        settings.backgroundTemplate,
        settings.edgeColor,
        settings.theme,
        canvasBgColor,
        selectedEdgeId,
        handleDeleteEdge,
        onUpdateMarriageDate
      ),
    [
      nodes,
      relationships,
      settings.backgroundTemplate,
      settings.edgeColor,
      settings.theme,
      canvasBgColor,
      selectedEdgeId,
      handleDeleteEdge,
      onUpdateMarriageDate,
    ]
  );

  const [edges, setEdges, onEdgesChange] = useEdgesState<FamilyFlowEdge>(computedEdges);

  useEffect(() => {
    setEdges(computedEdges);
  }, [computedEdges, setEdges]);

  // Clear selectedEdgeId if that visual edge no longer exists
  useEffect(() => {
    if (selectedEdgeId && !computedEdges.some((e) => e.id === selectedEdgeId)) {
      setSelectedEdgeId(null);
    }
  }, [computedEdges, selectedEdgeId]);

  // Support Delete / Backspace key to remove the currently selected relationship edge
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!selectedEdgeId) return;
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const activeEdge = computedEdges.find((e) => e.id === selectedEdgeId);
      if (!activeEdge?.data?.relationshipIds?.length) return;

      event.preventDefault();
      handleDeleteEdge(activeEdge.data.relationshipIds, selectedEdgeId);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedEdgeId, computedEdges, handleDeleteEdge]);

  const handleNodeDragStop: OnNodeDrag<PersonFlowNode> = useCallback(
    (_event, node) => {
      onUpdatePersonPosition(node.id, node.position);
    },
    [onUpdatePersonPosition]
  );

  const handleEdgeClick = useCallback(
    (_event: React.MouseEvent, edge: Edge) => {
      onSelectPerson(null);
      setSelectedEdgeId(edge.id);
    },
    [onSelectPerson]
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;

      const srcHandle = connection.sourceHandle ?? '';
      const tgtHandle = connection.targetHandle ?? '';

      const isPartnerConnection =
        srcHandle.startsWith('partner') || tgtHandle.startsWith('partner');

      if (isPartnerConnection) {
        onConnectRelation(connection.source, connection.target, 'partner');
        return;
      }

      if (srcHandle === 'parent-target' && tgtHandle === 'child-source') {
        onConnectRelation(connection.target, connection.source, 'parent-child');
      } else {
        onConnectRelation(connection.source, connection.target, 'parent-child');
      }
    },
    [onConnectRelation]
  );

  useImperativeHandle(
    ref,
    () => ({
      focusPerson: (personId: string, sidebarOpen = true) => {
        const node = reactFlowInstance.getNode(personId);
        const person = personById.get(personId);
        const pos = node?.position ?? person?.position;
        if (!pos) return;

        const targetZoom = 1.0;
        const width = node?.measured?.width ?? NODE_WIDTH;
        const height = node?.measured?.height ?? NODE_HEIGHT;
        const sidebarOffsetPx =
          sidebarOpen && window.innerWidth >= 768 ? 210 / targetZoom : 0;

        void reactFlowInstance.setCenter(
          pos.x + width / 2 + sidebarOffsetPx,
          pos.y + height / 2,
          { zoom: targetZoom, duration: 600 }
        );
      },
      fitAll: () => {
        const currentNodes = reactFlowInstance.getNodes() as PersonFlowNode[];
        const bgBounds = computeBackgroundBounds(currentNodes, settings.backgroundTemplate);
        if (bgBounds) {
          void reactFlowInstance.fitBounds(
            {
              x: bgBounds.x,
              y: bgBounds.y,
              width: bgBounds.width,
              height: bgBounds.height,
            },
            { padding: 0.06, duration: 500 }
          );
          return;
        }
        void reactFlowInstance.fitView({
          duration: 500,
          padding: 0.18,
          maxZoom: 0.95,
        });
      },
      getMeasuredDimensions: () => {
        const dims: Record<string, { width: number; height: number }> = {};
        for (const node of reactFlowInstance.getNodes()) {
          if (node.measured?.width && node.measured?.height) {
            dims[node.id] = {
              width: Math.ceil(node.measured.width),
              height: Math.ceil(node.measured.height),
            };
          }
        }
        return dims;
      },
      exportPoster: async (options: PosterExportOptions) => {
        const currentNodes = reactFlowInstance.getNodes() as PersonFlowNode[];
        if (currentNodes.length === 0) return false;

        const rootEl = canvasRootRef.current;
        const viewportEl = rootEl?.querySelector<HTMLElement>('.react-flow__viewport');
        if (!rootEl || !viewportEl) return false;

        // Temporarily hide all editing chrome (handles, controls, minimap, selection rings, banners)
        setSelectedEdgeId(null);
        rootEl.classList.add('is-exporting-poster');

        try {
          if (document.fonts?.ready) {
            await document.fonts.ready;
          }
          await waitForNextFrames();

          const bgBounds = computeBackgroundBounds(currentNodes, settings.backgroundTemplate);
          const exportRect = bgBounds
            ? {
                x: bgBounds.x,
                y: bgBounds.y,
                width: bgBounds.width,
                height: bgBounds.height,
              }
            : getNodesBounds(currentNodes);

          // Tight clean bleed for framed posters; standard padding for technical layout
          const margin = bgBounds ? 24 : 72;
          const imageWidth = Math.ceil(exportRect.width + margin * 2);
          const imageHeight = Math.ceil(exportRect.height + margin * 2);

          // Guard against browser maximum canvas limits (~8192px) on very large trees
          const maxDim = Math.max(imageWidth, imageHeight);
          const maxSafeRatio = Math.floor((8192 / Math.max(1, maxDim)) * 10) / 10;
          const effectivePixelRatio = Math.max(
            1.5,
            Math.min(options.pixelRatio, maxSafeRatio)
          );

          const tx = Math.round(margin - exportRect.x);
          const ty = Math.round(margin - exportRect.y);

          const dataUrl = await toPng(viewportEl, {
            backgroundColor: canvasBgColor,
            width: imageWidth,
            height: imageHeight,
            pixelRatio: effectivePixelRatio,
            cacheBust: true,
            filter: (domNode) => {
              if (!(domNode instanceof HTMLElement)) return true;
              if (domNode.classList.contains('react-flow__handle')) return false;
              if (domNode.classList.contains('poster-edit-chrome')) return false;
              return true;
            },
            style: {
              width: `${imageWidth}px`,
              height: `${imageHeight}px`,
              transform: `translate(${tx}px, ${ty}px) scale(1)`,
              transformOrigin: '0 0',
            },
          });

          const slug = sanitizeFileSlug(options.fileName);
          const dateStamp = new Date().toISOString().slice(0, 10);

          if (options.format === 'png') {
            const link = document.createElement('a');
            link.download = `${slug}-${settings.backgroundTemplate}-${dateStamp}.png`;
            link.href = dataUrl;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            return true;
          }

          // Print-ready PDF via jsPDF with automatic landscape/portrait orientation & safe print margins
          const { jsPDF } = await import('jspdf');
          const orientation = imageWidth >= imageHeight ? 'landscape' : 'portrait';
          const pdf = new jsPDF({
            orientation,
            unit: 'mm',
            format: options.paperSize,
            compress: true,
          });

          const pageW = pdf.internal.pageSize.getWidth();
          const pageH = pdf.internal.pageSize.getHeight();
          const marginMm = options.paperSize === 'a2' ? 14 : 10;

          // Fill full sheet with matching paper / emerald tone so print margins look intentional & seamless
          pdf.setFillColor(canvasBgColor);
          pdf.rect(0, 0, pageW, pageH, 'F');

          const availW = pageW - marginMm * 2;
          const availH = pageH - marginMm * 2;
          const scale = Math.min(availW / imageWidth, availH / imageHeight);
          const drawW = imageWidth * scale;
          const drawH = imageHeight * scale;
          const offsetX = (pageW - drawW) / 2;
          const offsetY = (pageH - drawH) / 2;

          pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');
          pdf.save(
            `${slug}-${settings.backgroundTemplate}-${options.paperSize.toUpperCase()}-${dateStamp}.pdf`
          );
          return true;
        } finally {
          rootEl.classList.remove('is-exporting-poster');
        }
      },
    }),
    [reactFlowInstance, personById, settings.backgroundTemplate, canvasBgColor, isPoster]
  );

  return (
    <div
      ref={canvasRootRef}
      data-theme={settings.backgroundTemplate}
      className="relative h-full w-full transition-colors duration-300"
      style={{ backgroundColor: canvasBgColor }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={handleNodeDragStop}
        onEdgeClick={handleEdgeClick}
        onConnect={handleConnect}
        onPaneClick={() => {
          setSelectedEdgeId(null);
          onSelectPerson(null);
        }}
        deleteKeyCode={null}
        connectionMode={ConnectionMode.Loose}
        fitView
        fitViewOptions={{ padding: 0.2, maxZoom: 0.95 }}
        minZoom={0.18}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={{ type: 'family' }}
        style={{ backgroundColor: canvasBgColor }}
      >
        {/* Dynamic Vector Poster Frame + Header inside .react-flow__viewport */}
        <TreeBackgroundSvg
          nodes={nodes}
          template={settings.backgroundTemplate}
          theme={settings.theme}
          posterTitle={settings.posterTitle}
          posterSubtitle={settings.posterSubtitle}
        />

        {/* Dot grid only in Technical (editing) template */}
        {!isPoster && (
          <Background
            variant={BackgroundVariant.Dots}
            gap={24}
            size={1.1}
            color={settings.theme === 'dark' ? templateMeta.dotDark : templateMeta.dotLight}
          />
        )}

        <Controls
          position="bottom-left"
          showInteractive={false}
          className={
            isLuxuryDark
              ? '!rounded-xl !border !border-[#D4AF37]/30 !bg-[#162D27]/95 !shadow-md [&_button]:!text-[#F3EFE6]'
              : '!rounded-xl !border !border-slate-200 !bg-white/95 !shadow-md dark:!border-slate-700/80 dark:!bg-slate-900/95'
          }
        />

        {settings.showMinimap && people.length > 0 && (
          <MiniMap
            position="bottom-right"
            pannable
            zoomable
            nodeStrokeWidth={2}
            nodeColor={(node) => {
              if (isLuxuryDark) return '#D4AF37';
              if (settings.backgroundTemplate === 'vintage') return '#8C6D46';
              if (settings.backgroundTemplate === 'botanical') return '#2D4C3B';
              const person = (node.data as PersonNodeData | undefined)?.person;
              return person ? (COLOR_TAGS[person.colorTag]?.minimapColor ?? '#94a3b8') : '#94a3b8';
            }}
            maskColor={
              isLuxuryDark
                ? 'rgba(11, 23, 20, 0.72)'
                : settings.theme === 'dark' && !isPoster
                  ? 'rgba(11, 17, 20, 0.72)'
                  : 'rgba(246, 242, 233, 0.72)'
            }
            className={
              isLuxuryDark
                ? '!rounded-xl !border !border-[#D4AF37]/30 !bg-[#162D27]/95 !shadow-md'
                : '!rounded-xl !border !border-slate-200 !bg-white/95 !shadow-md dark:!border-slate-700/80 dark:!bg-slate-900/95'
            }
          />
        )}
      </ReactFlow>

      {/* Active Subtree Filter Banner (automatically hidden during export) */}
      {subtreeFilterLabel && (
        <div
          role="status"
          className="poster-edit-chrome absolute top-3.5 left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2.5 rounded-full border border-[#1f3a2e]/25 bg-white/95 py-1.5 pr-2 pl-3.5 text-xs shadow-md backdrop-blur-md dark:border-emerald-700/60 dark:bg-slate-900/95"
        >
          <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#1f3a2e] dark:text-emerald-400" />
          <span className="truncate text-slate-700 dark:text-slate-200">
            Widok od:{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {subtreeFilterLabel}
            </strong>
            <span className="ml-1.5 hidden text-[11px] text-slate-400 sm:inline">
              ({people.length} z {totalPeopleCount})
            </span>
          </span>
          <button
            type="button"
            onClick={onClearSubtreeFilter}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#1f3a2e] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#2d4c3b] dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <RotateCcw className="h-3 w-3" />
            Pokaż całe drzewo
          </button>
        </div>
      )}

      {/* Subtle Bottom-Center Legend (automatically hidden during export) */}
      {people.length > 0 && (
        <div
          className={[
            'poster-edit-chrome pointer-events-none absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-3.5 whitespace-nowrap rounded-full border px-4 py-1.5 text-[11px] font-medium shadow-xs backdrop-blur-md md:flex',
            isLuxuryDark
              ? 'border-[#D4AF37]/30 bg-[#162D27]/90 text-[#F3EFE6]/90'
              : 'border-slate-200/90 bg-white/90 text-slate-600 dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-300',
          ].join(' ')}
        >
          <span className="flex shrink-0 items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-4"
              style={{ backgroundColor: resolvedLegendStroke }}
            />
            Rodzina / Partnerzy
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-4 border-t-2 border-dashed"
              style={{ borderColor: resolvedLegendStroke }}
            />
            Adopcja
          </span>
          <span
            className={[
              'hidden shrink-0 border-l pl-3 xl:inline',
              isLuxuryDark
                ? 'border-[#D4AF37]/25 text-[#C5A059]'
                : 'border-slate-200 text-slate-400 dark:border-slate-700 dark:text-slate-500',
            ].join(' ')}
          >
            Kliknij linię, aby usunąć (lub Delete)
          </span>
        </div>
      )}

      {/* Empty State */}
      {people.length === 0 && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/95 p-8 text-center shadow-xl backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <Trees className="h-7 w-7" />
            </div>
            <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
              Twoje drzewo jest jeszcze puste
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Dodaj pierwszą osobę, aby rozpocząć tworzenie historii swojej rodziny, lub załaduj
              przykładowe 3-pokoleniowe drzewo.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={onAddFirstPerson}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                Dodaj pierwszą osobę
              </button>
              <button
                type="button"
                onClick={onLoadSample}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Sparkles className="h-4 w-4 text-amber-500" />
                Załaduj przykład
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
