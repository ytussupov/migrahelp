"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui";

/** Native <dialog> sheet (focus trap, Esc to close) styled like the iOS sheets. */
export function Modal({ open, onClose, title, children, wide = false }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean;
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
      className={`m-auto w-[calc(100%-2rem)] ${wide ? "max-w-2xl" : "max-w-lg"} max-h-[90dvh] rounded-3xl bg-canvas p-0 text-ink shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-sm`}>
      {open && (
        <div className="flex max-h-[90dvh] flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-line py-1.5 pl-5 pr-3">
            <h2 className="min-w-0 text-[17px] font-bold">{title}</h2>
            <button type="button" onClick={onClose} aria-label={t("Закрыть")} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-slate hover:text-ink"><span className="grid size-8 place-items-center rounded-full bg-card">
              <X size={16} /></span>
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

/** Confirmation like iOS `.confirmationDialog` / `.alert` with a destructive action. */
export function ConfirmDialog({ open, title, message, confirmTitle, onConfirm, onClose, destructive = true, busy = false }: {
  open: boolean; title: string; message?: string; confirmTitle: string; onConfirm: () => void; onClose: () => void; destructive?: boolean; busy?: boolean;
}) {
  const { t } = useI18n();
  return (
    <Modal open={open} onClose={onClose} title={title}>
      {message && <p className="text-[14px] text-slate">{message}</p>}
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="soft" onClick={onClose}>{t("Отмена")}</Button>
        <Button variant={destructive ? "danger" : "primary"} onClick={onConfirm} disabled={busy}>{confirmTitle}</Button>
      </div>
    </Modal>
  );
}

/** Simple message alert ("MigraHelp" + "Понятно"). */
export function AlertDialog({ open, title, message, onClose }: { open: boolean; title: string; message: string; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="whitespace-pre-wrap text-[14px] text-ink/90">{message}</p>
      <div className="mt-5 flex justify-end"><Button onClick={onClose}>{t("Понятно")}</Button></div>
    </Modal>
  );
}
