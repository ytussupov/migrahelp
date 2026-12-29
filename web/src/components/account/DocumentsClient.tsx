"use client";

import { BadgeCheck, CalendarClock, Check, Copy, FileSearch, FileText, FileUp, Folder, Globe2, Hash, Link2, Loader2, MoreHorizontal, ScanLine, Share2, Signature, Trash2, UserSquare } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Notice, Page, PageHeader, SectionTitle } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { aiProviderLabel, useAppConfig } from "@/lib/appConfig";
import { useAuth } from "@/lib/auth";
import { callFunction, supabase } from "@/lib/supabase";
import { callVaultVisionFunction } from "@/lib/visionUpload";
import { friendlyError } from "./api";
import { ContractAnalysisDialog } from "./ContractAnalysis";
import { AlertDialog, ConfirmDialog, Modal } from "./Modal";

export type VaultDocument = {
  id: string; storage_path: string; document_type: string; display_name: string; expires_at: string | null; created_at: string;
};

const BUCKET = "migration-documents";
// Same MIME types and size limit as the storage bucket.
const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/heic"];
const ACCEPT = TYPES.join(",");
const MAX_BYTES = 20 * 1024 * 1024;

/** Same kind detection as iOS `uploadDocument`. */
function kindFor(filename: string) {
  const name = filename.toLowerCase();
  if (name.includes("passport") || name.includes("паспорт")) return "Паспорт";
  if (name.includes("visa") || name.includes("виза")) return "Виза / ВНЖ";
  return "Документ";
}

const expiryDate = (value: string | null) => (value ? new Date(`${value}T00:00:00Z`) : null);

