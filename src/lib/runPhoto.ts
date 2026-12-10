export type PhotoFormat = 'story' | 'portrait' | 'square';
export const PHOTO_WIDTH = 1080;
export const photoHeight = (format: PhotoFormat) => ({ story: 1920, portrait: 1350, square: 1080 })[format];
export interface CropPosition { zoom: number; x: number; y: number }
export const initialCrop: CropPosition = { zoom: 1, x: 0.5, y: 0.5 };

/** Cover crop with bounded offsets: no empty edges or invented pixels. */
export function cropBounds(width: number, height: number, targetWidth: number, targetHeight: number, crop: CropPosition) {
  const zoom = Math.max(1, Math.min(4, crop.zoom));
  const scale = Math.max(targetWidth / width, targetHeight / height) * zoom;
  const w = width * scale, h = height * scale;
  const x = Math.max(0, Math.min(1, crop.x)), y = Math.max(0, Math.min(1, crop.y));
  return { x: -(w - targetWidth) * x, y: -(h - targetHeight) * y, width: w, height: h };
}

export async function prepareRunPhoto(file: Blob): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.size > 25 * 1024 * 1024) throw new Error('Choisissez une photo de moins de 25 Mo.');
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Photo indisponible');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.88, 0.75, 0.6, 0.45]) {
      const blob = await canvasBlob(canvas, quality);
      if (blob.size <= 2 * 1024 * 1024) return blob;
    }
    throw new Error('Photo trop volumineuse. Essayez une autre photo.');
  } finally { image.close(); }
}

export function canvasBlob(canvas: HTMLCanvasElement, quality = 0.9): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image indisponible')), 'image/jpeg', quality));
}

export function loadRunImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img); img.onerror = () => reject(new Error('Photo illisible'));
    img.src = src;
  });
}

export async function cropRunPhoto(url: string, format: PhotoFormat, crop: CropPosition): Promise<Blob> {
  const img = await loadRunImage(url);
  const canvas = document.createElement('canvas'); canvas.width = PHOTO_WIDTH; canvas.height = photoHeight(format);
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Photo indisponible');
  const bounds = cropBounds(img.width, img.height, canvas.width, canvas.height, crop);
  ctx.drawImage(img, bounds.x, bounds.y, bounds.width, bounds.height);
  return canvasBlob(canvas);
}
