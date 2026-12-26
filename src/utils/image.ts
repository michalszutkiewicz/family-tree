export interface PixelCropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Nie udało się załadować obrazu.'));
    img.src = src;
  });
}

function encodeCanvas(canvas: HTMLCanvasElement, quality = 0.86): string {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Reads an uploaded image file and normalizes its dimensions (max 1000px on the longest side)
 * so interactive cropping is fast and the source image remains compact in IndexedDB for re-cropping.
 */
export function prepareCropSourceImage(file: File, maxDim = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Wybrany plik nie jest obrazem.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Nie udało się odczytać pliku obrazu.'));
    reader.onload = async () => {
      try {
        const img = await loadImage(reader.result as string);
        const longest = Math.max(img.width, img.height);
        const scale = longest > maxDim ? maxDim / longest : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Przeglądarka nie obsługuje przetwarzania Canvas.'));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(encodeCanvas(canvas, 0.85));
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Nie udało się przetworzyć obrazu.'));
      }
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Crops the specified pixel rectangle from `imageSrc` onto a square HTML5 canvas
 * and compresses it to `outputSize x outputSize` (default 360x360) for IndexedDB storage.
 */
export async function cropImageToDataUrl(
  imageSrc: string,
  pixelCrop: PixelCropArea,
  outputSize = 360
): Promise<string> {
  const img = await loadImage(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Przeglądarka nie obsługuje przetwarzania Canvas.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    img,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    outputSize,
    outputSize
  );

  return encodeCanvas(canvas, 0.86);
}
