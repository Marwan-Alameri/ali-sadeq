import { describe, expect, it } from 'vitest';
import { canUseSAR, cartonsNeeded, commissionRate, pricedTotal, receiptDecision, sarPriceFor, stockNeeded } from '@/lib/store-rules';
describe('Store business rules', () => {
  it('YER below 100000 is 1%', () => expect(commissionRate(99999)).toBe(0.01));
  it('YER at 100000 is 0.5%', () => expect(commissionRate(100000)).toBe(0.005));
  it('SAR below 250 is 1%', () => expect(commissionRate(249.99, 'SAR')).toBe(0.01));
  it('SAR at 250 is 0.5%', () => expect(commissionRate(250, 'SAR')).toBe(0.005));
  it('credit is 0.5% below threshold', () => expect(commissionRate(1000, 'YER', 'credit')).toBe(0.005));
  it('includes delivery in the base and fee in the final total', () => expect(pricedTotal(98500,1500).total).toBe(100500));
  it('SAR is available only to admin', () => { expect(canUseSAR('admin')).toBe(true); expect(canUseSAR('credit')).toBe(false); expect(canUseSAR()).toBe(false); });
  it('rejects confirmation previews even with reference', () => expect(receiptDecision({ completed:true,preview:true,reference:'123456' },'123456')).toBe(false));
  it('rejects unmatched transaction references', () => expect(receiptDecision({ completed:true,preview:false,reference:'123457' },'123456')).toBe(false));
  it('rejects non-successful receipts', () => expect(receiptDecision({ completed:false,preview:false,reference:'123456' },'123456')).toBe(false));
  it('allows only completed matching receipts', () => expect(receiptDecision({ completed:true,preview:false,reference:'123456' },'123456')).toBe(true));
  it('reserves whole stock for odd half carton quantities', () => expect(stockNeeded(3,true)).toBe(2));
  it('4 oil cans per carton: 1 can reserves 1 carton, 5 cans reserve 2', () => { expect(cartonsNeeded(1,'piece',4)).toBe(1); expect(cartonsNeeded(4,'piece',4)).toBe(1); expect(cartonsNeeded(5,'piece',4)).toBe(2); });
  it('fixed-YER products carry no Saudi price even when one is typed', () => { expect(sarPriceFor(true, 120)).toBe(0); expect(sarPriceFor(true, '')).toBe(0); });
  it('YER-priced products keep the typed Saudi price', () => { expect(sarPriceFor(false, 120)).toBe(120); expect(sarPriceFor(false, '12.5')).toBe(12.5); });
});