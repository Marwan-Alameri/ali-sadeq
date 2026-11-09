import { supabase } from '@/integrations/supabase/client';

export function validateImage(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('اختر صورة JPG أو PNG أو WebP.');
  if (file.size === 0 || file.size > 5 * 1024 * 1024) throw new Error('الحد الأقصى للصورة 5 ميجابايت.');
}
export async function uploadImage(file: File, bucket: string, prefix: string) {
  validateImage(file);
  const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp';
  const path = `${prefix}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error('تعذر رفع الصورة. حاول مرة أخرى.');
  return path;
}
export async function productImageUrl(value: string | null) {
  if (!value?.startsWith('product-images/')) return value || '';
  const { data } = await supabase.storage.from('product-images').createSignedUrl(value.slice('product-images/'.length), 3600);
  return data?.signedUrl || '';
}