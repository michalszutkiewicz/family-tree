import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  FilePlus2,
  FolderOpen,
  Pencil,
  Save,
  Sparkles,
  Trash2,
  Trees,
  Upload,
  X,
} from 'lucide-react';
import type { SavedTreeSummary } from '../types/family';

interface TreeManagerModalProps {
  isOpen: boolean;
  savedTrees: SavedTreeSummary[];
  activeTreeId: string | null;
  activeTreeName: string;
  activePeopleCount: number;
  onClose: () => void;
  onSwitchTree: (treeId: string) => void;
  onSaveTreeAs: (name: string, alsoDownloadJson: boolean) => void;
  onCreateNewEmptyTree: (name: string) => void;
  onRenameTree: (treeId: string, newName: string) => void;
  onDeleteTree: (treeId: string) => void;
  onExportTreeJson: (treeId: string) => void;
  onImportJsonAsNewTree: (file: File) => void;
  onLoadSample: () => void;
  onRequestClearCurrentTree: () => void;
}

function formatUpdatedAt(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

function formatPeopleCount(count: number): string {
  if (count === 1) return '1 osoba';
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return `${count} osoby`;
  }
  return `${count} osób`;
}

export function TreeManagerModal({
  isOpen,
  savedTrees,
  activeTreeId,
  activeTreeName,
  activePeopleCount,
  onClose,
  onSwitchTree,
  onSaveTreeAs,
  onCreateNewEmptyTree,
  onRenameTree,
  onDeleteTree,
  onExportTreeJson,
  onImportJsonAsNewTree,
  onLoadSample,
  onRequestClearCurrentTree,
}: TreeManagerModalProps) {
  const [activeActionPanel, setActiveActionPanel] = useState<'saveAs' | 'newEmpty' | null>(null);
  const [saveAsName, setSaveAsName] = useState('');
  const [newTreeName, setNewTreeName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveActionPanel(null);
    setRenamingId(null);
    setConfirmDeleteId(null);
    setSaveAsName(`${activeTreeName} (kopia)`);
    setNewTreeName('');
  }, [isOpen, activeTreeName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJsonAsNewTree(file);
    }
    if (jsonInputRef.current) jsonInputRef.current.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Projekty i zapisane drzewa"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/80 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1f3a2e] text-white shadow-xs dark:bg-emerald-600">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
                Projekty i zapisane drzewa
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Aktywne drzewo: <strong className="text-slate-700 dark:text-slate-200">{activeTreeName}</strong> • automatyczny zapis w przeglądarce
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij panel projektów"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Hidden JSON import input */}
        <input
          ref={jsonInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Quick Actions Bar */}
        <div className="border-b border-slate-200/80 bg-[#faf8f5]/80 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                setSaveAsName(`${activeTreeName} (kopia)`);
                setActiveActionPanel((p) => (p === 'saveAs' ? null : 'saveAs'));
              }}
              className={[
                'flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition',
                activeActionPanel === 'saveAs'
                  ? 'border-[#1f3a2e] bg-[#1f3a2e] text-white dark:border-emerald-500 dark:bg-emerald-600'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
              ].join(' ')}
            >
              <Save className="h-3.5 w-3.5" />
              Zapisz jako...
            </button>

            <button
              type="button"
              onClick={() => {
                setNewTreeName('');
                setActiveActionPanel((p) => (p === 'newEmpty' ? null : 'newEmpty'));
              }}
              className={[
                'flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition',
                activeActionPanel === 'newEmpty'
                  ? 'border-[#1f3a2e] bg-[#1f3a2e] text-white dark:border-emerald-500 dark:bg-emerald-600'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
              ].join(' ')}
            >
              <FilePlus2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Nowe puste
            </button>

            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Upload className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
              Importuj JSON
            </button>
          </div>

          {/* Inline Form: Save As */}
          {activeActionPanel === 'saveAs' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!saveAsName.trim()) return;
                onSaveTreeAs(saveAsName, false);
                setActiveActionPanel(null);
              }}
              className="mt-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <label
                htmlFor="save-as-tree-name"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Zapisz bieżące drzewo pod nową nazwą
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="save-as-tree-name"
                  type="text"
                  autoFocus
                  placeholder="np. Strona mamy, Gałąź dziadka..."
                  value={saveAsName}
                  onChange={(e) => setSaveAsName(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="submit"
                    disabled={!saveAsName.trim()}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#1f3a2e] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#2d4c3b] disabled:opacity-40 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Zapisz
                  </button>
                  <button
                    type="button"
                    disabled={!saveAsName.trim()}
                    onClick={() => {
                      if (!saveAsName.trim()) return;
                      onSaveTreeAs(saveAsName, true);
                      setActiveActionPanel(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    Zapisz i JSON
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Inline Form: New Empty Tree */}
          {activeActionPanel === 'newEmpty' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTreeName.trim()) return;
                onCreateNewEmptyTree(newTreeName);
                setActiveActionPanel(null);
                onClose();
              }}
              className="mt-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <label
                htmlFor="new-empty-tree-name"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Nazwa nowego pustego drzewa
              </label>
              <div className="flex gap-2">
                <input
                  id="new-empty-tree-name"
                  type="text"
                  autoFocus
                  placeholder="np. Rodzina Nowaków"
                  value={newTreeName}
                  onChange={(e) => setNewTreeName(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={!newTreeName.trim()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-40"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Utwórz drzewo
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Saved Trees List */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Zapisane drzewa ({savedTrees.length})
            </h3>
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              Kliknij projekt, aby się przełączyć
            </span>
          </div>

          <div className="space-y-2">
            {savedTrees.map((tree) => {
              const isActive = tree.id === activeTreeId;
              const isRenaming = renamingId === tree.id;
              const isConfirmingDelete = confirmDeleteId === tree.id;

              return (
                <div
                  key={tree.id}
                  onClick={() => {
                    if (isRenaming || isConfirmingDelete || isActive) return;
                    onSwitchTree(tree.id);
                    onClose();
                  }}
                  role={isActive ? undefined : 'button'}
                  tabIndex={isActive ? undefined : 0}
                  onKeyDown={(e) => {
                    if (!isActive && !isRenaming && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onSwitchTree(tree.id);
                      onClose();
                    }
                  }}
                  className={[
                    'group flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition',
                    isActive
                      ? 'border-[#1f3a2e]/40 bg-[#1f3a2e]/[0.05] dark:border-emerald-600/60 dark:bg-emerald-950/35'
                      : 'cursor-pointer border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/60',
                  ].join(' ')}
                >
                  {/* Left: Icon + Name + Metadata */}
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div
                      className={[
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                        isActive
                          ? 'bg-[#1f3a2e] text-white dark:bg-emerald-600'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
                      ].join(' ')}
                    >
                      <Trees className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      {isRenaming ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (renameDraft.trim()) {
                              onRenameTree(tree.id, renameDraft);
                            }
                            setRenamingId(null);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            className="min-w-0 flex-1 rounded-lg border border-emerald-500 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 outline-none dark:bg-slate-950 dark:text-slate-100"
                          />
                          <button
                            type="submit"
                            aria-label="Zatwierdź nową nazwę"
                            className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Anuluj zmianę nazwy"
                            onClick={() => setRenamingId(null)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </form>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {tree.name}
                            </span>
                            {isActive && (
                              <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-300">
                                Aktywne
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {formatPeopleCount(tree.peopleCount)} • zmodyfikowano{' '}
                            {formatUpdatedAt(tree.updatedAt)}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right: Action Buttons */}
                  {!isRenaming && (
                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1.5 rounded-xl bg-red-50 px-2.5 py-1 dark:bg-red-950/60">
                          <span className="text-[11px] font-medium text-red-700 dark:text-red-300">
                            Usunąć?
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTree(tree.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                          >
                            Tak
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-white/70 dark:text-slate-300"
                          >
                            Nie
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            title="Zmień nazwę drzewa"
                            aria-label={`Zmień nazwę: ${tree.name}`}
                            onClick={() => {
                              setRenamingId(tree.id);
                              setRenameDraft(tree.name);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            title="Pobierz to drzewo jako plik JSON"
                            aria-label={`Pobierz JSON: ${tree.name}`}
                            onClick={() => onExportTreeJson(tree.id)}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-sky-950/60 dark:hover:text-sky-400"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            title="Usuń drzewo"
                            aria-label={`Usuń drzewo: ${tree.name}`}
                            onClick={() => {
                              setConfirmDeleteId(tree.id);
                              setRenamingId(null);
                            }}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Utilities */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-slate-50/70 px-6 py-3 dark:border-slate-800 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLoadSample();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Załaduj przykładową rodzinę
          </button>

          <button
            type="button"
            disabled={activePeopleCount === 0}
            onClick={() => {
              onClose();
              onRequestClearCurrentTree();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-950/50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Wyczyść bieżące drzewo
          </button>
        </div>
      </div>
    </div>
  );
}
