"use client";

import { useState } from "react";
import { inputClass } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import type { Organization } from "../orgData";
import { AuditFeed } from "./AuditFeed";
import type { OrgData } from "./hrData";

/** Who changed what and when (written by database triggers; read-only for everyone). */
export function AuditTab({ org, data }: { org: Organization; data: OrgData }) {
  const { t } = useI18n();
  const [personID, setPersonID] = useState("");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label={t("Сотрудник")} value={personID} onChange={(e) => setPersonID(e.target.value)} className={`${inputClass} h-10 w-full sm:w-80`}>
          <option value="">{t("Все изменения")}</option>
          {data.people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
        </select>
        <p className="text-[12px] text-slate">{t("Журнал ведётся автоматически и не редактируется. Номера документов в журнал не попадают.")}</p>
      </div>
      <AuditFeed key={personID || "all"} orgID={org.id} members={data.members} personID={personID || undefined} />
    </div>
  );
}
