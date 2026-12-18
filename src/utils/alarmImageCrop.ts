// Square alarm artwork: finds the most prominent part of a task photo and crops to it.
// The original task image is never changed; only the alarm copy is cropped.
import smartcrop from 'smartcrop';

export const ALARM_IMAGE_SIZE = 1024;

export interface CropRect { x: number; y: number; width: number; height: number }

/** Force any suggested crop into a square that stays inside the picture. */
export const fitSquare = (crop: CropRect | null | undefined, imageWidth: number, imageHeight: number): CropRect => {
  const limit = Math.max(1, Math.floor(Math.min(imageWidth, imageHeight)));
  const wanted = crop ? Math.min(crop.width, crop.height) : limit;
  const side = Math.max(1, Math.min(limit, Math.round(wanted) || limit));
  const centerX = crop ? crop.x + crop.width / 2 : imageWidth / 2;
  const centerY = crop ? crop.y + crop.height / 2 : imageHeight / 2;
  const clamp = (value: number, max: number) => Math.min(Math.max(0, Math.round(value)), Math.max(0, Math.floor(max)));
  return { x: clamp(centerX - side / 2, imageWidth - side), y: clamp(centerY - side / 2, imageHeight - side), width: side, height: side };
};

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('Image could not be read'));
  image.src = src;
});

/** Returns a square JPEG focused on the main subject; falls back to the original picture on any failure. */
export const squareAlarmImage = async (source: string): Promise<string> => {
  if (!source || typeof document === 'undefined') return source;
  try {
    const image = await Promise.race([
      loadImage(source),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Image timed out')), 8000)),
    ]);
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height) return source;
    let suggested: CropRect | null = null;
    try {
      const side = Math.min(width, height);
      suggested = (await smartcrop.crop(image, { width: side, height: side, minScale: 0.7 })).topCrop;
    } catch { /* centre crop below */ }
    const rect = fitSquare(suggested, width, height);
    const size = Math.min(ALARM_IMAGE_SIZE, rect.width);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) return source;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, size, size);
    context.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.9);
  } catch {
    return source;
  }
};
