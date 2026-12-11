export const activityLevels = [
  { factor: 1.4, label: "Mest stillasittande" },
  { factor: 1.6, label: "Lätt aktiv – promenader eller lätt träning" },
  { factor: 1.8, label: "Aktiv – mycket rörelse eller regelbunden träning" },
  { factor: 2, label: "Mycket aktiv – fysiskt arbete eller omfattande träning" },
  { factor: 2.3, label: "Exceptionellt aktiv – hög belastning nästan dagligen" },
] as const;

export function estimateTdee(input: { age: number; height: number; weight: number; sex: string; activity: number }) {
  const { age, height, weight, sex, activity } = input;
  // The original equation was developed using adults aged 19–78.
  if (!Number.isInteger(age) || age < 19 || age > 78 ||
      !Number.isFinite(height) || height < 100 || height > 250 ||
      !Number.isFinite(weight) || weight < 30 || weight > 350 ||
      (sex !== "female" && sex !== "male") ||
      !activityLevels.some(level => level.factor === activity)) return null;
  const resting = 10 * weight + 6.25 * height - 5 * age + (sex === "male" ? 5 : -161);
  if (resting <= 0) return null;
  return { resting: Math.round(resting), maintenance: Math.round(resting * activity / 50) * 50 };
}
