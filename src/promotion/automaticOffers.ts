import { emptyPromotion, type PromotionItem, type StoreId } from "../domain/promotion";
import { getSetting, setSetting } from "../storage/db";
import { getSelectedPromotionWeeks } from "../storage/promotions";

const storeId = "willys-framnas";
const cacheKey = "willys-framnas-offers-v1";
const isDate = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

export function readWillysOffers(value: unknown, now = new Date()): PromotionItem[] {
  if (!value || typeof value !== "object") return [];
  const feed = value as Record<string, unknown>;
  if (feed.version !== 1 || feed.storeId !== storeId || typeof feed.fetchedAt !== "string" || !Array.isArray(feed.items)) return [];
  const time = Date.parse(feed.fetchedAt), today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(now);
  if (!Number.isFinite(time) || time > +now + 5 * 60_000 || +now - time > 48 * 3600_000) return [];
  return feed.items.flatMap(row => {
    if (!row || typeof row.id !== "string" || !row.id.startsWith(storeId + "-") ||
      typeof row.displayName !== "string" || !row.displayName.trim() || typeof row.price !== "number" ||
      !Number.isFinite(row.price) || row.price <= 0 ||
      !isDate(row.validFrom) || !isDate(row.validTo) || row.validFrom > today || row.validTo < today) return [];
    const type = row.priceType, quantity = row.multibuy?.quantity;
    if (type !== "perKg" && type !== "perUnit" && type !== "multibuy") return [];
    if (type === "multibuy" && (!Number.isInteger(quantity) || quantity < 2)) return [];
    return [{ ...emptyPromotion(), id: row.id, flyerId: cacheKey, storeName: "Willys Framnäs",
      displayName: row.displayName, normalizedName: row.displayName.toLocaleLowerCase("sv-SE"), price: row.price,
      priceType: type, memberOnly: row.memberOnly === true, conditions: typeof row.conditions === "string" ? row.conditions : undefined,
      ...(type === "multibuy" ? { multibuy: { quantity, totalPrice: row.price }, quantityRequirement: quantity } : {}),
      createdAt: feed.fetchedAt as string, updatedAt: feed.fetchedAt as string }];
  });
}

async function loadWillysOffers() {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}offers/willys-framnas.json`, {
      cache: "no-cache", signal: AbortSignal.timeout(3500),
    });
    if (response.ok) {
      const feed: unknown = await response.json();
      const items = readWillysOffers(feed);
      if (items.length) {
        await setSetting(cacheKey, feed).catch(() => undefined);
        return items;
      }
    }
  } catch { /* Offline or unpublished feed: check the latest saved data. */ }
  return readCachedWillysOffers();
}

async function readCachedWillysOffers() {
  return readWillysOffers(await getSetting<unknown>(cacheKey).catch(() => undefined));
}

export async function getPlanningOffers(stores: readonly StoreId[], options: { cachedOnly?: boolean } = {}) {
  const [manual, automatic] = await Promise.all([
    getSelectedPromotionWeeks(stores),
    stores.includes(storeId) ? (options.cachedOnly ? readCachedWillysOffers() : loadWillysOffers()) : Promise.resolve([]),
  ]);
  if (!automatic.length) return { ...manual, automaticCount: 0 };
  return { ...manual, automaticCount: automatic.length,
    items: [...automatic, ...manual.items.filter(item => item.storeName && item.storeName !== "Willys Framnäs")] };
}
