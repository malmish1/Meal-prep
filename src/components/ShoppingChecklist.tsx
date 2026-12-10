import { useState } from "react";
import type { ShoppingItem } from "../domain/weeklyPlan";
import { formatShoppingList, practicalAmount } from "../weekly/generator";

type Check = "home" | "more";
const rowKey = (item: ShoppingItem) => JSON.stringify([item.normalizedName, item.unit]);

export function ShoppingChecklist({ planId, items, onCopy }: {
  planId: string; items: ShoppingItem[]; onCopy: (text: string) => void;
}) {
  const storageKey = `meal-prep-shopping-v1-${planId}`;
  const [checks, setChecks] = useState<Record<string, Check>>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) ?? "{}") ?? {}; } catch { return {}; }
  });
  function toggle(key: string, value: Check) {
    const next = { ...checks };
    if (next[key] === value) delete next[key];
    else next[key] = value;
    setChecks(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* session-only */ }
  }
  const shopping = items.filter(item => checks[rowKey(item)] !== "home");
  function copy() {
    const rows = shopping.filter(item => checks[rowKey(item)] !== "more").map(item => ({
      ...item, buyQuantity: item.requiredQuantity, quantity: item.requiredQuantity,
    }));
    const more = shopping.filter(item => checks[rowKey(item)] === "more");
    const lines = more.map(item => {
      const remainder = item.buyQuantity;
      const known = typeof remainder === "number" && remainder > 0 &&
        typeof item.requiredQuantity === "number" && remainder < item.requiredQuantity;
      return `${item.displayName} — ${known ? practicalAmount(remainder, item.unit) : "mängd att kontrollera"}`;
    });
    onCopy(formatShoppingList(rows) + (lines.length ? "\n\nBEHÖVER MER\n" + lines.join("\n") : ""));
  }
  return <>
    {items.length ? <ul className="shopping-checklist">{items.map(item => {
      const key = rowKey(item);
      return <li key={key}>
        <div><strong>{item.displayName}</strong><span>{item.requiredQuantity == null
          ? item.unscaledText || "Kontrollera mängd" : practicalAmount(item.requiredQuantity, item.unit)}</span></div>
        <div className="shopping-checks" role="group" aria-label={item.displayName}>
          <label><input type="checkbox" checked={checks[key] === "home"} onChange={() => toggle(key, "home")}/> Hemma</label>
          <label><input type="checkbox" checked={checks[key] === "more"} onChange={() => toggle(key, "more")}/> Behöver mer</label>
        </div>
      </li>;
    })}</ul> : <p>Inga ingrediensbehov har lagts till.</p>}
    <button className="primary" disabled={!shopping.length} onClick={copy}>KOPIERA INKÖPSLISTA</button>
    {items.length > 0 && !shopping.length ? <p>Allt finns hemma.</p> : null}
  </>;
}
