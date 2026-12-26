import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { Canvas, type CanvasHandle, type PosterExportOptions } from './components/Canvas';
import { ConfirmModal } from './components/ConfirmModal';
import { FamilyCalendarModal } from './components/FamilyCalendarModal';
import { PrintExportModal } from './components/PrintExportModal';
import { SidebarEditor, type PendingRelationDraft } from './components/SidebarEditor';
import { ToastContainer } from './components/ToastContainer';
import { Toolbar } from './components/Toolbar';
import { TreeManagerModal } from './components/TreeManagerModal';
import { useFamilyStore } from './hooks/useFamilyStore';
import type {
  ParentChildSubtype,
  Person,
  PersonFormValues,
  Position,
  TreeSettings,
} from './types/family';
import { computeGenealogyLayout } from './utils/layout';
import { filterSubtreeFromRoot, formatRootLabel } from './utils/subtreeFilter';

export function App() {
  const store = useFamilyStore();
  const canvasRef = useRef<CanvasHandle | null>(null);

  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [highlightedPersonId, setHighlightedPersonId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [pendingRelation, setPendingRelation] = useState<PendingRelationDraft | null>(null);
  const [personToDelete, setPersonToDelete] = useState<Person | null>(null);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isTreeManagerOpen, setIsTreeManagerOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);

  // Active branch/subtree filter (pure view filter — never deletes data from IndexedDB)
  const [subtreeRootIds, setSubtreeRootIds] = useState<string[] | null>(null);
  const [subtreePositionOverrides, setSubtreePositionOverrides] = useState<
    Record<string, Position>
  >({});

  // Compute filtered subtree when a starting pair/person is selected
  const filteredSubtree = useMemo(() => {
    if (!subtreeRootIds || subtreeRootIds.length === 0) return null;
    const validRoots = subtreeRootIds.filter((id) => store.people.some((p) => p.id === id));
    if (validRoots.length === 0) return null;
    return filterSubtreeFromRoot(validRoots, store.people, store.relationships);
  }, [subtreeRootIds, store.people, store.relationships]);

  // Clear stale filter if all root persons were deleted
  useEffect(() => {
    if (subtreeRootIds && !filteredSubtree) {
      setSubtreeRootIds(null);
      setSubtreePositionOverrides({});
    }
  }, [subtreeRootIds, filteredSubtree]);

  // Compute clean bottom-to-top layout automatically for the filtered subtree
  const visiblePeople: Person[] = useMemo(() => {
    if (!filteredSubtree) return store.people;
    const laidOut = computeGenealogyLayout(
      filteredSubtree.people,
      filteredSubtree.relationships,
      { groupByColor: store.settings.groupByColor }
    );
    return laidOut.map((p) =>
      subtreePositionOverrides[p.id] ? { ...p, position: subtreePositionOverrides[p.id] } : p
    );
  }, [filteredSubtree, store.people, store.settings.groupByColor, subtreePositionOverrides]);

  const visibleRelationships = useMemo(
    () => (filteredSubtree ? filteredSubtree.relationships : store.relationships),
    [filteredSubtree, store.relationships]
  );

  const subtreeFilterLabel = useMemo(() => {
    if (!subtreeRootIds || !filteredSubtree) return null;
    return formatRootLabel(subtreeRootIds, store.people);
  }, [subtreeRootIds, filteredSubtree, store.people]);

  const selectedPerson = useMemo(
    () => store.people.find((p) => p.id === selectedPersonId) ?? null,
    [store.people, selectedPersonId]
  );

  const handleSelectPerson = useCallback((personId: string | null) => {
    setSelectedPersonId(personId);
    setPendingRelation(null);
    setIsSidebarOpen(Boolean(personId));
  }, []);

  const handleOpenAddPerson = useCallback(() => {
    setSelectedPersonId(null);
    setPendingRelation(null);
    setIsSidebarOpen(true);
  }, []);

  const handleCloseSidebar = useCallback(() => {
    setIsSidebarOpen(false);
    setPendingRelation(null);
    setSelectedPersonId(null);
  }, []);

  const handleSelectSubtreeRoot = useCallback(
    (rootIds: string[] | null) => {
      setSubtreePositionOverrides({});
      if (!rootIds || rootIds.length === 0) {
        setSubtreeRootIds(null);
        store.runAutoLayout();
        window.setTimeout(() => canvasRef.current?.fitAll(), 140);
        return;
      }

      setSubtreeRootIds(rootIds);
      const label = formatRootLabel(rootIds, store.people);
      if (label) {
        store.addToast(`Widok zawężony od: ${label}`, 'info');
      }
      // Close sidebar if currently selected person is outside the new subtree
      const nextSubtree = filterSubtreeFromRoot(rootIds, store.people, store.relationships);
      if (selectedPersonId && !nextSubtree.includedIds.has(selectedPersonId)) {
        setSelectedPersonId(null);
        setIsSidebarOpen(false);
        setPendingRelation(null);
      }
      window.setTimeout(() => canvasRef.current?.fitAll(), 140);
    },
    [store, selectedPersonId]
  );

  const handleUpdatePersonPosition = useCallback(
    (personId: string, position: Position) => {
      if (subtreeRootIds) {
        setSubtreePositionOverrides((prev) => ({
          ...prev,
          [personId]: { x: Math.round(position.x), y: Math.round(position.y) },
        }));
      } else {
        store.updatePersonPosition(personId, position);
      }
    },
    [subtreeRootIds, store]
  );

  const handleCreatePerson = useCallback(
    (values: PersonFormValues) => {
      const created = store.addPerson(values);
      // If user adds an unrelated person while filtered, reset filter so the new card is visible
      if (subtreeRootIds) {
        setSubtreeRootIds(null);
        setSubtreePositionOverrides({});
      }
      setSelectedPersonId(created.id);
      setPendingRelation(null);
      window.setTimeout(() => canvasRef.current?.focusPerson(created.id), 120);
    },
    [store, subtreeRootIds]
  );

  const handleCreateRelatedPerson = useCallback(
    (
      anchorPersonId: string,
      role: 'parent' | 'child' | 'partner',
      values: PersonFormValues,
      subtype: ParentChildSubtype
    ) => {
      const created = store.addPersonWithRelation(anchorPersonId, role, values, subtype);
      if (created) {
        setSubtreePositionOverrides({});
        // If user added a parent of the current root while filtered, exit filter so new parent is visible
        if (subtreeRootIds && role === 'parent' && subtreeRootIds.includes(anchorPersonId)) {
          setSubtreeRootIds(null);
        }
        setSelectedPersonId(created.id);
        setPendingRelation(null);
        window.setTimeout(() => canvasRef.current?.focusPerson(created.id), 160);
      }
    },
    [store, subtreeRootIds]
  );

  const handleSearchSelect = useCallback((personId: string) => {
    setSelectedPersonId(personId);
    setPendingRelation(null);
    setIsSidebarOpen(true);
    setHighlightedPersonId(personId);
    window.setTimeout(() => canvasRef.current?.focusPerson(personId, true), 50);
    window.setTimeout(() => {
      setHighlightedPersonId((curr) => (curr === personId ? null : curr));
    }, 2400);
  }, []);

  const handleJumpToPerson = useCallback(
    (personId: string) => {
      // If jumping to a relative outside the active branch filter, clear the filter first
      if (filteredSubtree && !filteredSubtree.includedIds.has(personId)) {
        setSubtreeRootIds(null);
        setSubtreePositionOverrides({});
      }
      setSelectedPersonId(personId);
      setPendingRelation(null);
      setHighlightedPersonId(personId);
      window.setTimeout(() => canvasRef.current?.focusPerson(personId, true), 80);
      window.setTimeout(() => {
        setHighlightedPersonId((curr) => (curr === personId ? null : curr));
      }, 1800);
    },
    [filteredSubtree]
  );

  const handleJumpFromCalendar = useCallback(
    (personId: string) => {
      if (filteredSubtree && !filteredSubtree.includedIds.has(personId)) {
        setSubtreeRootIds(null);
        setSubtreePositionOverrides({});
      }
      setSelectedPersonId(personId);
      setPendingRelation(null);
      setIsSidebarOpen(true);
      setHighlightedPersonId(personId);
      window.setTimeout(() => canvasRef.current?.focusPerson(personId, true), 100);
      window.setTimeout(() => {
        setHighlightedPersonId((curr) => (curr === personId ? null : curr));
      }, 2400);
    },
    [filteredSubtree]
  );

  const handleAutoLayout = useCallback(() => {
    const measuredDimensions = canvasRef.current?.getMeasuredDimensions();
    if (subtreeRootIds) {
      setSubtreePositionOverrides({});
      store.addToast('Zastosowano automatyczny układ gałęzi.', 'success');
    } else {
      store.runAutoLayout(measuredDimensions);
    }
    window.setTimeout(() => canvasRef.current?.fitAll(), 120);
  }, [subtreeRootIds, store]);

  const handleUpdateSettings = useCallback(
    (partial: Partial<TreeSettings>) => {
      const switchingTemplate =
        partial.backgroundTemplate &&
        partial.backgroundTemplate !== store.settings.backgroundTemplate;
      store.updateSettings(partial);
      if (switchingTemplate) {
        window.setTimeout(() => canvasRef.current?.fitAll(), 140);
      }
    },
    [store]
  );

  const handleExportPoster = useCallback(
    async (options: PosterExportOptions) => {
      if (!canvasRef.current) return;
      setIsExportingPng(true);
      try {
        const ok = await canvasRef.current.exportPoster(options);
        if (ok) {
          const msg =
            options.format === 'pdf'
              ? `Wyeksportowano plakat PDF (${options.paperSize.toUpperCase()}) gotowy do druku.`
              : `Wyeksportowano plakat PNG w wysokiej rozdzielczości (${options.pixelRatio}×).`;
          store.addToast(msg, 'success');
        } else {
          store.addToast('Brak osób do wyeksportowania.', 'error');
        }
      } catch (err) {
        console.error(err);
        store.addToast(
          options.format === 'pdf'
            ? 'Nie udało się wygenerować pliku PDF.'
            : 'Nie udało się wygenerować pliku PNG.',
          'error'
        );
      } finally {
        setIsExportingPng(false);
      }
    },
    [store]
  );

  const handleImportJsonAsNewTree = useCallback(
    async (file: File) => {
      const created = await store.importJsonAsNewTree(file);
      if (created) {
        setSubtreeRootIds(null);
        setSubtreePositionOverrides({});
        handleCloseSidebar();
        setIsTreeManagerOpen(false);
        window.setTimeout(() => canvasRef.current?.fitAll(), 180);
      }
    },
    [store, handleCloseSidebar]
  );

  const handleSwitchTree = useCallback(
    async (treeId: string) => {
      const ok = await store.switchTree(treeId);
      if (ok) {
        setSubtreeRootIds(null);
        setSubtreePositionOverrides({});
        handleCloseSidebar();
        window.setTimeout(() => canvasRef.current?.fitAll(), 180);
      }
    },
    [store, handleCloseSidebar]
  );

  const handleCreateNewEmptyTree = useCallback(
    async (name: string) => {
      const created = await store.createNewEmptyTree(name);
      if (created) {
        setSubtreeRootIds(null);
        setSubtreePositionOverrides({});
        handleCloseSidebar();
      }
    },
    [store, handleCloseSidebar]
  );

  const handleDeleteSavedTree = useCallback(
    async (treeId: string) => {
      const switched = await store.deleteSavedTree(treeId);
      if (switched) {
        setSubtreeRootIds(null);
        setSubtreePositionOverrides({});
        handleCloseSidebar();
        window.setTimeout(() => canvasRef.current?.fitAll(), 180);
      }
    },
    [store, handleCloseSidebar]
  );

  const handleLoadSample = useCallback(() => {
    setSubtreeRootIds(null);
    setSubtreePositionOverrides({});
    store.loadSampleTree();
    handleCloseSidebar();
    window.setTimeout(() => canvasRef.current?.fitAll(), 180);
  }, [store, handleCloseSidebar]);

  const handleConfirmDeletePerson = useCallback(() => {
    if (!personToDelete) return;
    store.deletePerson(personToDelete.id);
    if (selectedPersonId === personToDelete.id) {
      handleCloseSidebar();
    }
    setPersonToDelete(null);
  }, [personToDelete, store, selectedPersonId, handleCloseSidebar]);

  const handleConfirmClearTree = useCallback(() => {
    setSubtreeRootIds(null);
    setSubtreePositionOverrides({});
    store.clearTree();
    handleCloseSidebar();
    setIsClearModalOpen(false);
  }, [store, handleCloseSidebar]);

  if (!store.isLoaded) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500 dark:bg-[#0b1120] dark:text-slate-400">
        Wczytywanie drzewa genealogicznego...
      </div>
    );
  }

  return (
    <ReactFlowProvider>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
        <Toolbar
          activeTreeName={store.activeTreeName}
          savedTreesCount={store.savedTrees.length}
          people={store.people}
          visiblePeople={visiblePeople}
          relationships={store.relationships}
          subtreeRootIds={subtreeRootIds}
          settings={store.settings}
          isExportingPng={isExportingPng}
          onAddPerson={handleOpenAddPerson}
          onSelectSearchResult={handleSearchSelect}
          onSelectSubtreeRoot={handleSelectSubtreeRoot}
          onOpenCalendar={() => setIsCalendarOpen(true)}
          onOpenPrintModal={() => setIsPrintModalOpen(true)}
          onOpenTreeManager={() => setIsTreeManagerOpen(true)}
          onAutoLayout={handleAutoLayout}
          onUpdateSettings={handleUpdateSettings}
        />

        <main className="relative flex-1 overflow-hidden">
          <Canvas
            ref={canvasRef}
            people={visiblePeople}
            relationships={visibleRelationships}
            settings={store.settings}
            selectedPersonId={selectedPersonId}
            highlightedPersonId={highlightedPersonId}
            subtreeFilterLabel={subtreeFilterLabel}
            totalPeopleCount={store.people.length}
            onSelectPerson={handleSelectPerson}
            onClearSubtreeFilter={() => handleSelectSubtreeRoot(null)}
            onUpdatePersonPosition={handleUpdatePersonPosition}
            onConnectRelation={store.addRelationship}
            onDeleteRelationships={store.removeRelationships}
            onUpdateMarriageDate={store.updateRelationshipMarriageDate}
            onAddFirstPerson={handleOpenAddPerson}
            onLoadSample={handleLoadSample}
          />

          <SidebarEditor
            isOpen={isSidebarOpen}
            person={selectedPerson}
            pendingRelation={pendingRelation}
            allPeople={store.people}
            relationships={store.relationships}
            cardShape={store.settings.cardShape}
            subtreeRootIds={subtreeRootIds}
            onClose={handleCloseSidebar}
            onSelectSubtreeRoot={handleSelectSubtreeRoot}
            onCreatePerson={handleCreatePerson}
            onCreateRelatedPerson={handleCreateRelatedPerson}
            onUpdatePerson={store.updatePerson}
            onUpdatePersonPhotos={store.updatePersonPhotos}
            onRequestDeletePerson={setPersonToDelete}
            onAddExistingRelation={store.addRelationship}
            onRemoveRelationship={store.removeRelationship}
            onToggleSubtype={store.toggleParentChildSubtype}
            onUpdateMarriageDate={store.updateRelationshipMarriageDate}
            onStartCreateRelated={setPendingRelation}
            onJumpToPerson={handleJumpToPerson}
            onNotifyError={(msg) => store.addToast(msg, 'error')}
          />
        </main>

        {/* Multi-Tree Projects Manager Modal ("Projekty") */}
        <TreeManagerModal
          isOpen={isTreeManagerOpen}
          savedTrees={store.savedTrees}
          activeTreeId={store.activeTreeId}
          activeTreeName={store.activeTreeName}
          activePeopleCount={store.people.length}
          onClose={() => setIsTreeManagerOpen(false)}
          onSwitchTree={(id) => void handleSwitchTree(id)}
          onSaveTreeAs={(name, alsoJson) => void store.saveTreeAs(name, alsoJson)}
          onCreateNewEmptyTree={(name) => void handleCreateNewEmptyTree(name)}
          onRenameTree={(id, name) => void store.renameSavedTree(id, name)}
          onDeleteTree={(id) => void handleDeleteSavedTree(id)}
          onExportTreeJson={(id) => void store.exportSavedTreeJson(id)}
          onImportJsonAsNewTree={(file) => void handleImportJsonAsNewTree(file)}
          onLoadSample={handleLoadSample}
          onRequestClearCurrentTree={() => setIsClearModalOpen(true)}
        />

        {/* Print & Poster Export Modal (PDF A3/A2 + High-DPI PNG) */}
        <PrintExportModal
          isOpen={isPrintModalOpen}
          activeTreeName={store.activeTreeName}
          peopleCount={visiblePeople.length}
          settings={store.settings}
          isExporting={isExportingPng}
          onClose={() => setIsPrintModalOpen(false)}
          onUpdateSettings={handleUpdateSettings}
          onExport={handleExportPoster}
        />

        {/* Full-Year Family Calendar Modal */}
        <FamilyCalendarModal
          isOpen={isCalendarOpen}
          people={store.people}
          relationships={store.relationships}
          onClose={() => setIsCalendarOpen(false)}
          onSelectPersonInTree={handleJumpFromCalendar}
        />

        {/* Confirm Clear Tree Modal */}
        <ConfirmModal
          isOpen={isClearModalOpen}
          title="Wyczyścić całe drzewo genealogiczne?"
          description="Wszystkie osoby, zdjęcia i relacje zostaną trwale usunięte z lokalnej bazy przeglądarki. Zalecamy wcześniejszy eksport do pliku JSON."
          confirmLabel="Tak, wyczyść wszystko"
          secondaryActionLabel="Przywróć przykład"
          onConfirm={handleConfirmClearTree}
          onSecondaryAction={() => {
            setIsClearModalOpen(false);
            handleLoadSample();
          }}
          onCancel={() => setIsClearModalOpen(false)}
        />

        {/* Confirm Delete Person Modal */}
        <ConfirmModal
          isOpen={Boolean(personToDelete)}
          title={`Usunąć osobę „${personToDelete?.fullName ?? ''}”?`}
          description="Usunięcie tej osoby spowoduje również usunięcie wszystkich jej bezpośrednich powiązań z rodzicami, dziećmi i partnerami."
          confirmLabel="Usuń osobę"
          onConfirm={handleConfirmDeletePerson}
          onCancel={() => setPersonToDelete(null)}
        />

        <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
      </div>
    </ReactFlowProvider>
  );
}

export default App;
