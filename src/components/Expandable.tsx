import { useState, type ReactNode } from "react";

export function Expandable({ title, children, className = "" }: {
  title: string; children: ReactNode; className?: string;
}) {
  const [open, setOpen] = useState(true);
  return <section className={`expandable-panel ${className}`}>
    <button type="button" className="collapsible-toggle" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <span aria-hidden="true">{open ? "▾" : "▸"}</span><b>{title}</b>
    </button>
    <div hidden={!open}>{children}</div>
  </section>;
}
