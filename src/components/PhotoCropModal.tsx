import { useCallback, useEffect, useState } from 'react';
import Cropper, { type Area, type Point } from 'react-easy-crop';
import { Check, Circle, Loader2, Square, X, ZoomIn, ZoomOut } from 'lucide-react';
import { cropImageToDataUrl, type PixelCropArea } from '../utils/image';

interface PhotoCropModalProps {
  isOpen: boolean;
  imageSrc: string | null;
  defaultShape: 'round' | 'rect';
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
  onError: (message: string) => void;
}

export function PhotoCropModal({
  isOpen,
  imageSrc,
  defaultShape,
  onCancel,
  onConfirm,
  onError,
}: PhotoCropModalProps) {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [cropShape, setCropShape] = useState<'round' | 'rect'>(defaultShape);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<PixelCropArea | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCropShape(defaultShape);
      setCroppedAreaPixels(null);
      setIsSaving(false);
    }
  }, [isOpen, imageSrc, defaultShape]);

  const handleCropComplete = useCallback((_croppedArea: Area, areaPixels: Area) => {
    setCroppedAreaPixels({
      x: Math.round(areaPixels.x),
      y: Math.round(areaPixels.y),
      width: Math.max(1, Math.round(areaPixels.width)),
      height: Math.max(1, Math.round(areaPixels.height)),
    });
  }, []);

  if (!isOpen || !imageSrc) return null;

  const handleConfirm = async () => {
    if (!croppedAreaPixels) return;
    setIsSaving(true);
    try {
      const croppedUrl = await cropImageToDataUrl(imageSrc, croppedAreaPixels, 360);
      onConfirm(croppedUrl);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Nie udało się przyciąć zdjęcia.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Kadrowanie zdjęcia profilowego"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/80 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Wykadruj zdjęcie profilowe
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Przeciągnij zdjęcie i dostosuj powiększenie (proporcje 1:1)
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Zamknij"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive Cropper Stage */}
        <div className="relative h-80 w-full bg-slate-950">
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            minZoom={1}
            maxZoom={3}
            aspect={1}
            cropShape={cropShape}
            showGrid={cropShape === 'rect'}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={handleCropComplete}
          />
        </div>

        {/* Controls: Zoom Slider + Mask Toggle */}
        <div className="space-y-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
              aria-label="Oddal"
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <ZoomOut className="h-4 w-4" />
            </button>

            <input
              type="range"
              aria-label="Powiększenie zdjęcia"
              min={1}
              max={3}
              step={0.02}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer accent-emerald-600"
            />

            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
              aria-label="Przybliż"
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <ZoomIn className="h-4 w-4" />
            </button>

            <span className="w-11 text-right text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Podgląd maski:
            </span>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950/60">
              <button
                type="button"
                onClick={() => setCropShape('round')}
                className={[
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition',
                  cropShape === 'round'
                    ? 'bg-white text-emerald-700 shadow-2xs dark:bg-slate-800 dark:text-emerald-300'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400',
                ].join(' ')}
              >
                <Circle className="h-3.5 w-3.5" />
                Okrągła
              </button>
              <button
                type="button"
                onClick={() => setCropShape('rect')}
                className={[
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition',
                  cropShape === 'rect'
                    ? 'bg-white text-emerald-700 shadow-2xs dark:bg-slate-800 dark:text-emerald-300'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400',
                ].join(' ')}
              >
                <Square className="h-3.5 w-3.5" />
                Kwadratowa
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/40">
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Anuluj
          </button>
          <button
            type="button"
            disabled={isSaving || !croppedAreaPixels}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Zapisywanie...
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                Zatwierdź kadr
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
