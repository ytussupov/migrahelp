"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useI18n } from "@/i18n/client";

/** Side sheet (full screen on phones): native <dialog> for focus trap and Esc. */
export function Drawer({ open, onClose, title, subtitle, children }: {
  open: boolean; onClose: () => void; title: string; subtitle?: string; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useI18n();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === ref.current) onClose(); }}
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-full bg-canvas p-0 text-ink shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-sm md:max-w-2xl md:rounded-l-3xl">
      {open && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-line py-2 pl-5 pr-3">
            <div className="min-w-0">
              <h2 className="truncate text-[17px] font-bold">{title}</h2>
              {subtitle && <p className="truncate text-[13px] text-slate">{subtitle}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label={t("Закрыть")} className="grid size-11 shrink-0 place-items-center rounded-full text-slate hover:text-ink">
              <span className="grid size-8 place-items-center rounded-full bg-card"><X size={16} /></span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-5 md:px-6">{children}</div>
        </div>
      )}
    </dialog>
  );
}
