import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { isBankPayment, paymentCurrency, receiptDecision, validPaymentReference } from './store-rules';
import { accountNameMatches, receiptMatchesPayment, pointMatches } from './finance-rules';

export const validateReceipt = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ orderId: z.string().uuid(), path: z.string().max(250), reference: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,40}$/) }).parse(value))
  .handler(async ({ data, context }) => {
    const { data: order } = await context.supabase.from('orders').select('id,status,user_id,payment_method,created_at,total_yer,total_sar').eq('id', data.orderId).eq('user_id', context.userId).maybeSingle();
    if (!order || order.status !== 'awaiting_payment' || !isBankPayment(order.payment_method)) return { error: 'لا يمكن تحديث هذا الطلب.' };
    if (!validPaymentReference(order.payment_method, data.reference)) return { error: order.payment_method === 'haseb' ? 'رقم عملية حاسب يجب أن يتكون من أرقام فقط.' : 'أدخل رقم العملية أو المرجع كما يظهر في السند.' };
    if (!data.path.startsWith(`${context.userId}/${data.orderId}/`) || data.path.includes('..')) return { error: 'مسار السند غير صالح.' };
    // Privileged writes only after verifying the order belongs to the authenticated caller.
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: denied } = await supabaseAdmin.from('receipt_checks').select('id').eq('blocked', true).limit(1);
    if (denied?.length) return { error: 'فحص السندات متوقف مؤقتاً؛ يرجى التواصل مع إدارة المتجر.' };
    const { count } = await supabaseAdmin.from('receipt_checks').select('id', { count: 'exact', head: true }).eq('user_id', context.userId).gte('created_at', new Date(Date.now() - 3600000).toISOString());
    if ((count || 0) >= 5) return { error: 'وصلت إلى حد محاولات فحص السند. حاول بعد ساعة.' };
    const { data: check } = await supabaseAdmin.from('receipt_checks').insert({ user_id: context.userId, order_id: data.orderId }).select('id').single();
    const { data: blob, error: downloadError } = await context.supabase.storage.from('payment-receipts').download(data.path);
    if (downloadError || !blob || blob.size > 5 * 1024 * 1024) return { error: 'تعذر قراءة السند أو حجمه غير مسموح.' };
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const jpeg = bytes[0] === 255 && bytes[1] === 216;
    const png = bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
    const webp = new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP';
    if (!jpeg && !png && !webp) return { error: 'الملف ليس صورة صالحة.' };
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
    const { data: duplicate } = await supabaseAdmin.from('payment_receipts').select('id').or(`image_hash.eq.${hash},reference.eq.${data.reference}`).limit(1);
    if (duplicate?.length) return { error: 'السند أو رقم العملية مستخدم مسبقاً.' };
    const key = process.env['LOVABLE_API_KEY'];
    if (!key) return { error: 'خدمة فحص السندات غير جاهزة.' };
    try {
      const { inspectReceipt } = await import('./receipt-ai/inspect.server');
      const result = await inspectReceipt(key, bytes, jpeg ? 'image/jpeg' : png ? 'image/png' : 'image/webp');
      if (!receiptDecision(result, data.reference)) return { error: 'السند غير مقبول: يلزم سند نجاح نهائي ورقم عملية مطابق؛ شاشات متابعة/إلغاء لا تثبت الدفع.' };
      const { data: settings } = await supabaseAdmin.from('store_settings').select('haseb_point_number,haseb_point_name,kuraimi_yer_account_number,kuraimi_yer_account_name,kuraimi_sar_account_number,kuraimi_sar_account_name').eq('id', true).maybeSingle();
      if (!settings) return { error: 'بيانات حساب المتجر غير متاحة.' };
      if (order.payment_method === 'haseb') {
        if (!pointMatches(result.pointNumber, settings.haseb_point_number)) return { error: `السند غير مقبول: رقم نقطة حاسب في السند لا يطابق نقطة المتجر المعتمدة (${settings.haseb_point_number}).` };
      } else {
        const yer = order.payment_method === 'kuraimi_yer';
        const expectedNumber = yer ? settings.kuraimi_yer_account_number : settings.kuraimi_sar_account_number;
        const expectedName = yer ? settings.kuraimi_yer_account_name : settings.kuraimi_sar_account_name;
        if (!pointMatches(result.accountNumber, expectedNumber) || !accountNameMatches(result.accountName, expectedName)) return { error: 'السند غير مقبول: رقم الحساب أو اسم صاحب الحساب لا يطابق حساب المتجر المعتمد لهذه العملة.' };
      }
      const currency = paymentCurrency(order.payment_method);
      const expectedAmount = Number(currency === 'SAR' ? order.total_sar : order.total_yer);
      if (!receiptMatchesPayment(result, order.created_at, expectedAmount, Date.now(), currency)) return { error: `السند لا يطابق هذا الطلب: يجب أن يكون التحويل بعد إنشاء الطلب، ومبلغه مطابقاً للإجمالي ${currency === 'SAR' ? 'بالريال السعودي' : 'بالريال اليمني'}، وتاريخه ووقته واضحين.` };
      const { error } = await supabaseAdmin.rpc('finalize_payment_receipt', { p_order: order.id, p_user: context.userId, p_path: data.path, p_hash: hash, p_ref: data.reference });
      if (error) return { error: 'تعذر اعتماد السند؛ ربما استُخدم رقم العملية مسبقاً أو تغيّرت حالة الطلب.' };
      return { error: null };
    } catch (error) {
      const status = typeof error === 'object' && error !== null && 'statusCode' in error ? Number(error.statusCode) : 0;
      if ((status === 402 || status === 403 || status === 401 || status === 404) && check) await supabaseAdmin.from('receipt_checks').update({ blocked: true }).eq('id', check.id);
      return { error: 'تعذر فحص السند الآن. لم يتم تأكيد الدفع أو إرسال الطلب للتجهيز؛ تواصل مع إدارة المتجر.' };
    }
  });
