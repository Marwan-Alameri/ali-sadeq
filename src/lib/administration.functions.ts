import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';

export const listAdministrators = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc('is_platform_admin');
  if (error || !data) throw new Error('غير مصرح');
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const users = await db.auth.admin.listUsers({ perPage: 1000 });
  if (users.error) throw new Error(users.error.message);
  const roles = await db.from('store_administrators').select('user_id');
  const owners = await db.from('platform_admins').select('user_id');
  if (roles.error) throw new Error(roles.error.message);
  if (owners.error) throw new Error(owners.error.message);
  return users.data.users.map(u => ({ id: u.id, email: u.email ?? '', limited: roles.data.some(r => r.user_id === u.id), full: owners.data.some(r => r.user_id === u.id) }));
});

export const inviteAdministrator = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ email: z.email() })).handler(async ({ context, data }) => {
  const role = await context.supabase.rpc('is_platform_admin');
  if (role.error || !role.data) throw new Error('غير مصرح');
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const users = await db.auth.admin.listUsers({ perPage: 1000 });
  if (users.error) throw new Error(users.error.message);
  let user = users.data.users.find(u => u.email?.toLowerCase() === data.email.toLowerCase());
  if (!user) {
    const invited = await db.auth.admin.inviteUserByEmail(data.email, { redirectTo: 'https://ali-sadeq.lovable.app/' });
    if (invited.error) throw new Error(invited.error.message);
    user = invited.data.user;
  }
  if (!user) throw new Error('تعذر إنشاء المستخدم');
  const granted = await context.supabase.rpc('manage_store_administrator', { p_user: user.id, p_enabled: true });
  if (granted.error) throw new Error(granted.error.message);
  return { ok: true };
});

export const processWhatsApp = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const permission = await context.supabase.rpc('can_manage_orders');
  if (permission.error || !permission.data) throw new Error('غير مصرح');
  const { runWhatsAppWork } = await import('./whatsapp-worker.server');
  await runWhatsAppWork();
  return { ok: true };
});

export const wakeOrderWhatsApp = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.uuid() })).handler(async ({ context, data }) => {
  const order = await context.supabase.from('orders').select('id,user_id').eq('id', data.id).maybeSingle();
  if (order.error || !order.data) throw new Error('غير مصرح');
  if (order.data.user_id !== context.userId) {
    const permission = await context.supabase.rpc('can_manage_orders');
    if (permission.error || !permission.data) throw new Error('غير مصرح');
  }
  const { runWhatsAppWork } = await import('./whatsapp-worker.server');
  await runWhatsAppWork();
  return { ok: true };
});