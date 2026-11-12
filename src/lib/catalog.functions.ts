import { createServerFn } from '@tanstack/react-start';
import type { Tables, Database } from '@/integrations/supabase/types';

const pieceFields = (r: { yer_fixed: boolean; allow_piece: boolean; piece_label: string; pieces_per_carton: number; piece_price_yer: number; piece_price_sar: number }) => ({
  yerFixed: r.yer_fixed, allowPiece: r.allow_piece, pieceLabel: r.piece_label, piecesPerCarton: r.pieces_per_carton,
  piecePriceYER: Number(r.piece_price_yer), piecePriceSAR: Number(r.piece_price_sar),
});

// Public rows always use RLS. Privileged storage signing is limited to those rows.
export const getPublicCatalog = createServerFn({ method: 'GET' }).handler(async () => {
  const { createClient } = await import('@supabase/supabase-js');
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  const url = process.env['SUPABASE_URL'];
  if (!key || !url) throw new Error('تعذر تحميل قائمة المنتجات.');
  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } },
  });
  const rows: Omit<Tables<'products'>, 'created_at'>[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await client.from('products').select('id,name,category_id,unit_type,price_yer,price_sar,stock_cartons,expiry_date,image_url,sales_count,is_popular,allow_half,yer_fixed,allow_piece,piece_label,pieces_per_carton,piece_price_yer,piece_price_sar').order('id').range(offset, offset + 499);
    if (error) throw new Error('تعذر تحميل قائمة المنتجات.');
    rows.push(...data);
    if (data.length < 500) break;
  }
  return Promise.all(rows.map(async r => {
    let imageUrl = typeof r.image_url === 'string' ? r.image_url : '';
    if (imageUrl.startsWith('product-images/')) {
      const path = imageUrl.slice('product-images/'.length);
      if (!path || path.split('/').some(segment => !segment || segment === '.' || segment === '..') || /[%?#\\]/.test(path)) {
        return { id: r.id, name: r.name, category: r.category_id, unitType: r.unit_type,
          priceYER: Number(r.price_yer), priceSAR: Number(r.price_sar), stockCartons: r.stock_cartons,
          expiryDate: r.expiry_date || '', imageSource: r.image_url || '', imageUrl: '',
          salesCount: r.sales_count, isPopular: r.is_popular, allowHalf: r.allow_half !== false, ...pieceFields(r) };
      }
      // No caller-supplied bucket/path: only references from publicly readable products.
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const { data, error } = await supabaseAdmin.storage.from('product-images').createSignedUrl(path, 3600);
      if (error) imageUrl = '';
      else {
        imageUrl = data?.signedUrl || '';
        // The server's internal backend host may not be browser-reachable in drafts.
        const browserUrl = import.meta.env['VITE_SUPABASE_URL'];
        if (imageUrl && browserUrl) {
          const signed = new URL(imageUrl);
          const publicBase = new URL(browserUrl);
          signed.protocol = publicBase.protocol;
          signed.host = publicBase.host;
          imageUrl = signed.toString();
        }
      }
    }
    return { id: r.id, name: r.name, category: r.category_id, unitType: r.unit_type,
      priceYER: Number(r.price_yer), priceSAR: Number(r.price_sar), stockCartons: r.stock_cartons,
      expiryDate: r.expiry_date || '', imageSource: r.image_url || '', imageUrl,
      salesCount: r.sales_count, isPopular: r.is_popular, allowHalf: r.allow_half !== false, ...pieceFields(r) };
  }));
});