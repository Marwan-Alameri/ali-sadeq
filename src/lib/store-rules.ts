export function commissionRate(total: number, currency = 'YER', method = 'haseb') {
  return method === 'credit' || total >= (currency === 'SAR' ? 250 : 100000) ? 0.005 : 0.01;
}
export function pricedTotal(subtotal: number, delivery: number, currency = 'YER', method = 'haseb') {
  const base = subtotal + delivery;
  const commission = Math.round((base * commissionRate(base, currency, method) + Number.EPSILON) * 100) / 100;
  return { total: base + commission, commission, factor: subtotal > 0 ? 1 + commission / subtotal : 1 };
}
export function canUseSAR(role?: string) { return role === 'admin'; }
export function stockNeeded(quantity: number, half: boolean) { return half ? Math.ceil(quantity / 2) : quantity; }
export function receiptDecision(result: { completed: boolean; preview: boolean; reference: string | null }, reference: string) {
  return result.completed && !result.preview && result.reference === reference;
}