/** iOS DocumentVaultView: private Supabase Storage vault with expiry badges, share links and AI tools. */
export function DocumentsClient() {
  const { t, href } = useI18n();
  const { user, ready } = useAuth();
  const config = useAppConfig();
  const userID = user?.id ?? null;
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [sortByExpiry, setSortByExpiry] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    if (!userID) { setDocuments([]); return; }
    const { data, error } = await supabase().from("documents")
      .select("id,owner_id,storage_path,document_type,display_name,expires_at,created_at")
      .eq("owner_id", userID).order("created_at", { ascending: false });
    if (!error && data) setDocuments(data as VaultDocument[]);
  }, [userID]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function upload(files: FileList | File[]) {
    if (!userID) { setError("Войдите в аккаунт на вкладке «Профиль», чтобы включить защищённую загрузку."); return; }
    setUploading(true);
    const client = supabase();
    for (const file of Array.from(files)) {
      // Chrome / Firefox report HEIC photos with an empty MIME type.
      const contentType = file.type || (/\.hei[cf]$/i.test(file.name) ? "image/heic" : "");
      if (!TYPES.includes(contentType)) { setError("Можно загрузить только PDF или изображение (JPEG, PNG, HEIC)."); continue; }
      if (file.size > MAX_BYTES) { setError("Файл больше 20 МБ."); continue; }
      const id = crypto.randomUUID();
      // Storage keys accept only ASCII-safe characters ("паспорт.pdf" fails with "Invalid key"); the original name stays in display_name.
      const filename = file.name.replace(/[^A-Za-z0-9._\-() ]+/g, "_");
      const storagePath = `${userID.toLowerCase()}/${id}/${filename}`;
      try {
        const uploaded = await client.storage.from(BUCKET).upload(storagePath, file, { contentType, upsert: false });
        if (uploaded.error) throw uploaded.error;
        const record = { id, owner_id: userID, storage_path: storagePath, document_type: kindFor(file.name), display_name: file.name, expires_at: null };
        const inserted = await client.from("documents").insert(record).select("id,storage_path,document_type,display_name,expires_at,created_at").single();
        if (inserted.error) {
          await client.storage.from(BUCKET).remove([storagePath]);
          throw inserted.error;
        }
        setDocuments((list) => [inserted.data as VaultDocument, ...list]);
      } catch (caught) { setError(friendlyError(caught)); }
    }
    setUploading(false);
    if (input.current) input.current.value = "";
  }

  async function remove(document: VaultDocument) {
    try {
      const client = supabase();
      const removed = await client.storage.from(BUCKET).remove([document.storage_path]);
      if (removed.error) throw removed.error;
      const deleted = await client.from("documents").delete().eq("id", document.id).eq("owner_id", userID ?? "");
      if (deleted.error) throw deleted.error;
      setDocuments((list) => list.filter((item) => item.id !== document.id));
    } catch (caught) { setError(friendlyError(caught)); }
  }

  function pick() {
    if (!userID) { setError("Войдите в аккаунт на вкладке «Профиль», чтобы включить защищённую загрузку."); return; }
    input.current?.click();
  }

  const ordered = sortByExpiry ? [...documents].sort((left, right) => {
    const l = expiryDate(left.expires_at), r = expiryDate(right.expires_at);
    if (l && r) return l.getTime() - r.getTime();
    if (l) return -1;
    if (r) return 1;
    return left.display_name.localeCompare(right.display_name);
  }) : documents;

  return (
    <Page>
      <PageHeader eyebrow={t("Ваши файлы")} title={t("Сейф документов")} />

      <div className="flex items-center gap-3 rounded-2xl bg-card p-3.5">
        <span className="grid size-[46px] place-items-center rounded-xl bg-brand text-white"><Folder size={20} /></span>
        <div className="min-w-0 flex-1"><p className="text-[15px] font-bold">{t("Личные документы")}</p><p className="text-[12px] text-slate">{t("Файлы хранятся в закрытом Supabase Storage")}</p></div>
        <BadgeCheck className="text-emerald" />
      </div>

      {ready && !userID && (
        <Notice tone="brand">
          {t("Войдите в аккаунт, чтобы продолжить.")}{" "}
          <Link href={`${href("/login")}?next=${encodeURIComponent(href("/documents"))}`} className="font-semibold text-brand">{t("Войти")}</Link>
        </Notice>
      )}

      <button type="button" onClick={pick} disabled={uploading}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); if (event.dataTransfer.files.length) void upload(event.dataTransfer.files); }}
        className={`flex w-full flex-col items-center gap-2.5 rounded-[18px] border border-dashed bg-card px-4 py-6 text-center transition-colors ${dragging ? "border-brand bg-brand-soft" : "border-brand/30"}`}>
        {uploading ? <Loader2 className="animate-spin text-brand" /> : <FileUp size={24} className="text-brand" />}
        <span className="text-[15px] font-bold">{t(uploading ? "Загрузка в защищённое хранилище…" : "Добавить документ")}</span>
        <span className="text-[12px] text-slate">{t("PDF или изображение · приватное хранилище Supabase")}</span>
      </button>
      <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(event) => event.target.files && upload(event.target.files)} />

      {config.features.documentOCR && <Notice>{t("AI-распознавание запускается отдельно по вашему запросу. Сверяйте найденные поля с оригиналом.")}</Notice>}

      <SectionTitle action={<button type="button" onClick={() => setSortByExpiry((value) => !value)} className="text-[14px] font-semibold text-brand">{t(sortByExpiry ? "Недавние" : "По сроку")}</button>}>
        {t("Мои документы")}
      </SectionTitle>

      {ordered.length === 0 ? (
        <div className="space-y-2 rounded-2xl bg-card p-6 text-center">
          <FileText size={27} className="mx-auto text-brand" />
          <p className="text-[15px] font-semibold">{t("Пока нет документов")}</p>
          <p className="text-[13px] text-slate">{t("Добавьте паспорт, визу или справку для быстрого доступа.")}</p>
        </div>
      ) : (
        <div className="grid gap-2.5 lg:grid-cols-2">
          {ordered.map((document) => (
            <DocumentCard key={document.id} document={document} canRecognize={config.features.documentOCR}
              canCheckContract={config.features.contractAnalysis} onDelete={() => remove(document)} />
          ))}
        </div>
      )}

      <section className="space-y-2.5">
        <h2 className="text-[16px] font-bold">{t("Полезно добавить")}</h2>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {([["Паспорт", UserSquare], ["Виза / ВНЖ", Globe2], ["ИИН", Hash], ["Договор", Signature]] as const).map(([title, Icon]) => (
            <span key={title} className="flex items-center justify-center gap-2 rounded-xl bg-card py-3 text-[12px] font-medium"><Icon size={15} className="text-brand" />{t(title)}</span>
          ))}
        </div>
      </section>

      <AlertDialog open={!!error} title={t("Не удалось добавить файл")} message={error ? t(error) : ""} onClose={() => setError(null)} />
    </Page>
  );
}

function ExpiryBadge({ value }: { value: string | null }) {
  const { t, lang } = useI18n();
  const expiry = expiryDate(value);
  if (!expiry) return null;
  const days = Math.floor((expiry.getTime() - Date.now()) / 86_400_000);
  const text = days < 0 ? t("Срок истёк") : days < 120 ? t("Истекает через %lld дн.", days)
    : t("Действует до %@", new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(expiry));
  return <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber"><CalendarClock size={12} />{text}</span>;
}

