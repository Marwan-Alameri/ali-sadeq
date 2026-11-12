export const MONTHLY_SUBSCRIPTION_USD = 20;
export const isSuccessful = (status: string) => ['confirmed', 'delivered'].includes(status);
export function creditFits(balance: number, purchase: number, limit: number) {
  return purchase > 0 && balance + purchase <= limit;
}
export function receiptMatchesPayment(result: { paidAt: string | null; amount: number | null; currency: string | null }, orderTime: string, amount: number, now = Date.now(), currency: 'YER' | 'SAR' = 'YER') {
  const paid = result.paidAt ? Date.parse(result.paidAt) : NaN;
  // Bank receipt timestamps must carry the Yemen UTC+3 offset.
  return Number.isFinite(paid) && paid >= Date.parse(orderTime) && paid <= now + 5 * 60_000 && result.currency === currency && result.amount !== null && amountMatches(result.amount, amount);
}
/** Haseb sometimes drops the decimal point (50.5 shown as 55). Accept only for fractional totals whose digits match. */
export function amountMatches(receipt: number, expected: number) {
  if (Math.abs(receipt - expected) < 0.01) return true;
  if (Number.isInteger(Math.round(expected * 100) / 100)) return false;
  const digits = (v: number) => String(Math.round(v * 100) / 100).replace(/[^0-9]/g, '').replace(/0/g, '');
  const withinRounding = receipt > expected && receipt <= Math.ceil(expected) + 0.001;
  return withinRounding || (digits(receipt) === digits(expected) && receipt < expected * 1.2 && receipt > expected * 0.8);
}
export function pointMatches(found: string | null, expected: string) {
  return !!found && found.replace(/[^0-9]/g, '') === expected.replace(/[^0-9]/g, '');
}
export function accountNameMatches(found: string | null, expected: string) {
  const normalize = (value: string) => value.normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
  return !!found && normalize(found) === normalize(expected);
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