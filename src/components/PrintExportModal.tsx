import { useEffect, useState } from 'react';
import {
  Check,
  FileText,
  ImageDown,
  Loader2,
  Printer,
  Sparkles,
  X,
} from 'lucide-react';
import type { BackgroundTemplate, TreeSettings } from '../types/family';
import { BACKGROUND_TEMPLATES, isPosterTemplate } from '../utils/styles';
import type { PosterExportOptions } from './Canvas';

interface PrintExportModalProps {
  isOpen: boolean;
  activeTreeName: string;
  peopleCount: number;
  settings: TreeSettings;
  isExporting: boolean;
  onClose: () => void;
  onUpdateSettings: (partial: Partial<TreeSettings>) => void;
  onExport: (options: PosterExportOptions) => Promise<void>;
}

export function PrintExportModal({
  isOpen,
  activeTreeName,
  peopleCount,
  settings,
  isExporting,
  onClose,
  onUpdateSettings,
  onExport,
}: PrintExportModalProps) {
  const [pixelRatio, setPixelRatio] = useState<3 | 4>(3);
  const [paperSize, setPaperSize] = useState<'a3' | 'a2'>('a3');
  const [activeFormat, setActiveFormat] = useState<'pdf' | 'png' | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExporting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isExporting, onClose]);

  if (!isOpen) return null;

  const isPoster = isPosterTemplate(settings.backgroundTemplate);

  const handleRunExport = async (format: 'pdf' | 'png') => {
    setActiveFormat(format);
    try {
      await onExport({
        format,
        pixelRatio,
        paperSize,
        fileName: activeTreeName,
      });
    } finally {
      setActiveFormat(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Eksport plakatu (PDF / PNG)"
      onClick={() => {
        if (!isExporting) onClose();
      }}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/80 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1f3a2e] text-white shadow-xs dark:bg-emerald-600">
              <Printer className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
                Eksport plakatu (PDF / PNG)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PDF i wysokiej rozdzielczości PNG gotowe na prezent
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            aria-label="Zamknij okno eksportu"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* 1. Template Picker */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                1. Wybierz motyw
              </label>
              <span className="text-[11px] text-slate-400">
                Podgląd aktualizuje się na żywo
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {BACKGROUND_TEMPLATES.map((tpl) => {
                const isActive = settings.backgroundTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ backgroundTemplate: tpl.id as BackgroundTemplate })
                    }
                    className={[
                      'flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition',
                      isActive
                        ? 'border-[#1f3a2e] bg-[#1f3a2e]/[0.05] ring-1 ring-[#1f3a2e]/20 dark:border-emerald-500 dark:bg-emerald-950/40'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70',
                    ].join(' ')}
                  >
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 shadow-2xs dark:border-slate-700"
                      style={{ backgroundColor: tpl.swatchColors[0] }}
                    >
                      <span
                        className="h-4 w-4 rounded-full border-2"
                        style={{
                          borderColor: tpl.swatchColors[1],
                          backgroundColor: tpl.swatchColors[2],
                        }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {tpl.name}
                        </span>
                        {isActive && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#1f3a2e] dark:text-emerald-400" />
                        )}
                      </div>
                      <span
                        className={[
                          'mt-0.5 inline-block rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide',
                          tpl.isPoster
                            ? 'bg-amber-100/80 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
                        ].join(' ')}
                      >
                        {tpl.badge}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Poster Header Title & Subtitle */}
          <div className="rounded-2xl border border-slate-200/80 bg-[#faf8f5]/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-[#8C6D46] dark:text-amber-400" />
                2. Nagłówek plakatu
              </span>
              {!isPoster && (
                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  Widoczny w 3 motywach prezentowych
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="poster-title-input"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Tytuł główny
                </label>
                <input
                  id="poster-title-input"
                  type="text"
                  placeholder="Drzewo Genealogiczne"
                  value={settings.posterTitle ?? ''}
                  onChange={(e) => onUpdateSettings({ posterTitle: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="poster-subtitle-input"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Podtytuł (np. nazwisko rodziny)
                </label>
                <input
                  id="poster-subtitle-input"
                  type="text"
                  placeholder="np. Rodziny Kowalskich"
                  value={settings.posterSubtitle ?? ''}
                  onChange={(e) => onUpdateSettings({ posterSubtitle: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* 3. Print Quality & Paper Format */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                3. Rozdzielczość druku
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPixelRatio(3)}
                  className={[
                    'rounded-xl border px-3 py-2 text-left transition',
                    pixelRatio === 3
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                  ].join(' ')}
                >
                  <div className="text-xs font-bold">Wysoka (3×)</div>
                  <div className="text-[10px] opacity-75">Idealna pod A3</div>
                </button>
                <button
                  type="button"
                  onClick={() => setPixelRatio(4)}
                  className={[
                    'rounded-xl border px-3 py-2 text-left transition',
                    pixelRatio === 4
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                  ].join(' ')}
                >
                  <div className="text-xs font-bold">Ultra (4×)</div>
                  <div className="text-[10px] opacity-75">Druk A2 / 300 DPI</div>
                </button>
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                4. Format arkusza PDF
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaperSize('a3')}
                  className={[
                    'rounded-xl border px-3 py-2 text-left transition',
                    paperSize === 'a3'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                  ].join(' ')}
                >
                  <div className="text-xs font-bold">Format A3</div>
                  <div className="text-[10px] opacity-75">297 × 420 mm</div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaperSize('a2')}
                  className={[
                    'rounded-xl border px-3 py-2 text-left transition',
                    paperSize === 'a2'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                  ].join(' ')}
                >
                  <div className="text-xs font-bold">Format A2</div>
                  <div className="text-[10px] opacity-75">420 × 594 mm</div>
                </button>
              </div>
            </div>
          </div>

          <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            Orientacja arkusza PDF (pozioma lub pionowa) oraz bezpieczne marginesy wokół ramki
            dobierane są automatycznie. Elementy edycji (przyciski, minimapa, punkty łączenia kart)
            zostaną automatycznie ukryte w gotowym pliku.
          </p>
        </div>

        {/* Footer Export Actions */}
        <div className="flex flex-col gap-2 border-t border-slate-200/80 bg-slate-50/70 px-6 py-4 sm:flex-row sm:justify-end dark:border-slate-800 dark:bg-slate-950/40">
          <button
            type="button"
            disabled={peopleCount === 0 || isExporting}
            onClick={() => void handleRunExport('png')}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {isExporting && activeFormat === 'png' ? (
              <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
            ) : (
              <ImageDown className="h-4 w-4 text-[#6b4f3a] dark:text-amber-300" />
            )}
            Eksportuj jako PNG ({pixelRatio}×)
          </button>

          <button
            type="button"
            disabled={peopleCount === 0 || isExporting}
            onClick={() => void handleRunExport('pdf')}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1f3a2e] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#2d4c3b] disabled:opacity-40 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            {isExporting && activeFormat === 'pdf' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            Eksportuj jako PDF (do druku)
          </button>
        </div>
      </div>
    </div>
  );
}
