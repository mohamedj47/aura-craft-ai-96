/**
 * Client-side image verification & canvas normalization helper.
 * Ensures any browser-decodable image (including misnamed files like BMP/ICO saved as .jpg,
 * transparent PNGs/WebPs/SVGs, AVIF, GIF, etc.) is converted into a clean, uncorrupted
 * opaque RGB JPEG/PNG Data URL before sending to the Wan 2.2 backend.
 */

export interface NormalizedImageResult {
  dataUrl: string;
  mimeType: string;
  width?: number;
  height?: number;
}

const IMAGE_EXTENSION_RE =
  /\.(png|jpe?g|webp|gif|bmp|avif|heic|heif|svg|ico|tiff?|jfif|pjpeg|pjp)$/i;

export function isSupportedImageFile(file: File): boolean {
  if (!file) return false;
  if (file.type && file.type.startsWith("image/")) return true;
  if (file.name && IMAGE_EXTENSION_RE.test(file.name)) return true;
  return false;
}

async function sniffFileSignature(
  file: File,
): Promise<"image" | "heic" | "text_non_image" | "unknown"> {
  try {
    const slice = file.slice(0, 64);
    const buf = new Uint8Array(await slice.arrayBuffer());
    if (buf.length < 12) return "unknown";

    // PNG
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return "image";
    }
    // JPEG
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return "image";
    }
    // WebP (RIFF....WEBP)
    if (
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    ) {
      return "image";
    }
    // GIF
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
      return "image";
    }
    // BMP
    if (buf[0] === 0x42 && buf[1] === 0x4d) {
      return "image";
    }
    // TIFF
    if (
      (buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
      (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a)
    ) {
      return "image";
    }
    // ICO
    if (buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00) {
      return "image";
    }
    // ISOBMFF (AVIF / HEIC)
    if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
      const brand = String.fromCharCode(buf[8] || 0, buf[9] || 0, buf[10] || 0, buf[11] || 0);
      if (
        brand === "heic" ||
        brand === "heix" ||
        brand === "hevc" ||
        brand === "mif1" ||
        brand === "msf1"
      ) {
        return "heic";
      }
      if (brand === "avif" || brand === "avis") {
        return "image";
      }
    }

    const headText = new TextDecoder("utf-8", { fatal: false }).decode(buf).trim().toLowerCase();
    if (
      headText.startsWith("<svg") ||
      (headText.startsWith("<?xml") && headText.includes("<svg"))
    ) {
      return "image";
    }
    if (
      headText.startsWith("<!doctype") ||
      headText.startsWith("<html") ||
      headText.startsWith("{") ||
      headText.startsWith("[")
    ) {
      return "text_non_image";
    }
  } catch {
    // ignore
  }
  return "unknown";
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("تعذر قراءة ملف الصورة من الجهاز."));
    reader.readAsDataURL(file);
  });
}

function renderDrawableToDataUrl(
  source: CanvasImageSource,
  width: number,
  height: number,
): NormalizedImageResult {
  if (!width || !height || width < 16 || height < 16) {
    throw new Error("أبعاد الصورة صغيرة جداً أو غير صالحة للمعالجة (الحد الأدنى 16×16 بكسل).");
  }

  // Keep high fidelity while capping extreme dimensions (> 2048px) so JSON payloads remain fast & valid
  const maxDim = 2048;
  let targetW = width;
  let targetH = height;
  if (width > maxDim || height > maxDim) {
    const scale = Math.min(maxDim / width, maxDim / height);
    targetW = Math.max(16, Math.round(width * scale));
    targetH = Math.max(16, Math.round(height * scale));
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("تعذر تهيئة معالج الصور في المتصفح.");
  }

  // Flatten alpha onto solid white background to match Wan 2.2 3-channel RGB expectation
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(source, 0, 0, targetW, targetH);

  // Use PNG for moderate images (lossless), JPEG 0.94 if pixel area is large to keep payload compact
  const usePng = targetW * targetH <= 1280 * 1280;
  const mimeType = usePng ? "image/png" : "image/jpeg";
  const dataUrl = usePng ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.94);

  return {
    dataUrl,
    mimeType,
    width: targetW,
    height: targetH,
  };
}

export async function normalizeImageFileToDataUrl(file: File): Promise<NormalizedImageResult> {
  if (!file || file.size === 0) {
    throw new Error("ملف الصورة فارغ أو تالف.");
  }

  const sniff = await sniffFileSignature(file);
  if (sniff === "text_non_image") {
    throw new Error("الملف المختار ليس صورة صالحة (يحتوي على بيانات نصية أو صفحة ويب).");
  }

  // 1. Prefer createImageBitmap when available (fast, handles EXIF orientation automatically in modern browsers)
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        return renderDrawableToDataUrl(bitmap, bitmap.width, bitmap.height);
      } finally {
        bitmap.close?.();
      }
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  // 2. Fallback to HTMLImageElement + Canvas
  const objUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("BROWSER_IMAGE_DECODE_FAILED"));
      el.src = objUrl;
    });
    return renderDrawableToDataUrl(img, img.naturalWidth, img.naturalHeight);
  } catch (decodeErr) {
    // 3. If browser could not decode natively, only pass raw bytes if binary signature is known server-supported
    if (sniff === "heic") {
      throw new Error(
        "صيغة الصورة HEIC/HEIF غير مدعومة مباشرة في المتصفح. يرجى تحويل الصورة إلى PNG أو JPG أو WebP ثم المحاولة مجدداً.",
      );
    }
    if (sniff === "image") {
      const dataUrl = await readFileAsDataUrl(file);
      return {
        dataUrl,
        mimeType: file.type || "image/jpeg",
      };
    }
    const msg = (decodeErr as Error)?.message;
    if (msg && msg !== "BROWSER_IMAGE_DECODE_FAILED") {
      throw decodeErr;
    }
    throw new Error(
      "تعذر قراءة ملف الصورة: الملف غير صالح أو بصيغة غير مدعومة. يرجى اختيار صورة بصيغة PNG أو JPG أو WebP.",
    );
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}
