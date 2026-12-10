import { it } from "node:test";
import assert from "node:assert/strict";
import { collectOffers, extractOffers } from "./sync-willys.mjs";

const promotion = { code: "123", mainProductCode: "99_ST", campaignType: "LOYALTY",
  startDate: "7/12-2026", endDate: "13/12-2026", price: 39, qualifyingCount: 2,
  conditionLabel: "2 för", rewardLabel: "39,00", redeemLimitLabel: "Max 3 köp" };
const product = (patch = {}) => ({ name: "Kycklinglårfiléer", potentialPromotions: [{ ...promotion, ...patch }] });

it("keeps price, membership and quantity and skips expired, future and targeted offers", () => {
  const items = extractOffers([product(), product(), product({ endDate: "9/12-2026" }),
    product({ startDate: "11/12-2026" }), product({ campaignType: "SEGMENTED" })], "2026-12-10");
  assert.equal(items.length, 1);
  assert.deepEqual(items[0].multibuy, { quantity: 2, totalPrice: 39 });
  assert.equal(items[0].memberOnly, true);
  assert.match(items[0].conditions, /Max 3 köp/);
});

it("reads every page for store 2105, and rejects broken pagination", async () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const seen = [];
  const feed = await collectOffers(async url => {
    assert.equal(url.searchParams.get("q"), "2105");
    const page = Number(url.searchParams.get("page"));
    seen.push(page);
    return Response.json({ results: [product({ code: String(page) })], pagination: { currentPage: page, numberOfPages: 2 } });
  }, now);
  assert.deepEqual(seen, [0, 1]);
  assert.equal(feed.items.length, 2);
  await assert.rejects(collectOffers(async () => Response.json({ results: [], pagination: {} }), now));
});
