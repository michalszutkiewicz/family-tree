import { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Crop,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { PersonPhoto } from '../types/family';

interface PhotoLightboxModalProps {
  isOpen: boolean;
  personName: string;
  photos: PersonPhoto[];
  activeIndex: number;
  primaryPhotoId?: string;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
  onSetPrimary: (photoId: string) => void;
  onUpdateCaption: (photoId: string, caption: string) => void;
  onRequestRecrop: (photo: PersonPhoto) => void;
  onDeletePhoto: (photoId: string) => void;
}

export function PhotoLightboxModal({
  isOpen,
  personName,
  photos,
  activeIndex,
  primaryPhotoId,
  onClose,
  onChangeIndex,
  onSetPrimary,
  onUpdateCaption,
  onRequestRecrop,
  onDeletePhoto,
}: PhotoLightboxModalProps) {
  const safeIndex = Math.max(0, Math.min(activeIndex, photos.length - 1));
  const currentPhoto = photos[safeIndex];

  const [captionDraft, setCaptionDraft] = useState('');

  useEffect(() => {
    setCaptionDraft(currentPhoto?.caption ?? '');
  }, [currentPhoto?.id, currentPhoto?.caption]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (e.key === 'Escape') {
        onClose();
      } else if (!inInput && e.key === 'ArrowLeft' && photos.length > 1) {
        onChangeIndex((safeIndex - 1 + photos.length) % photos.length);
      } else if (!inInput && e.key === 'ArrowRight' && photos.length > 1) {
        onChangeIndex((safeIndex + 1) % photos.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, photos.length, safeIndex, onClose, onChangeIndex]);

  if (!isOpen || !currentPhoto) return null;

  const isPrimary = currentPhoto.id === primaryPhotoId || (!primaryPhotoId && safeIndex === 0);
  const captionDirty = captionDraft.trim() !== (currentPhoto.caption ?? '').trim();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Podgląd galerii: ${personName}`}
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-700/70 bg-white shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {personName || 'Galeria zdjęć'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Zdjęcie {safeIndex + 1} z {photos.length}
              {isPrimary ? ' • Zdjęcie główne' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij podgląd"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Image Stage with < / > navigation */}
        <div className="relative flex items-center justify-center bg-slate-950/95 p-6">
          {photos.length > 1 && (
            <button
              type="button"
              aria-label="Poprzednie zdjęcie"
              onClick={() => onChangeIndex((safeIndex - 1 + photos.length) % photos.length)}
              className="absolute left-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition hover:bg-white/25"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}

          <img
            src={currentPhoto.dataUrl}
            alt={currentPhoto.caption || personName}
            className="max-h-[420px] max-w-full rounded-2xl object-contain shadow-lg ring-1 ring-white/10"
          />

          {photos.length > 1 && (
            <button
              type="button"
              aria-label="Następne zdjęcie"
              onClick={() => onChangeIndex((safeIndex + 1) % photos.length)}
              className="absolute right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition hover:bg-white/25"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Caption & Quick Actions */}
        <div className="space-y-3.5 px-5 py-4">
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Dodaj podpis zdjęcia (np. Wakacje 1998, Ślub...)"
              value={captionDraft}
              onChange={(e) => setCaptionDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && captionDirty) {
                  e.preventDefault();
                  onUpdateCaption(currentPhoto.id, captionDraft);
                }
              }}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {captionDirty && (
              <button
                type="button"
                onClick={() => onUpdateCaption(currentPhoto.id, captionDraft)}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#1f3a2e] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#2d4c3b] dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Check className="h-3.5 w-3.5" />
                Zapisz
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isPrimary}
                onClick={() => onSetPrimary(currentPhoto.id)}
                className={[
                  'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition',
                  isPrimary
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
                ].join(' ')}
              >
                <Star
                  className={[
                    'h-3.5 w-3.5',
                    isPrimary ? 'fill-amber-400 text-amber-500' : 'text-slate-400',
                  ].join(' ')}
                />
                {isPrimary ? 'Zdjęcie główne' : 'Ustaw jako główne'}
              </button>

              <button
                type="button"
                onClick={() => onRequestRecrop(currentPhoto)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Crop className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Zmień kadr
              </button>
            </div>

            <button
              type="button"
              onClick={() => onDeletePhoto(currentPhoto.id)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Usuń zdjęcie
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
