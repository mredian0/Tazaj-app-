export interface CompressedImageResult {
  dataUrl: string;
  approxKb: number;
}

export interface CompressImageOptions {
  maxDimension: number;
  maxChars: number;
  initialQuality?: number;
}

const SAFE_IMAGE_SRC_REGEX =
  /^(https:\/\/.+|\/(src\/)?assets\/.+|data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+)$/;

export function isSafeImageSrc(src: string | undefined | null): boolean {
  if (!src || typeof src !== 'string') return false;
  return SAFE_IMAGE_SRC_REGEX.test(src.trim());
}

export function estimateDataUrlKb(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64Len = dataUrl.length - commaIdx - 1;
  const bytes = Math.round((base64Len * 3) / 4);
  return Math.max(1, Math.round(bytes / 1024));
}

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر قراءة الصورة المختارة.'));
    img.src = objectUrl;
  });
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  quality: number
): string {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp;base64,')) {
    return webp;
  }
  return canvas.toDataURL('image/jpeg', quality);
}

export async function compressImageFile(
  file: File,
  options: CompressImageOptions
): Promise<CompressedImageResult> {
  if (!file.type || !file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('حجم الصورة كبير جداً. يرجى اختيار صورة أصغر من 25 ميقابايت.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error('تعذر قراءة أبعاد الصورة.');
    }

    const scaleFactors = [1, 0.78, 0.6];
    const qStart = options.initialQuality ?? 0.78;
    const qualities = [qStart, 0.65, 0.52, 0.42];

    let bestDataUrl = '';

    for (const scaleFactor of scaleFactors) {
      const targetMax = Math.round(options.maxDimension * scaleFactor);
      const ratio = Math.min(1, targetMax / Math.max(srcW, srcH));
      const width = Math.max(1, Math.round(srcW * ratio));
      const height = Math.max(1, Math.round(srcH * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('المتصفح لا يدعم معالجة الصور حالياً.');
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const q of qualities) {
        const candidate = encodeCanvas(canvas, q);
        bestDataUrl = candidate;
        if (candidate.length <= options.maxChars && isSafeImageSrc(candidate)) {
          return {
            dataUrl: candidate,
            approxKb: estimateDataUrlKb(candidate),
          };
        }
      }
    }

    if (!bestDataUrl || bestDataUrl.length > options.maxChars || !isSafeImageSrc(bestDataUrl)) {
      throw new Error('تعذر ضغط الصورة بالحجم المناسب. جرب صورة أوضح أو بحجم أصغر.');
    }

    return {
      dataUrl: bestDataUrl,
      approxKb: estimateDataUrlKb(bestDataUrl),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
