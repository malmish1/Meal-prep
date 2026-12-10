import { afterEach, expect, it, vi } from "vitest";
import { getPlanningOffers, readWillysOffers } from "./automaticOffers";
import { campaignMatches } from "../weekly/campaignMatcher";

const now = new Date("2026-12-10T12:00:00Z");
const row = { id: "willys-framnas-123", displayName: "Kycklinglårfiléer Eldorado 700g",
  price: 99, priceType: "multibuy", multibuy: { quantity: 2 }, memberOnly: true,
  validFrom: "2026-12-07", validTo: "2026-12-13" };
const feed = { version: 1, storeId: "willys-framnas", fetchedAt: now.toISOString(), items: [row] };

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it("filters by store, freshness and the validity of each offer", () => {
  expect(readWillysOffers({ ...feed, storeId: "other" }, now)).toEqual([]);
  expect(readWillysOffers(feed, new Date("2026-12-13T12:00:00Z"))).toEqual([]);
  expect(readWillysOffers({ ...feed, items: [{ ...row, validFrom: "2026-12-11" }] }, now)).toEqual([]);
});

it("loads automatic offers only for selected Willys and matches the actual cut in a recipe", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  const fetchFeed = vi.fn(async () => Response.json(feed));
  vi.stubGlobal("fetch", fetchFeed);
  expect((await getPlanningOffers([])).automaticCount).toBe(0);
  expect(fetchFeed).not.toHaveBeenCalled();
  expect((await getPlanningOffers(["willys-framnas"], { cachedOnly: true })).automaticCount).toBe(0);
  expect(fetchFeed).not.toHaveBeenCalled();
  const result = await getPlanningOffers(["willys-framnas"]);
  expect(result.automaticCount).toBe(1);
  expect((await getPlanningOffers(["willys-framnas"], { cachedOnly: true })).automaticCount).toBe(1);
  expect(fetchFeed).toHaveBeenCalledTimes(1);
  const recipe = { ingredients: [{ id: "a", name: "Kycklinglårfilé", quantity: "700", unit: "g" },
    { id: "b", name: "Kycklingbröstfilé", quantity: "400", unit: "g" }] };
  expect(campaignMatches(recipe, result.items)).toEqual([expect.objectContaining({
    ingredientName: "Kycklinglårfilé", memberOnly: true, promotionPrice: 99, quantityRequirement: 2,
  })]);
  fetchFeed.mockRejectedValueOnce(new Error("offline"));
  expect((await getPlanningOffers(["willys-framnas"])).automaticCount).toBe(1);
});