function DocumentCard({ document, canRecognize, canCheckContract, onDelete }: {
  document: VaultDocument; canRecognize: boolean; canCheckContract: boolean; onDelete: () => void;
}) {
  const { t } = useI18n();
  const visionProvider = useAppConfig().aiVision;
  const [menu, setMenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [scanConsent, setScanConsent] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [shareURL, setShareURL] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [contract, setContract] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !menuRef.current?.contains(event.target as Node)) setMenu(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", close);
    return () => { window.removeEventListener("mousedown", close); window.removeEventListener("keydown", close); };
  }, [menu]);

  async function createShare() {
    setMenu(false);
    try {
      const { url } = await callFunction<{ url: string }>("create-document-share", { document_id: document.id });
      setShareURL(url);
    } catch (caught) { setActionError(friendlyError(caught)); }
  }

  async function scan() {
    setScanConsent(false); setScanning(true);
    try {
      const result = await callVaultVisionFunction<{ extracted_data?: Record<string, unknown> }>("document-ocr", { document_id: document.id }, () => downloadVaultFile(document));
      if (!result.extracted_data) throw new Error("Сервер вернул неожиданный ответ.");
      const sorted = Object.fromEntries(Object.entries(result.extracted_data).sort(([a], [b]) => a.localeCompare(b)));
      setScanResult(JSON.stringify(sorted, null, 2));
    } catch (caught) { setActionError(friendlyError(caught)); } finally { setScanning(false); }
  }

  async function share() {
    if (!shareURL) return;
    if (navigator.share) { try { await navigator.share({ title: document.display_name, url: shareURL }); return; } catch { /* cancelled */ } }
    try { await navigator.clipboard.writeText(shareURL); } catch { return; /* clipboard blocked */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const item = "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[14px] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]";
  return (
    <div className="space-y-2 rounded-2xl bg-card p-3">
      <div className="flex items-center gap-3">
        <span className="grid h-[47px] w-[43px] shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
          {document.document_type === "Паспорт" ? <UserSquare size={18} /> : <FileText size={18} />}
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="truncate text-[14px] font-semibold">{document.display_name}</p>
          <p className="text-[12px] text-slate">{t(document.document_type)}</p>
          <ExpiryBadge value={document.expires_at} />
        </div>
        <div className="relative" ref={menuRef}>
          <button type="button" onClick={() => setMenu((value) => !value)} aria-haspopup="menu" aria-expanded={menu} aria-label={document.display_name}
            className="grid h-10 w-9 place-items-center rounded-lg text-slate hover:bg-black/5 dark:hover:bg-white/10"><MoreHorizontal size={18} /></button>
          {menu && (
            <div role="menu" className="absolute right-0 top-11 z-20 w-64 overflow-hidden rounded-xl border border-line bg-card py-1 shadow-xl">
              {canCheckContract && <button role="menuitem" type="button" className={item} onClick={() => { setMenu(false); setContract(true); }}><FileSearch size={16} className="text-brand" />{t("Проверить договор")}</button>}
              {canRecognize && <button role="menuitem" type="button" className={item} onClick={() => { setMenu(false); setScanConsent(true); }}><ScanLine size={16} className="text-brand" />{t("Распознать поля с AI")}</button>}
              <button role="menuitem" type="button" className={item} onClick={createShare}><Link2 size={16} className="text-brand" />{t("Создать ссылку на 24 часа")}</button>
              <button role="menuitem" type="button" className={`${item} text-red-600`} onClick={() => { setMenu(false); setConfirmDelete(true); }}><Trash2 size={16} />{t("Удалить из списка")}</button>
            </div>
          )}
        </div>
      </div>
      {shareURL && (
        <button type="button" onClick={share} className="ml-[55px] inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand">
          {copied ? <Check size={13} /> : typeof navigator !== "undefined" && "share" in navigator ? <Share2 size={13} /> : <Copy size={13} />}
          {t("Поделиться защищённой ссылкой")}
        </button>
      )}
      {scanning && <p className="ml-[55px] flex items-center gap-2 text-[12px] text-slate"><Loader2 size={13} className="animate-spin" />{t("Распознавание…")}</p>}

      <ConfirmDialog open={confirmDelete} title={t("Убрать документ из сейфа?")} confirmTitle={t("Убрать")}
        onConfirm={() => { setConfirmDelete(false); onDelete(); }} onClose={() => setConfirmDelete(false)} />
      <ConfirmDialog open={scanConsent} title={t("Отправить документ на AI-распознавание?")} destructive={false}
        message={t("Файл будет временно передан AI-провайдеру %@ для извлечения полей. Проверьте результат по оригиналу. Номер документа не используйте без проверки.", aiProviderLabel(visionProvider, t("AI-провайдер")))}
        confirmTitle={t("Распознать")} onConfirm={scan} onClose={() => setScanConsent(false)} />
      <Modal open={!!scanResult} onClose={() => setScanResult(null)} title={t("Поля документа — проверьте по оригиналу")}>
        <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl bg-card p-3 font-mono text-[12px]">{scanResult}</pre>
        <div className="mt-4 flex justify-end"><Button onClick={() => setScanResult(null)}>{t("Готово")}</Button></div>
      </Modal>
      {contract && <ContractAnalysisDialog document={document} onClose={() => setContract(false)} />}
      <AlertDialog open={!!actionError} title={t("Не удалось выполнить действие")} message={actionError ? t(actionError) : ""} onClose={() => setActionError(null)} />
    </div>
  );
}

/** Downloads the owner's stored file (RLS: own folder only) so the browser can render/downscale it for the AI. */
export async function downloadVaultFile(document: VaultDocument): Promise<{ blob: Blob; name: string }> {
  const { data, error } = await supabase().storage.from(BUCKET).download(document.storage_path);
  if (error || !data) throw new Error("Не удалось прочитать файл.");
  return { blob: data, name: document.display_name };
}
