export function commissionRate(total: number, currency = 'YER', method = 'haseb') {
  return method === 'credit' || total >= (currency === 'SAR' ? 250 : 100000) ? 0.005 : 0.01;
}
export function pricedTotal(subtotal: number, delivery: number, currency = 'YER', method = 'haseb') {
  const base = subtotal + delivery;
  const commission = Math.round((base * commissionRate(base, currency, method) + Number.EPSILON) * 100) / 100;
  return { total: base + commission, commission, factor: subtotal > 0 ? 1 + commission / subtotal : 1 };
}
export function canUseSAR(role?: string) { return role === 'admin'; }
/** A product priced only in YER carries no Saudi price at all: 0 means "not priced in SAR". */
export function sarPriceFor(yerFixed: boolean, sar: number | string) { return yerFixed ? 0 : Number(sar) || 0; }
export function stockNeeded(quantity: number, half: boolean) { return half ? Math.ceil(quantity / 2) : quantity; }
export function cartonsNeeded(quantity: number, unit: 'carton' | 'half' | 'piece', piecesPerCarton = 1) {
  if (unit === 'piece') return Math.ceil(quantity / Math.max(1, piecesPerCarton));
  return stockNeeded(quantity, unit === 'half');
}
export function receiptDecision(result: { completed: boolean; preview: boolean; reference: string | null }, reference: string) {
  return result.completed && !result.preview && result.reference === reference;
}