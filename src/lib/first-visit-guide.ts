export const FIRST_VISIT_GUIDE_KEY = 'ali-sadiq:purchase-guide-seen:v1';

export function shouldShowPurchaseGuide(storage: Pick<Storage, 'getItem'>): boolean {
  try {
    return storage.getItem(FIRST_VISIT_GUIDE_KEY) !== 'seen';
  } catch {
    return true;
  }
}

export function acknowledgePurchaseGuide(storage: Pick<Storage, 'setItem'>): void {
  try {
    storage.setItem(FIRST_VISIT_GUIDE_KEY, 'seen');
  } catch {
    // The guide can still be dismissed when browser storage is unavailable.
  }
}