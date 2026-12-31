"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Closes the box that holds this element. */
export const closeDialog = (element: Element) => element.closest("dialog")?.close();

/** A modal box. showModal traps focus, and closing returns it to the button that opened the box. */
export function FormDialog({ title, subtitle, onClose, children }: { title: string; subtitle: ReactNode; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element?.open) element?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto border-2 border-link bg-page p-4 text-ink backdrop:bg-black/60"
    >
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mb-4 text-sm">{subtitle}</p>
      {children}
    </dialog>
  );
}
