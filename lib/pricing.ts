export const MATERIALS = {
  PLA: { label: "PLA", costPerKg: 40_000, density: 1.24 },
  PETG: { label: "PETG", costPerKg: 43_000, density: 1.27 },
  ABS: { label: "ABS", costPerKg: 43_000, density: 1.04 },
  TPU: { label: "TPU", costPerKg: 44_000, density: 1.21 },
} as const;

export type PrintMaterial = keyof typeof MATERIALS;

export type PrintEstimateInput = {
  volumeCm3: number;
  material: PrintMaterial;
  quantity: number;
  scalePercent: number;
  serviceFeeKobo: number;
};

export type PrintEstimate = {
  estimatedWeightGrams: number;
  unitPriceKobo: number;
  totalKobo: number;
};

const ESTIMATED_INFILL_RATIO = 0.22;
const ESTIMATED_SHELL_ALLOWANCE = 0.18;
const MACHINE_AND_FINISHING_NAIRA_PER_GRAM = 12;
const PROFIT_MULTIPLIER = 1.25;

export function estimatePrintPrice(input: PrintEstimateInput): PrintEstimate {
  const { material, quantity, scalePercent, serviceFeeKobo } = input;
  const materialConfig = MATERIALS[material];

  if (
    !Number.isFinite(input.volumeCm3) ||
    input.volumeCm3 <= 0 ||
    input.volumeCm3 > 1_000_000 ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 50 ||
    !Number.isInteger(scalePercent) ||
    scalePercent < 50 ||
    scalePercent > 150
  ) {
    throw new Error("Invalid print estimate parameters.");
  }

  // The product volume is the calibrated solid model volume stored in the DB.
  // The fill + shell multiplier is a planning estimate, not slicer output.
  const scale = scalePercent / 100;
  const scaledVolumeCm3 = input.volumeCm3 * scale ** 3;
  const estimatedWeightGrams =
    scaledVolumeCm3 *
    materialConfig.density *
    (ESTIMATED_INFILL_RATIO + ESTIMATED_SHELL_ALLOWANCE);

  const materialCostNaira =
    (estimatedWeightGrams * materialConfig.costPerKg) / 1000;
  const machineAndFinishingNaira =
    estimatedWeightGrams * MACHINE_AND_FINISHING_NAIRA_PER_GRAM;
  const serviceFeeNaira = serviceFeeKobo / 100;

  const unroundedUnitNaira =
    (materialCostNaira + machineAndFinishingNaira + serviceFeeNaira) *
    PROFIT_MULTIPLIER;

  // Round upward to the next ₦100 to avoid undercharging due to rounding.
  const unitPriceNaira = Math.ceil(unroundedUnitNaira / 100) * 100;

  return {
    estimatedWeightGrams: Math.round(estimatedWeightGrams * 100) / 100,
    unitPriceKobo: unitPriceNaira * 100,
    totalKobo: unitPriceNaira * 100 * quantity,
  };
}

export function formatNaira(amountKobo: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amountKobo / 100);
}
