export const MONTHLY_SUBSCRIPTION_USD = 20;
export const isSuccessful = (status: string) => ['confirmed', 'delivered'].includes(status);
export function creditFits(balance: number, purchase: number, limit: number) {
  return purchase > 0 && balance + purchase <= limit;
}
export function receiptMatchesPayment(result: { paidAt: string | null; amount: number | null; currency: string | null }, orderTime: string, amount: number, now = Date.now()) {
  const paid = result.paidAt ? Date.parse(result.paidAt) : NaN;
  // Bank receipt timestamps must carry the Yemen UTC+3 offset.
  return Number.isFinite(paid) && paid >= Date.parse(orderTime) && paid <= now + 5 * 60_000 && result.currency === 'YER' && result.amount !== null && Math.abs(result.amount - amount) < 0.01;
}
export function periodBounds(date: string, mode: 'daily' | 'weekly' | 'monthly') {
  const start = new Date(`${date}T00:00:00Z`);
  if (mode === 'weekly') start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
  if (mode === 'monthly') start.setUTCDate(1);
  const end = new Date(start);
  if (mode === 'monthly') end.setUTCMonth(end.getUTCMonth() + 1);
  else end.setUTCDate(end.getUTCDate() + (mode === 'weekly' ? 7 : 1));
  return { from: new Date(start.getTime()-3*3600000).toISOString(), to: new Date(end.getTime()-3*3600000).toISOString() };
}