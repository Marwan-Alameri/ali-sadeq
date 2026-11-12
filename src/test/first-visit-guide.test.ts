import { describe, expect, it } from 'vitest';
import { acknowledgePurchaseGuide, FIRST_VISIT_GUIDE_KEY, shouldShowPurchaseGuide } from '@/lib/first-visit-guide';

describe('First-visit purchase guide', () => {
  it('appears on the first visit and not on later visits after dismissal', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
    expect(shouldShowPurchaseGuide(storage)).toBe(true);
    acknowledgePurchaseGuide(storage);
    expect(data.get(FIRST_VISIT_GUIDE_KEY)).toBe('seen');
    expect(shouldShowPurchaseGuide(storage)).toBe(false);
  });
  it('does not break browsing when storage is blocked', () => {
    const storage = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(shouldShowPurchaseGuide(storage)).toBe(true);
    expect(() => acknowledgePurchaseGuide(storage)).not.toThrow();
  });
});