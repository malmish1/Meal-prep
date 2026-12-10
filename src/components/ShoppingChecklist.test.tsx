import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import type { ShoppingItem } from "../domain/weeklyPlan";
import { ShoppingChecklist } from "./ShoppingChecklist";

const row = (name: string, required: number, buy: number): ShoppingItem => ({
  displayName: name, normalizedName: name.toLowerCase(), requiredQuantity: required,
  buyQuantity: buy, quantity: buy, unit: "g", homeQuantity: required - buy,
});

it("copies unchecked and short items, skips home items, and remembers checks", async () => {
  const user = userEvent.setup(), onCopy = vi.fn();
  const items = [row("Pasta", 500, 300), row("Ris", 400, 400), row("Gurka", 100, 100), row("Lök", 200, 200)];
  const view = render(<ShoppingChecklist planId="test" items={items} onCopy={onCopy}/>);
  const checkbox = (ingredient: string, name: string) => within(screen.getByRole("group", { name: ingredient })).getByRole("checkbox", { name });
  await user.click(checkbox("Ris", "Behöver mer"));
  await user.click(checkbox("Ris", "Hemma"));
  expect(checkbox("Ris", "Behöver mer")).not.toBeChecked();
  await user.click(checkbox("Pasta", "Behöver mer"));
  await user.click(checkbox("Lök", "Behöver mer"));
  view.unmount();
  render(<ShoppingChecklist planId="test" items={items} onCopy={onCopy}/>);
  expect(checkbox("Ris", "Hemma")).toBeChecked();
  await user.click(screen.getByRole("button", { name: "KOPIERA INKÖPSLISTA" }));
  const copied = onCopy.mock.calls[0][0];
  expect(copied).not.toContain("Ris");
  expect(copied).toContain("Gurka — 100 g");
  expect(copied).toContain("BEHÖVER MER\nPasta — 300 g\nLök — mängd att kontrollera");
});

it("subtracts the entered amount, persists it and never copies a zero or negative remainder", async () => {
  const user = userEvent.setup(), onCopy = vi.fn();
  const items = [row("Pasta", 500, 300), row("Ris", 400, 400), row("Gurka", 100, 100)];
  const view = render(<ShoppingChecklist planId="amount-test" items={items} onCopy={onCopy}/>);
  const choose = (name: string) => within(screen.getByRole("group", { name })).getByRole("checkbox", { name: "Behöver mer" });
  await user.click(choose("Pasta"));
  const pasta = screen.getByRole("textbox", { name: "Mängd hemma för Pasta (g)" });
  await user.clear(pasta);
  await user.type(pasta, "250,5");
  expect(screen.getByText("Saknas: 249,5 g")).toBeInTheDocument();
  await user.click(choose("Ris"));
  await user.type(screen.getByRole("textbox", { name: "Mängd hemma för Ris (g)" }), "450");
  expect(screen.getByText("Inget saknas")).toBeInTheDocument();
  view.unmount();
  render(<ShoppingChecklist planId="amount-test" items={items} onCopy={onCopy}/>);
  expect(screen.getByRole("textbox", { name: "Mängd hemma för Pasta (g)" })).toHaveValue("250,5");
  await user.click(screen.getByRole("button", { name: "KOPIERA INKÖPSLISTA" }));
  expect(onCopy.mock.lastCall?.[0]).toContain("Pasta — 249,5 g");
  expect(onCopy.mock.lastCall?.[0]).not.toContain("Ris");
});
