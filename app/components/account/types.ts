export type AccountUser = { name: string; email: string };

export type AccountOrder = {
  id: string;
  productTitle: string;
  quantity: number;
  material: string;
  color: string;
  scalePercent: number;
  estimatedWeightGrams: string;
  totalKobo: number;
  status: string;
  paystackReference: string | null;
  paymentChannel: string | null;
  paidAt: string | null;
  createdAt: string;
};

export type AccountTab = "overview" | "orders" | "transactions" | "settings";
