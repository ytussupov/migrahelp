"use client";

import { BellRing, BriefcaseMedical, Check, ChevronDown, ChevronUp, Circle, Clock, CreditCard, Eye, FileSearch, FileText, Hash, House, RefreshCw, ShieldAlert, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Card, PageHeader, SectionTitle } from "@/components/ui";
import { DEFAULT_STEPS, KZ_PROCEDURE_TEMPLATE_ID, STEP_STATUS, STEP_STATUS_ORDER, stepPreparation, type ProcedureStep, type StepStatus } from "@/data/tools";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

const STEP_ICONS: LucideIcon[] = [BellRing, House, Hash, CreditCard, BriefcaseMedical];
const STATUS_ICONS: Record<StepStatus, LucideIcon> = { not_started: Circle, in_progress: Clock, under_review: Eye, completed: Check };

type TemplateStep = { id: string; position: number; title: string; instructions: string | null; required_documents: string[] | null; source_urls: string[] | null };

/** Same queries as SupabaseService.fetchProcedureSteps: latest procedure (created on first visit) joined with its template steps. */
async function fetchProcedureSteps(userID: string): Promise<ProcedureStep[]> {
  const client = supabase();
  const latest = () => client.from("user_procedures").select("id,template_id").eq("owner_id", userID).order("created_at", { ascending: false }).limit(1);
  let { data: procedures, error } = await latest();
  if (error) throw error;
  if (!procedures?.length) {
    const created = await client.rpc("start_user_procedure", { p_template_id: KZ_PROCEDURE_TEMPLATE_ID });
    if (created.error) throw created.error;
    ({ data: procedures, error } = await latest());
    if (error) throw error;
  }
  const procedure = procedures?.[0];
  if (!procedure) return [];
  const [saved, templates] = await Promise.all([
    client.from("user_procedure_steps").select("id,template_step_id,status").eq("user_procedure_id", procedure.id),
    client.from("procedure_template_steps").select("id,position,title,instructions,required_documents,source_urls").eq("template_id", procedure.template_id).order("position", { ascending: true }),
  ]);
  if (saved.error) throw saved.error;
  if (templates.error) throw templates.error;
  const byID = new Map((templates.data as TemplateStep[]).map((template) => [template.id, template]));
  return (saved.data ?? []).flatMap((step) => {
    const template = byID.get(step.template_step_id as string);
    if (!template) return [];
    return [{
      id: template.position, title: template.title, detail: "",
      instructions: template.instructions ?? undefined, documents: template.required_documents ?? [],
      status: (STEP_STATUS_ORDER.includes(step.status as StepStatus) ? step.status : "not_started") as StepStatus,
      remoteID: step.id as string, sourceURLs: template.source_urls ?? [],
    }];
  }).sort((a, b) => a.id - b.id);
}

export function Roadmap() {
  const { t } = useI18n();
  const { user, ready } = useAuth();
  const userID = user?.id ?? null;
  const [steps, setSteps] = useState<ProcedureStep[]>(DEFAULT_STEPS);
  const completed = steps.filter((step) => step.status === "completed").length;
  const progress = steps.length ? completed / steps.length : 0;

  useEffect(() => {
    if (!ready) return;
    // A different (or no) account must not keep the previous account's steps.
    setSteps(DEFAULT_STEPS);
    if (!userID) return;
    let cancelled = false;
    fetchProcedureSteps(userID).then((remote) => { if (!cancelled && remote.length) setSteps(remote); }).catch(() => { /* keep the default route */ });
    return () => { cancelled = true; };
  }, [userID, ready]);

  const advance = useCallback((step: ProcedureStep) => {
    const next = STEP_STATUS_ORDER[(STEP_STATUS_ORDER.indexOf(step.status) + 1) % STEP_STATUS_ORDER.length];
    setSteps((current) => current.map((item) => (item.id === step.id ? { ...item, status: next } : item)));
    // Query builders only run when awaited / then-ed; roll back the optimistic change if the save fails.
    if (step.remoteID) {
      void supabase().from("user_procedure_steps").update({ status: next }).eq("id", step.remoteID).then(({ error }) => {
        if (error) setSteps((current) => current.map((item) => (item.id === step.id ? { ...item, status: step.status } : item)));
      });
    }
  }, []);

  return (
    <>
      <PageHeader eyebrow={t("Пошаговый маршрут")} title={t("Легализация")} />
      <div className="flex items-center gap-4 rounded-[21px] p-4 text-white" style={{ background: "linear-gradient(135deg, var(--brand), #3d85e8)" }}>
        <div className="relative size-14 shrink-0" role="img" aria-label={`${Math.round(progress * 100)}%`}>
          <svg viewBox="0 0 36 36" className="size-14 -rotate-90">
            <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="3.5" />
            <circle cx="18" cy="18" r="15" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round"
              strokeDasharray={`${progress * 94.25} 94.25`} className="transition-[stroke-dasharray] duration-500" />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-sm font-bold">{Math.round(progress * 100)}%</span>
        </div>
        <div>
          <p className="text-base font-bold">{t("Переезд в Казахстан")}</p>
          <p className="text-xs text-white/85">{t("%lld из %lld шагов завершено", completed, steps.length)}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-2xl bg-card p-3.5 text-[13px] font-semibold">
        <RefreshCw size={16} className="text-brand" /><span className="min-w-0 flex-1">{t("Трекер: регистрация и базовые документы")}</span>
        <ChevronDown size={14} className="text-slate" aria-hidden />
      </div>

      <SectionTitle>{t("Ваши шаги")}</SectionTitle>
      <ol className="rounded-[18px] bg-card px-4">
        {steps.map((step, index) => (
          <StepCard key={step.id} step={step} number={index + 1} isLast={index === steps.length - 1} advance={() => advance(step)} />
        ))}
      </ol>

      <Card className="flex gap-2.5 text-[12px] text-slate">
        <ShieldAlert size={18} className="shrink-0 text-amber" />
        <p>{t("Сроки и перечень документов могут зависеть от гражданства и основания пребывания. Сверяйте требования с официальными источниками.")}</p>
      </Card>
    </>
  );
}

