import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ range: vi.fn(), sign: vi.fn(), bucket: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => ({ handler: (fn: () => unknown) => fn }) }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: () => ({ select: () => ({ order: () => ({ range: mocks.range }) }) }) }) }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { storage: { from: mocks.bucket } } }));
import { getPublicCatalog } from '@/lib/catalog.functions';

describe('Storefront image authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('SUPABASE_URL', 'https://internal.example');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
    mocks.bucket.mockReturnValue({ createSignedUrl: mocks.sign });
    mocks.sign.mockResolvedValue({ data: { signedUrl: 'https://internal.example/storage/v1/object/sign/product-images/catalog.jpg?token=test' }, error: null });
  });
  it('signs only the product-image path returned by the public catalog', async () => {
    mocks.range.mockResolvedValue({ data: [{ id: 1, image_url: 'product-images/catalog.jpg' }], error: null });
    const rows = await getPublicCatalog();
    expect(mocks.bucket).toHaveBeenCalledWith('product-images');
    expect(mocks.sign).toHaveBeenCalledWith('catalog.jpg', 3600);
    expect(rows[0]?.imageUrl).toContain('/storage/v1/object/sign/product-images/catalog.jpg');
  });
  it('never signs receipt or other private bucket paths', async () => {
    mocks.range.mockResolvedValue({ data: [{ id: 1, image_url: 'payment-receipts/private.jpg' }], error: null });
    await getPublicCatalog();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it('rejects malformed product paths before privileged signing', async () => {
    mocks.range.mockResolvedValue({ data: [{ id: 1, image_url: 'product-images/../payment-receipts/private.jpg' }], error: null });
    const rows = await getPublicCatalog();
    expect(rows[0]?.imageUrl).toBe('');
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it('does not bypass a failed public catalog read with privileged access', async () => {
    mocks.range.mockResolvedValue({ data: null, error: { message: 'denied' } });
    await expect(getPublicCatalog()).rejects.toThrow('تعذر تحميل قائمة المنتجات.');
    expect(mocks.bucket).not.toHaveBeenCalled();
  });
});