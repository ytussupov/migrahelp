"use client";

import { Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { friendlyError } from "@/components/account/api";
import { Button, inputClass } from "@/components/ui";
import { DOC_TYPES } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { OrgDocumentScan } from "./OrgDocumentScan";
import { lastFour, orgError, type Organization, type OrgDocument } from "./orgData";

/** Add / edit one document of an employee. Only the last 4 characters of the number are ever stored. */
export function OrgDocumentForm({ org, personID, doc, onDone }: { org: Organization; personID: string; doc: OrgDocument | null; onDone: (changed: boolean) => void }) {
  const { t } = useI18n();
  const [docType, setDocType] = useState(doc?.doc_type ?? "work_permit");
  const [number, setNumber] = useState(doc?.number_last4 ?? "");
  const [trimmed, setTrimmed] = useState(false);
  const [issued, setIssued] = useState(doc?.issued_at ?? "");
  const [expires, setExpires] = useState(doc?.expires_at ?? "");
  const [notes, setNotes] = useState(doc?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setNumberSafely(value: string) {
    const clean = value.replace(/[^A-Za-z0-9]/g, "");
    setTrimmed(clean.length > 4);
    setNumber(clean.slice(-4));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (issued && expires && issued > expires) { setError(t("Дата окончания раньше даты выдачи.")); return; }
    setBusy(true); setError(null);
    const values = { doc_type: docType, number_last4: lastFour(number), issued_at: issued || null, expires_at: expires || null, notes: notes.trim().slice(0, 500) || null };
    const { error: saveError } = doc
      ? await supabase().from("org_documents").update(values).eq("id", doc.id).eq("org_id", org.id)
      : await supabase().from("org_documents").insert({ ...values, org_id: org.id, person_id: personID });
    setBusy(false);
    if (saveError) { setError(t(orgError(saveError, friendlyError))); return; }
    onDone(true);
  }

  const caption = "text-[13px] font-semibold text-slate";
  return (
    <form onSubmit={save} className="grid gap-3 rounded-2xl bg-card p-4 sm:grid-cols-2">
      {/* Mount point: document photo scanning (owned by the notifications/scan feature). */}
      <div className="sm:col-span-2">
        <OrgDocumentScan orgId={org.id} onResult={(r: { doc_type?: string; expires_at?: string; issued_at?: string; number_last4?: string }) => {
          if (r.doc_type && DOC_TYPES.some((d) => d.id === r.doc_type)) setDocType(r.doc_type);
          if (r.expires_at) setExpires(r.expires_at);
          if (r.issued_at) setIssued(r.issued_at);
          if (r.number_last4) setNumberSafely(r.number_last4);
        }} />
      </div>
      <label className="space-y-1"><span className={caption}>{t("Тип документа")}</span>
        <select value={docType} onChange={(e) => setDocType(e.target.value)} className={inputClass}>
          {DOC_TYPES.map((d) => <option key={d.id} value={d.id}>{t(d.title)}</option>)}
        </select></label>
      <label className="space-y-1"><span className={caption}>{t("Последние 4 символа номера")}</span>
        <input inputMode="text" autoComplete="off" value={number} onChange={(e) => setNumberSafely(e.target.value)} className={inputClass} placeholder="1234" />
        {trimmed && <span className="block text-[12px] text-amber">{t("Полный номер обрезан до последних 4 символов")}</span>}</label>
      <label className="space-y-1"><span className={caption}>{t("Дата выдачи")}</span>
        <input type="date" value={issued} onChange={(e) => setIssued(e.target.value)} className={inputClass} /></label>
      <label className="space-y-1"><span className={caption}>{t("Действует до")}</span>
        <input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className={inputClass} /></label>
      <label className="space-y-1 sm:col-span-2"><span className={caption}>{t("Заметки")}</span>
        <input maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} /></label>
      <p className="flex items-start gap-1.5 text-[12px] text-slate sm:col-span-2"><ShieldCheck size={14} className="mt-px shrink-0 text-emerald" />{t("Храните только последние 4 символа номера")}</p>
      {error && <p className="text-[13px] text-red-600 sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{t("Сохранить")}</Button>
        <Button variant="soft" onClick={() => onDone(false)}>{t("Отмена")}</Button>
      </div>
    </form>
  );
}
