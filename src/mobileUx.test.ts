import { describe, expect, it } from "vitest";
// @ts-expect-error Node typings are intentionally not shipped in the browser tsconfig.
import fs from "node:fs";

describe("mobile planner UX regression", () => {
  it("shows a themed launch screen before JavaScript and keeps web fonts off the critical stylesheet", () => {
    const html = fs.readFileSync("index.html", "utf8");
    const css = fs.readFileSync("src/styles.css", "utf8");
    expect(html).toMatch(/id="root">.*role="status".*Öppnar appen…/);
    expect(html).toContain("background: #102d26");
    expect(css).not.toContain("fonts.googleapis.com");
  });
  it("uses a fixed zoom scale, vertically scrollable dialogs and a bounded tab bar", () => {
    const html = fs.readFileSync("index.html", "utf8");
    const css = fs.readFileSync("src/surfaces.css", "utf8");
    expect(html).toContain("maximum-scale=1,user-scalable=no");
    expect(css).toContain("touch-action: pan-y");
    expect(css).toContain("overflow-x: clip");
    expect(css).toContain("overflow-y: auto");
    expect(css).toContain("grid-template-rows: minmax(0, 1fr)");
    expect(css).toContain(".app-shell nav .add-button { top: auto; }");
  });
  it("keeps safe areas, sticky macros and collision-safe recipe cards", () => {
    const html = fs.readFileSync("index.html", "utf8");
    const globalCss = fs.readFileSync("src/styles.css", "utf8");
    const weeklyCss = fs.readFileSync("src/weekly-extra.css", "utf8");
    const promotionCss = fs.readFileSync("src/promotions.css", "utf8");

    expect(html).toContain("viewport-fit=cover");
    expect(globalCss).toContain("env(safe-area-inset-top)");
    expect(globalCss).toContain("env(safe-area-inset-bottom)");
    expect(weeklyCss).toContain("position:sticky");
    expect(weeklyCss).toContain("top:calc(8px + env(safe-area-inset-top))");
    expect(weeklyCss).toContain("grid-template-columns:minmax(0,1fr) auto");
    expect(weeklyCss).toContain("overflow-wrap:anywhere");
    expect(weeklyCss).not.toContain(".selection-button{position:absolute");
    expect(weeklyCss).toContain(".edit-proposal{display:flex");
    expect(weeklyCss).toContain(".edit-proposal{align-items:stretch;flex-direction:column}");
    expect(weeklyCss).toContain(".campaign-ingredients span{box-sizing:border-box;max-width:100%;overflow-wrap:anywhere");
    expect(weeklyCss).toContain(".scaling-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}");
    expect(weeklyCss).toContain(".plan-category .collapsible-content{padding-inline:.75rem}");
    expect(promotionCss).toContain("env(safe-area-inset-bottom)");
  });

  it("keeps each meal section independently accessible and collapsible", () => {
    const component = fs.readFileSync("src/components/WeeklyGenerator.tsx", "utf8");

    expect(component).toContain("aria-expanded={!collapsed}");
    expect(component).toContain("LiveDailyMacroBar");
    expect(component).toContain("calculateSelectionDailyAverage");
    expect(component).toContain("proposedSelections");
    expect(component).toContain("BEKRÄFTA BYTE");
    expect(component).toContain("CampaignCardStatus");
    expect(component).toContain("Inga kampanjträffar");
    expect(component).toContain("GODKÄNN FÖRSLAG");
    expect(component).toContain("meal-prep-week-sections");
  });
});
