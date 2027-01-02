export const TAZAJ_SERVICE_FEE = 3000;

export function getCustomerPrice(merchantPrice: number): number {
  const safePrice = Number.isFinite(merchantPrice) ? Math.max(0, merchantPrice) : 0;
  return safePrice + TAZAJ_SERVICE_FEE;
}

export function formatSDG(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safeAmount.toLocaleString('en-US')} ج.س`;
}
