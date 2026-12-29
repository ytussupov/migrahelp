"use client";

import { Camera, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { Notice } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { callFunction } from "@/lib/supabase";

type ScanResult = { doc_type?: string; expires_at?: string; issued_at?: string; number_last4?: string };

// 1600 px JPEG stays well under the AI provider's ~4 MB (base64) image limit.
const MAX_SIDE = 1600;
const MAX_SEND_BYTES = 2.8 * 1024 * 1024;

/**
 * "Fill from photo" for the HR document form. The photo is compressed in the browser and sent to `org-document-ocr`,
 * which reads it in memory and stores nothing; only doc type, dates and the last 4 characters of the number come back.
 */
export function OrgDocumentScan({ orgId, onResult }: { orgId: string; onResult: (r: ScanResult) => void }) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filled, setFilled] = useState(false);

  async function handle(file: File | undefined) {
    if (!file) return;
    setBusy(true); setError(null); setFilled(false);
    try {
      if (!file.type.startsWith("image/")) throw new Error(t("Выберите фото документа (JPEG, PNG или WebP)."));
      const data = await toJpegBase64(file);
      const result = await callFunction<ScanResult>("org-document-ocr", { org_id: orgId, file: { mime: "image/jpeg", data } });
      const clean: ScanResult = {
        doc_type: result.doc_type || undefined,
        issued_at: result.issued_at || undefined,
        expires_at: result.expires_at || undefined,
        number_last4: result.number_last4 ? result.number_last4.replace(/[^A-Za-z0-9]/g, "").slice(-4) || undefined : undefined,
      };
      if (!clean.doc_type && !clean.issued_at && !clean.expires_at && !clean.number_last4) {
        throw new Error(t("Не удалось распознать документ. Попробуйте более чёткое фото."));
      }
      onResult(clean);
      setFilled(true);
    } catch (caught) {
      setError(caught instanceof Error ? t(caught.message) : String(caught));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <input ref={inputRef} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={(e) => void handle(e.target.files?.[0])} />
      <button type="button" disabled={busy} onClick={() => inputRef.current?.click()}
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-soft px-3.5 text-[14px] font-semibold text-brand transition disabled:opacity-60">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
        {busy ? t("Распознаём…") : t("Заполнить по фото")}
      </button>
      {filled && <Notice>{t("Проверьте данные перед сохранением.")} {t("Фото не сохраняется.")}</Notice>}
      {error && <Notice tone="red">{error}</Notice>}
    </div>
  );
}

/** Downscales the photo to a JPEG (max 1600 px side) and returns base64 without the data: prefix. */
async function toJpegBase64(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error("Не удалось прочитать файл."); }
  let blob: Blob | null = null;
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.7, 0.55]) {
      blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= MAX_SEND_BYTES) break;
    }
  } finally { bitmap.close(); }
  if (!blob || blob.size > MAX_SEND_BYTES) throw new Error("Не удалось подготовить изображение. Попробуйте другое фото.");
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(new Error("Не удалось прочитать файл."));
    reader.readAsDataURL(blob);
  });
}
