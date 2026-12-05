const MAX_THUMBNAIL_DIM = 200;
const MAX_THUMBNAIL_BYTES = 24 * 1024;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = url;
  });
}

export async function createImageThumbnail(file: File): Promise<string | undefined> {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !file.type.startsWith('image/')
  ) {
    return undefined;
  }

  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await loadImage(objectUrl);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      return undefined;
    }

    const scale = Math.min(1, MAX_THUMBNAIL_DIM / Math.max(srcW, srcH));
    let targetW = Math.max(1, Math.round(srcW * scale));
    let targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return undefined;
    }

    const qualities = [0.78, 0.62, 0.45, 0.3];
    const mimeCandidates = ['image/webp', 'image/jpeg'];

    for (let attempt = 0; attempt < 2; attempt += 1) {
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const mime of mimeCandidates) {
        for (const quality of qualities) {
          const dataUrl = canvas.toDataURL(mime, quality);
          if (dataUrl.startsWith(`data:${mime}`) && dataUrl.length <= MAX_THUMBNAIL_BYTES) {
            return dataUrl;
          }
        }
      }

      targetW = Math.max(1, Math.round(targetW * 0.7));
      targetH = Math.max(1, Math.round(targetH * 0.7));
    }

    return undefined;
  } catch {
    return undefined;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
