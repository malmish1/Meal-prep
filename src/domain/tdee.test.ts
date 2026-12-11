import { expect, it } from "vitest";
import { estimateTdee } from "./tdee";

const input = { age: 30, height: 180, weight: 80, sex: "male", activity: 1.6 };
it("estimates resting and maintenance energy using each coefficient", () => {
  expect(estimateTdee(input)).toEqual({ resting: 1780, maintenance: 2850 });
  expect(estimateTdee({ ...input, sex: "female" })).toEqual({ resting: 1614, maintenance: 2600 });
});
it("requires a supported adult age, activity choice and finite measurements", () => {
  for (const patch of [{ age: 18 }, { age: 79 }, { weight: NaN }, { activity: 4 }, { sex: "" }])
    expect(estimateTdee({ ...input, ...patch })).toBeNull();
});
