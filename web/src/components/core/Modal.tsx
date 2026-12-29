"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

/** Sheet-like dialog: bottom sheet on phones, centered card on larger screens. Escape / backdrop close unless `locked`. */
export function Modal({ open, onClose, title, children, locked = false, closeLabel = "Закрыть", wide = false }: {
  open: boolean; onClose: () => void; title?: string; children: React.ReactNode; locked?: boolean; closeLabel?: string; wide?: boolean;
}) {
  const titleID = useId();
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !locked) closeRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); previous?.focus?.(); };
  }, [open, locked]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-black/40 sm:items-center sm:p-6" onClick={() => { if (!locked) onClose(); }}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={title ? titleID : undefined}
        onClick={(event) => event.stopPropagation()}
        className={`max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-canvas p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl outline-none sm:rounded-3xl ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}>
        {(title || !locked) && (
          <div className="mb-3 flex items-center justify-between gap-3">
            {title ? <h2 id={titleID} className="text-lg font-bold tracking-tight">{title}</h2> : <span />}
            {!locked && (
              <button type="button" onClick={onClose} aria-label={closeLabel} className="-mr-1 grid size-11 shrink-0 place-items-center rounded-full bg-card text-slate hover:text-ink">
                <X size={17} />
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
