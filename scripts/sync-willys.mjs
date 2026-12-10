import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const endpoint = "https://www.willys.se/search/campaigns/offline";
export const storeId = "willys-framnas";
const text = value => typeof value === "string" ? value.trim() : "";

function date(value) {
  const parts = /^(\d{1,2})\/(\d{1,2})-(\d{4})$/.exec(text(value));
  if (!parts) return null;
  const iso = [parts[3], parts[2].padStart(2, "0"), parts[1].padStart(2, "0")].join("-");
  const parsed = new Date(iso);
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === iso ? iso : null;
}

export function extractOffers(rows, today) {
  const offers = new Map();
  for (const product of rows) {
    if (!Array.isArray(product?.potentialPromotions)) continue;
    for (const promotion of product.potentialPromotions) {
      if (!promotion || !["GENERAL", "LOYALTY"].includes(promotion.campaignType)) continue;
      const start = date(promotion.startDate), end = date(promotion.endDate);
      if (!start || !end || start > today || end < today) continue;
      const name = text(product.name) || text(promotion.name);
      const code = text(promotion.code), productCode = text(promotion.mainProductCode);
      const price = promotion.price;
      if (!name || !code || !productCode || typeof price !== "number" || !Number.isFinite(price) || price <= 0) continue;
      const quantity = promotion.qualifyingCount;
      const label = [text(promotion.conditionLabel), text(promotion.rewardLabel)].filter(Boolean).join(" ");
      const multibuy = Number.isInteger(quantity) && quantity > 1 && /\bför\b/i.test(label);
      const priceType = multibuy ? "multibuy" : /\/kg\b/i.test(label) ? "perKg"
        : /\/(?:st|förp)\b/i.test(label) ? "perUnit" : null;
      if (!priceType) continue;
      const brand = text(product.manufacturer), size = text(product.displayVolume);
      const memberOnly = promotion.campaignType === "LOYALTY";
      const conditions = [memberOnly ? "Willys Plus" : "", label, text(promotion.redeemLimitLabel)].filter(Boolean).join(" · ");
      const id = `${storeId}-${code}-${productCode}`;
      offers.set(id, { id, displayName: [name, brand, size === "Styck" ? "" : size].filter(Boolean).join(" "),
        normalizedName: name.toLocaleLowerCase("sv-SE"), brand, category: "other", price, priceType,
        memberOnly, conditions, ...(multibuy ? { multibuy: { quantity, totalPrice: price }, quantityRequirement: quantity } : {}),
        validFrom: start, validTo: end });
    }
  }
  return [...offers.values()];
}

export async function collectOffers(fetchPage = fetch, now = new Date()) {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(now);
  const results = [];
  let pages = 1;
  for (let page = 0; page < pages; page++) {
    const url = new URL(endpoint);
    url.search = new URLSearchParams({ q: "2105", type: "PERSONAL_GENERAL", page: String(page), size: "100" });
    const response = await fetchPage(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`Willys gav HTTP ${response.status}`);
    const data = await response.json();
    const count = data.pagination?.numberOfPages;
    if (!Array.isArray(data.results) || !Number.isInteger(count) || count < 1 || count > 10
      || data.pagination.currentPage !== page || (page > 0 && count !== pages)) throw new Error("Oväntat kampanjformat");
    pages = count;
    results.push(...data.results);
  }
  const items = extractOffers(results, today);
  if (!items.length) throw new Error("Inga verifierbara, aktuella erbjudanden för Framnäs");
  return { version: 1, storeId, fetchedAt: now.toISOString(), items };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const data = await collectOffers();
    await mkdir("dist/offers", { recursive: true });
    await writeFile("dist/offers/willys-framnas.json", JSON.stringify(data));
    console.log(`Willys Framnäs: ${data.items.length} aktuella erbjudanden.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Willys-hämtning misslyckades");
    process.exitCode = 1;
  }
}
