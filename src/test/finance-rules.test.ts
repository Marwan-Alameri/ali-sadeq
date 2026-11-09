import { describe, it, expect } from 'vitest';
import { creditFits, receiptMatchesPayment, periodBounds, MONTHLY_SUBSCRIPTION_USD, isSuccessful } from '@/lib/finance-rules';
describe('Platform finance and credit rules', () => {
  it('monthly subscription is 20 USD', () => expect(MONTHLY_SUBSCRIPTION_USD).toBe(20));
  it('allows reaching the credit ceiling exactly', () => expect(creditFits(90000, 10000, 100000)).toBe(true));
  it('rejects a purchase exceeding the ceiling', () => expect(creditFits(90000, 10001, 100000)).toBe(false));
  it('does not bill cancelled or pending orders', () => { expect(isSuccessful('cancelled')).toBe(false); expect(isSuccessful('payment_review')).toBe(false); expect(isSuccessful('confirmed')).toBe(true); });
  it('rejects the real reference dated Oct 31 for a Nov 9 order', () => expect(receiptMatchesPayment({paidAt:'2026-10-31T02:17:00+03:00',amount:1000,currency:'YER'}, '2026-11-09T00:00:00Z',1000)).toBe(false));
  it('matches a paid receipt after order creation', () => expect(receiptMatchesPayment({paidAt:'2026-11-09T04:17:00+03:00',amount:1000,currency:'YER'}, '2026-11-09T01:10:00Z',1000,Date.parse('2026-11-09T01:20:00Z'))).toBe(true));
  it('rejects an amount mismatch', () => expect(receiptMatchesPayment({paidAt:'2026-11-09T04:17:00+03:00',amount:1000,currency:'YER'}, '2026-11-09T01:10:00Z',1001,Date.parse('2026-11-09T01:20:00Z'))).toBe(false));
  it('uses Yemen local midnight for daily reports', () => expect(periodBounds('2026-11-09','daily')).toEqual({from:'2026-11-08T21:00:00.000Z',to:'2026-11-09T21:00:00.000Z'}));
  it('includes the first day of the monthly period', () => expect(periodBounds('2026-11-09','monthly')).toEqual({from:'2026-10-31T21:00:00.000Z',to:'2026-11-30T21:00:00.000Z'}));
});