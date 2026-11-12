import { WA_TEMPLATES, templatePayload } from './whatsapp-templates';

export async function runWhatsAppWork(maxJobs = 1) {
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const checked = <T>(result: { data: T; error: { message: string } | null }) => { if (result.error) throw new Error(result.error.message); return result.data; };
  const events = checked(await db.from('whatsapp_webhook_events').select('delivery_id').is('processed_at', null).lte('next_attempt_at', new Date().toISOString()).order('next_attempt_at').limit(3));
  for (const event of events ?? []) {
    const { error } = await db.rpc('whatsapp_process_delivery', { p_delivery: event.delivery_id });
    if (error) checked(await db.from('whatsapp_webhook_events').update({ processing_error: error.message, next_attempt_at: new Date(Date.now() + 60_000).toISOString() }).eq('delivery_id', event.delivery_id));
  }
  const key = process.env['WHATSAPP_API_KEY']; const appKey = process.env['LOVABLE_API_KEY'];
  if (!key || !appKey) throw new Error('WhatsApp credentials are not configured');
  const account = checked(await db.from('whatsapp_account_state').select('can_send').eq('id', true).maybeSingle());
  if (account?.can_send === false) return;
  const headers = { Authorization: `Bearer ${appKey}`, 'X-Connection-Api-Key': key, 'Content-Type': 'application/json' };
  const pending = checked(await db.from('whatsapp_jobs').select('*').in('state', ['pending','retry']).lte('next_attempt_at', new Date().toISOString()).order('next_attempt_at').limit(maxJobs));
  if (!pending?.length) return;
  let approved: string[] = [];
  if (pending.some(j => !('text' in (j.payload as object)))) {
    const res = await fetch('https://connector-gateway.lovable.dev/whatsapp/message_templates?limit=100', { headers, signal: AbortSignal.timeout(2000) });
    if (!res.ok) throw new Error(`WhatsApp [${res.status}]: ${await res.text()}`);
    const list = await res.json() as { data: { name: string; language: string; status: string }[] };
    approved = list.data.filter(t => t.status === 'APPROVED' && t.language === 'ar').map(t => t.name);
  }
  for (const job of pending) {
    const payload = job.payload as { text?: string; template?: string; values?: string[]; window_until?: string };
    let body: object;
    if (payload.text) {
      if (!payload.window_until || Date.parse(payload.window_until) <= Date.now()) {
        checked(await db.from('whatsapp_jobs').update({ state: 'expired', error: { message: 'Customer service window expired' } }).eq('id', job.id)); continue;
      }
      body = { messaging_product: 'whatsapp', to: job.recipient, type: 'text', text: { body: payload.text } };
    } else {
      const template = WA_TEMPLATES.find(t => t.name === payload.template);
      if (!template || !approved.includes(template.name)) {
        checked(await db.from('whatsapp_jobs').update({ next_attempt_at: new Date(Date.now()+300_000).toISOString(), error: { message: 'Waiting for Meta template approval' } }).eq('id', job.id)); continue;
      }
      const values = [...(payload.values ?? [])];
      // Jobs queued before multi-currency templates keep their original amount/destination meaning.
      if ((template.name === 'order_invoice' || template.name === 'merchant_order_alert') && values[2] && !values[2].includes('ريال')) values[2] = `${values[2]} ريال يمني`;
      if (template.name === 'order_invoice' && values[3] && /^[0-9]+$/.test(values[3])) values[3] = `خدمة حاسب - بنك الكريمي على الرقم ${values[3]}`;
      body = templatePayload(template, job.recipient, values);
    }
    const claimed = checked(await db.rpc('whatsapp_claim_job', { p_id: job.id }));
    if (!claimed?.length) continue;
    try {
      const res = await fetch('https://connector-gateway.lovable.dev/whatsapp/messages', { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(1800) });
      if (!res.ok) {
        const errorBody = await res.text(); console.error(`WhatsApp [${res.status}]: ${errorBody}`);
        checked(await db.from('whatsapp_jobs').update({ state: res.status === 429 ? 'retry' : 'failed', error: { status: res.status, body: errorBody }, next_attempt_at: new Date(Date.now()+300_000).toISOString() }).eq('id', job.id)); continue;
      }
      const result = await res.json() as { messages?: { id: string }[] };
      const id = result.messages?.[0]?.id;
      if (!id) throw new Error('WhatsApp acceptance returned no message id');
      checked(await db.rpc('whatsapp_finish_job', { p_id: job.id, p_provider: id }));
    } catch (error) {
      // An ambiguous network outcome must never be automatically resent.
      checked(await db.from('whatsapp_jobs').update({ state: 'unresolved', error: { message: error instanceof Error ? error.message : 'Unknown send outcome' } }).eq('id', job.id).eq('state', 'sending'));
    }
  }
}