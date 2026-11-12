import { describe, it, expect } from 'vitest';
import { amountMatches, pointMatches } from '@/lib/finance-rules';
describe('receipt amount tolerance', () => {
  it('exact amount passes', () => expect(amountMatches(5000, 5000)).toBe(true));
  it('Haseb dropped decimal: 55 for 50.5 passes', () => expect(amountMatches(55, 50.5)).toBe(true));
  it('whole-number orders stay strict', () => expect(amountMatches(5500, 5000)).toBe(false));
  it('unrelated amount for fractional order fails', () => expect(amountMatches(80, 50.5)).toBe(false));
  it('point number must match', () => { expect(pointMatches('1744368', '1744368')).toBe(true); expect(pointMatches('999', '1744368')).toBe(false); expect(pointMatches(null, '1744368')).toBe(false); });
});
