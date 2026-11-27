export type StoreProduct = {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  modelUrl: string;
  volumeCm3: number;
  serviceFeeKobo: number;
};

export type ModelMeasurements = {
  widthMm: number;
  heightMm: number;
  depthMm: number;
  volumeCm3: number | null;
};
