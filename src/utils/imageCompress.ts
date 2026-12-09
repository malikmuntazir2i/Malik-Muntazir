import { BLUEPRINT_LIMITS } from '../types/couple';

/**
 * Compresses an uploaded image file so it fits comfortably under Firestore's
 * 450KB blueprint bound while keeping crisp editorial quality.
 * Preserves small animated GIFs directly if they already fit under the byte limit.
 */
export async function prepareMediaDataUrl(file: File, allowAnimatedGif = false): Promise<string> {
  if (allowAnimatedGif && file.type === 'image/gif') {
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrl.length <= BLUEPRINT_LIMITS.IMAGE_DATA_MAX) {
      return dataUrl;
    }
    throw new Error('This GIF is slightly too large (max ~320 KB). Try a shorter GIF or pick an animated love note below.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const maxDimension = 960;
  let width = img.width;
  let height = img.height;

  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to process photo in this browser.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.82;
  let compressed = canvas.toDataURL('image/jpeg', quality);
  while (compressed.length > BLUEPRINT_LIMITS.IMAGE_DATA_MAX && quality > 0.35) {
    quality -= 0.12;
    compressed = canvas.toDataURL('image/jpeg', quality);
  }

  if (compressed.length > BLUEPRINT_LIMITS.IMAGE_DATA_MAX) {
    throw new Error('Photo could not be compressed enough. Please choose a smaller photo.');
  }

  return compressed;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.src = src;
  });
}
