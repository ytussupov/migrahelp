"use client";

import { callFunction } from "./supabase";

/**
 * Browser-side preparation of document images for the AI vision provider. Without OpenAI the server uses Groq,
 * which cannot read PDFs and accepts images only up to ~4 MB as base64 (max 5 per request). Photos are downscaled
 * to 1600 px (long side) JPEG; PDFs have their first pages rendered to JPEG with pdf.js (same CDN build as the
 * document check tool, loaded only when a PDF is actually processed).
 */
export type VisionImagePayload = { mime: "image/jpeg"; data: string };

/** Server error codes that mean "send client-rendered images instead of the stored file". */
export const VISION_RETRY_CODES = new Set(["pdf_needs_openai", "image_too_large"]);
export const PDF_FALLBACK_MESSAGE = "Загрузите фото или скриншот страницы вместо PDF";

const MAX_SIDE = 1600;
const QUALITY = 0.82;
/** Raw JPEG bytes; base64 adds ~33 %, keeping each image under the ~4 MB provider limit. */
const MAX_JPEG_BYTES = 2.8 * 1024 * 1024;
const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174";

type PdfPage = {
  getViewport: (options: { scale: number }) => { width: number; height: number };
  render: (options: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => { promise: Promise<void> };
};
type PdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (src: { data: ArrayBuffer }) => { promise: Promise<{ numPages: number; getPage: (n: number) => Promise<PdfPage> }> };
};

let pdfjsPromise: Promise<PdfJs> | null = null;
function loadPdfJs(): Promise<PdfJs> {
  const existing = (window as unknown as { pdfjsLib?: PdfJs }).pdfjsLib;
  if (existing) return Promise.resolve(existing);
  pdfjsPromise ??= new Promise<PdfJs>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${PDFJS}/pdf.min.js`;
    script.onload = () => {
      const lib = (window as unknown as { pdfjsLib?: PdfJs }).pdfjsLib;
      if (!lib) { pdfjsPromise = null; reject(new Error("pdf.js")); return; }
      lib.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.js`;
      resolve(lib);
    };
    script.onerror = () => { pdfjsPromise = null; reject(new Error("pdf.js")); };
    document.head.appendChild(script);
  });
  return pdfjsPromise;
}

/** Encodes a canvas/bitmap as JPEG (max 1600 px, quality 0.82), shrinking further only if still too large. */
async function toJpeg(source: HTMLCanvasElement | ImageBitmap): Promise<VisionImagePayload> {
  for (let side = MAX_SIDE, quality = QUALITY; side >= 800; side = Math.round(side * 0.8), quality = Math.max(0.6, quality - 0.08)) {
    const scale = Math.min(1, side / Math.max(source.width, source.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext("2d");
    if (!context) break;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_JPEG_BYTES) return { mime: "image/jpeg", data: await blobToBase64(blob) };
  }
  throw new Error("Не удалось подготовить изображение. Попробуйте другое фото.");
}

/** Downscales a photo (JPEG/PNG/WebP/HEIC where the browser can decode it) to a JPEG for the AI. */
export async function downscaleImage(file: Blob): Promise<VisionImagePayload> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error("Не удалось прочитать файл."); }
  try { return await toJpeg(bitmap); } finally { bitmap.close(); }
}

/** Renders PDF pages 1..maxPages (default 3) as separate JPEGs. Throws PDF_FALLBACK_MESSAGE if pdf.js fails. */
export async function renderPdfPages(file: Blob, maxPages = 3): Promise<VisionImagePayload[]> {
  try {
    const lib = await loadPdfJs();
    const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
    const images: VisionImagePayload[] = [];
    for (let number = 1; number <= Math.min(pdf.numPages, maxPages); number++) {
      const page = await pdf.getPage(number);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: MAX_SIDE / Math.max(base.width, base.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const context = canvas.getContext("2d");
      if (!context) continue;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: context, viewport }).promise;
      images.push(await toJpeg(canvas));
    }
    if (!images.length) throw new Error("empty");
    return images;
  } catch {
    throw new Error(PDF_FALLBACK_MESSAGE);
  }
}

/** PDF → first pages as JPEGs; image → one downscaled JPEG. */
export async function prepareVisionImages(file: Blob, name = ""): Promise<VisionImagePayload[]> {
  const isPDF = file.type === "application/pdf" || /\.pdf$/i.test(name);
  return isPDF ? renderPdfPages(file) : [await downscaleImage(file)];
}

/**
 * Calls a vault-document AI function (`document-ocr`, `analyze-contract`). When the server can only use Groq and
 * answers `pdf_needs_openai` / `image_too_large`, the stored file is fetched, converted in the browser (PDF pages /
 * downscaled photo) and the call is retried once with `images`.
 */
export async function callVaultVisionFunction<T>(name: string, body: Record<string, unknown>, loadFile: () => Promise<{ blob: Blob; name: string }>): Promise<T> {
  try {
    return await callFunction<T>(name, body);
  } catch (caught) {
    const code = (caught as { code?: unknown })?.code;
    if (typeof code !== "string" || !VISION_RETRY_CODES.has(code)) throw caught;
    let images: VisionImagePayload[];
    try {
      const { blob, name: fileName } = await loadFile();
      images = await prepareVisionImages(blob, fileName);
    } catch (prepareError) {
      throw code === "pdf_needs_openai" ? new Error(PDF_FALLBACK_MESSAGE) : prepareError;
    }
    return await callFunction<T>(name, { ...body, images });
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(new Error("Не удалось прочитать файл."));
    reader.readAsDataURL(blob);
  });
}