function StepCard({ step, number, isLast, advance }: { step: ProcedureStep; number: number; isLast: boolean; advance: () => void }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const status = STEP_STATUS[step.status];
  const Icon = STEP_ICONS[step.id - 1] ?? FileText;
  const StatusIcon = STATUS_ICONS[step.status];
  const detail = step.instructions !== undefined
    ? [step.instructions ? t(step.instructions) : "", step.documents?.length ? t("Подготовить: ") + step.documents.map((doc) => t(doc)).join(" · ") : ""].filter(Boolean).join("  ")
    : t(step.detail);

  return (
    <li className="flex gap-3 pt-3.5">
      <div className="flex w-9 shrink-0 flex-col items-center">
        <span className="grid size-9 place-items-center rounded-full text-xs font-bold" style={{ color: status.color, background: `color-mix(in srgb, ${status.color} 12%, transparent)` }}>
          {step.status === "completed" ? <Check size={15} strokeWidth={3} /> : number}
        </span>
        {!isLast && <span className="mt-1 w-0.5 flex-1 bg-gray-400/20" />}
      </div>
      <div className={`min-w-0 flex-1 border-b border-line ${isLast ? "border-transparent pb-3" : "pb-3.5"}`}>
        <div className="flex gap-2">
          <Icon size={15} className="mt-0.5 shrink-0 text-brand" />
          <div className="min-w-0">
            <p className="text-[14px] font-bold">{t(step.title)}</p>
            <p className="mt-0.5 text-[12px] text-slate">{detail}</p>
          </div>
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          <span className="flex items-center gap-1 text-[11px] font-semibold" style={{ color: status.color }}><StatusIcon size={12} />{t(status.title)}</span>
          <span className="flex-1" />
          <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}
            aria-label={t(expanded ? "Скрыть документы" : "Показать документы")} className="grid size-8 place-items-center rounded-full text-brand hover:bg-brand-soft">
            {expanded ? <ChevronUp size={15} /> : <FileSearch size={15} />}
          </button>
          <button type="button" onClick={advance} className="rounded-full bg-brand-soft px-3 py-1.5 text-[11px] font-semibold text-brand">{t("Изменить")}</button>
        </div>
        {expanded && (
          <div className="mt-2.5 space-y-1.5 rounded-xl bg-canvas p-3 text-[12px]">
            <p className="text-[10px] font-bold tracking-[0.08em] text-slate">{t("ЧТО ПОДГОТОВИТЬ")}</p>
            <p>{t(stepPreparation(step.id))}</p>
            {step.sourceURLs.map((url, index) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="block font-medium text-brand hover:underline">
                {t("Официальный источник %lld", index + 1)}
              </a>
            ))}
            <p className="text-[11px] text-slate">{t("Госпошлины и сроки уточняйте в официальной службе.")}</p>
          </div>
        )}
      </div>
    </li>
  );
}

