"use client";

import { Copy, FilePlus2, FileText, Printer } from "lucide-react";
import { useState } from "react";
import { Button, Card, inputClass, PageHeader } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { PremiumLockedCard, usePremiumLock } from "./shared";

type Kind = "inquiry" | "accommodation";
const KINDS: Record<Kind, string> = { inquiry: "Заявление / запрос в госорган", accommodation: "Подтверждение проживания" };

/**
 * OfflineDocumentGeneratorView: fills a draft locally, without AI or network. The document text is Russian, as on iOS,
 * because it is addressed to Kazakh authorities. "Save as PDF" uses the browser's print dialog.
 */
function buildDocument(kind: Kind, fields: { fullName: string; passport: string; address: string; recipient: string; purpose: string }) {
  const { passport, address, recipient, purpose } = fields;
  const name = fields.fullName.trim();
  const today = new Intl.DateTimeFormat("ru", { dateStyle: "long" }).format(new Date());
  const title = kind === "inquiry" ? "ЗАЯВЛЕНИЕ / ЗАПРОС" : "ПОДТВЕРЖДЕНИЕ ПРОЖИВАНИЯ";
  const body = kind === "inquiry"
    ? `Прошу рассмотреть обращение по следующему вопросу:\n\n${purpose || "[Укажите вопрос]"}\n\nПриложения: [перечислите документы при наличии].\n\nПрошу направить ответ по указанным контактным данным.`
    : `Настоящим подтверждаю, что предоставляю место проживания по адресу:\n\n${address || "[Укажите полный адрес]"}\n\nСведения о периоде и условиях проживания:\n${purpose || "[Укажите период и дополнительные сведения]"}\n\nДокумент не заменяет обязательные уведомления или регистрацию, если они требуются применимыми правилами.`;
  const header = kind === "inquiry" ? `Адресат: ${recipient || "[государственный орган]"}\n\n` : `Принимающая сторона: ${recipient || "[ФИО]"}\n\n`;
  const content = `${header}Заявитель: ${name}\nПаспорт: ${passport || "[при необходимости]"}\nАдрес: ${address || "[укажите адрес]"}\n\n${body}\n\nДата: ${today}\n\nПодпись: __________________________`;
  return { title, content };
}

const PRINT_CSS = `@media print {
  body * { visibility: hidden !important; }
  #mh-print, #mh-print * { visibility: visible !important; }
  #mh-print { position: absolute; inset: 0 auto auto 0; width: 100%; padding: 0; color: #000; background: #fff; }
  @page { size: A4; margin: 17mm; }
}`;

export function FormGenerator() {
  const { t } = useI18n();
  const premium = usePremiumLock();
  const [kind, setKind] = useState<Kind>("inquiry");
  const [fields, setFields] = useState({ fullName: "", passport: "", address: "", recipient: "", purpose: "" });
  const [result, setResult] = useState<{ title: string; content: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const set = (key: keyof typeof fields) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFields((current) => ({ ...current, [key]: event.target.value }));
    setResult(null);
  };
  const inquiry = kind === "inquiry";

  const copy = async () => {
    if (!result) return;
    try { await navigator.clipboard.writeText(`${result.title}\n\n${result.content}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* blocked */ }
  };

  if (premium.locked) return (<><PageHeader title={t("Шаблоны документов")} /><PremiumLockedCard feature="templates" icon={FileText} /></>);

  return (
    <>
      <style>{PRINT_CSS}</style>
      <PageHeader title={t("Шаблоны документов")} />
      <form className="grid gap-4 md:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (fields.fullName.trim()) setResult(buildDocument(kind, fields)); }}>
        <Card className="space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate">{t("Выберите шаблон")}</p>
          <label className="block space-y-1 text-[13px] text-slate">{t("Тип документа")}
            <select value={kind} onChange={(event) => { setKind(event.target.value as Kind); setResult(null); }} className={inputClass + " text-ink"}>
              {(Object.keys(KINDS) as Kind[]).map((item) => <option key={item} value={item}>{t(KINDS[item])}</option>)}
            </select>
          </label>
          <p className="pt-2 text-[11px] font-bold uppercase tracking-[0.08em] text-slate">{t("Ваши данные")}</p>
          <input value={fields.fullName} onChange={set("fullName")} required placeholder={t("ФИО полностью")} aria-label={t("ФИО полностью")} className={inputClass} autoComplete="name" />
          <input value={fields.passport} onChange={set("passport")} placeholder={t("Паспорт (при необходимости)")} aria-label={t("Паспорт (при необходимости)")} className={inputClass} autoComplete="off" />
          <textarea value={fields.address} onChange={set("address")} rows={2} placeholder={t("Адрес проживания")} aria-label={t("Адрес проживания")} className={inputClass + " h-auto py-2.5"} autoComplete="street-address" />
        </Card>
        <Card className="space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate">{t(inquiry ? "Кому и по какому вопросу" : "Данные принимающей стороны")}</p>
          <input value={fields.recipient} onChange={set("recipient")} placeholder={t(inquiry ? "Государственный орган" : "ФИО принимающей стороны")}
            aria-label={t(inquiry ? "Государственный орган" : "ФИО принимающей стороны")} className={inputClass} />
          <textarea value={fields.purpose} onChange={set("purpose")} rows={4} placeholder={t(inquiry ? "Суть обращения" : "Период проживания / примечание")}
            aria-label={t(inquiry ? "Суть обращения" : "Период проживания / примечание")} className={inputClass + " h-auto py-2.5"} />
          <Button type="submit" disabled={!fields.fullName.trim()} className="w-full"><FilePlus2 size={17} />{t("Сформировать документ")}</Button>
        </Card>
      </form>

      {result && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => window.print()}><Printer size={17} />{t("Сохранить как PDF / распечатать")}</Button>
            <Button variant="soft" onClick={copy}><Copy size={16} />{t(copied ? "Скопировано" : "Скопировать")}</Button>
          </div>
          <article id="mh-print" lang="ru" className="mx-auto w-full max-w-[210mm] rounded-2xl bg-white p-8 text-black shadow-lg md:p-12">
            <p className="text-[15px] font-bold tracking-wide">MIGRAHELP</p>
            <h2 className="mt-4 text-lg font-bold">{result.title}</h2>
            <div className="mt-8 whitespace-pre-wrap text-[13px] leading-relaxed">{result.content}</div>
          </article>
        </>
      )}

      <p className="text-[12px] text-slate">{t("Это автоматически заполненный черновик, а не утверждённый государством бланк или юридическая консультация. Проверьте требования адресата, заполните недостающие данные и подпишите документ только после проверки.")}</p>
    </>
  );
}
