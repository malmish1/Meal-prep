import { useState } from "react";
import type { ShoppingItem } from "../domain/weeklyPlan";
import { formatShoppingList, parseIngredientQuantity, practicalAmount } from "../weekly/generator";

type Check = "home" | "more";
const rowKey = (item: ShoppingItem) => JSON.stringify([item.normalizedName, item.unit]);
const parseAmount = (value: string) => {
  const parsed = value.trim().startsWith(",") || value.trim().startsWith(".")
    ? parseIngredientQuantity("0" + value.trim()) : parseIngredientQuantity(value);
  return parsed != null && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

export function ShoppingChecklist({ planId, items, onCopy }: {
  planId: string; items: ShoppingItem[]; onCopy: (text: string) => void;
}) {
  const storageKey = `meal-prep-shopping-v1-${planId}`;
  const [checks, setChecks] = useState<Record<string, Check>>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) ?? "{}") ?? {}; } catch { return {}; }
  });
  const quantitiesKey = storageKey + "-amounts";
  const [amounts, setAmounts] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem(quantitiesKey) ?? "{}") ?? {}; } catch { return {}; }
  });
  function setAmount(key: string, value: string) {
    const next = { ...amounts, [key]: value };
    setAmounts(next);
    try { localStorage.setItem(quantitiesKey, JSON.stringify(next)); } catch { /* session-only */ }
  }
  function toggle(key: string, value: Check) {
    const next = { ...checks };
    if (next[key] === value) delete next[key];
    else next[key] = value;
    setChecks(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* session-only */ }
  }
  function homeAmount(item: ShoppingItem) {
    return amounts[rowKey(item)] ?? (item.homeQuantity && item.homeQuantity > 0 &&
      item.buyQuantity != null && item.requiredQuantity != null && item.buyQuantity < item.requiredQuantity
      ? String(item.homeQuantity).replace(".", ",") : "");
  }
  function missingAmount(item: ShoppingItem) {
    const home = parseAmount(homeAmount(item));
    return home == null || item.requiredQuantity == null ? null
      : Math.max(0, Math.round((item.requiredQuantity - home) * 100) / 100);
  }
  const shopping = items.filter(item => {
    const check = checks[rowKey(item)];
    return check !== "home" && (check !== "more" || missingAmount(item) !== 0);
  });
  function copy() {
    const rows = shopping.filter(item => checks[rowKey(item)] !== "more").map(item => ({
      ...item, buyQuantity: item.requiredQuantity, quantity: item.requiredQuantity,
    }));
    const more = shopping.filter(item => checks[rowKey(item)] === "more");
    const lines = more.map(item => {
      const remainder = missingAmount(item);
      return `${item.displayName} — ${remainder != null ? practicalAmount(remainder, item.unit) : "mängd att kontrollera"}`;
    });
    onCopy(formatShoppingList(rows) + (lines.length ? "\n\nBEHÖVER MER\n" + lines.join("\n") : ""));
  }
  return <>
    {items.length ? <ul className="shopping-checklist">{items.map(item => {
      const key = rowKey(item);
      const more = checks[key] === "more";
      const home = more ? homeAmount(item) : "";
      const missing = more ? missingAmount(item) : null;
      const invalid = home.trim() !== "" && parseAmount(home) == null;
      return <li key={key}>
        <div className="shopping-item-summary"><strong>{item.displayName}</strong><span>{item.requiredQuantity == null
          ? item.unscaledText || "Kontrollera mängd" : practicalAmount(item.requiredQuantity, item.unit)}</span></div>
        <div className="shopping-checks" role="group" aria-label={item.displayName}>
          <label><input type="checkbox" checked={checks[key] === "home"} onChange={() => toggle(key, "home")}/> Hemma</label>
          <label><input type="checkbox" checked={more} onChange={() => toggle(key, "more")}/> Behöver mer</label>
        </div>
        {more ? <div className="shopping-amount">
          <label>Hemma{item.unit ? ` (${item.unit})` : ""}
            <input type="text" inputMode="decimal" aria-label={`Mängd hemma för ${item.displayName}${item.unit ? ` (${item.unit})` : ""}`}
              aria-invalid={invalid} value={home} onChange={event => setAmount(key, event.target.value)}/>
          </label>
          <output>{invalid ? "Ange en giltig mängd" : missing === 0 ? "Inget saknas"
            : missing == null ? "Mängd att kontrollera" : `Saknas: ${practicalAmount(missing, item.unit)}`}</output>
        </div> : null}
      </li>;
    })}</ul> : <p>Inga ingrediensbehov har lagts till.</p>}
    <button className="primary" disabled={!shopping.length} onClick={copy}>KOPIERA INKÖPSLISTA</button>
    {items.length > 0 && !shopping.length ? <p>Allt finns hemma.</p> : null}
  </>;
}
