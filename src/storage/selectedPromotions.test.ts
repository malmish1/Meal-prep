import { beforeEach, expect, it } from "vitest";
import { emptyPromotion, type PromotionFlyer } from "../domain/promotion";
import { resetDBConnectionForTests } from "./db";
import { getSelectedPromotionWeeks, savePromotionWeek } from "./promotions";

beforeEach(async () => {
  await resetDBConnectionForTests();
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("meal-prep");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
});

it("combines only selected stores and excludes future, expired and ignored offers", async () => {
  async function save(id: string, patch: Partial<PromotionFlyer> = {}) {
    await savePromotionWeek({
      flyer: { id, store: "Willys", fileName: id, fingerprint: id, importedAt: "2026-12-10",
        validFrom: "2026-12-07", validTo: "2026-12-13", analysisVersion: "v1", provider: "manual", status: "confirmed", ...patch },
      items: [{ ...emptyPromotion(), displayName: id }, { ...emptyPromotion(), displayName: "Ignorerad", ignored: true }],
    });
  }
  await save("Willys");
  await save("Lidl", { store: "Lidl", storeId: "lidl-rorstrandsgatan" });
  await save("För gammalt", { validFrom: "2026-11-30", validTo: "2026-12-06" });
  await save("Nästa vecka", { validFrom: "2026-12-14", validTo: "2026-12-20" });
  const today = "2026-12-10";
  expect((await getSelectedPromotionWeeks(["willys-framnas"], today)).items.map(item => item.displayName)).toEqual(["Willys"]);
  expect((await getSelectedPromotionWeeks(["willys-framnas", "lidl-rorstrandsgatan"], today)).items.map(item => item.displayName)).toEqual(["Willys", "Lidl"]);
  expect((await getSelectedPromotionWeeks([], today)).items).toEqual([]);
});
