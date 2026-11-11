import { createFileRoute } from '@tanstack/react-router';
import { verifyWebhookRequest } from '@lovable.dev/webhooks-js';

export const Route = createFileRoute('/api/public/whatsapp/webhook')({
  staticData: { sitemap: false },
  server: { handlers: { POST: async ({ request }) => {
    const secret = process.env['WHATSAPP_API_KEY'];
    if (!secret) return new Response('Unavailable', { status: 503 });
    const delivery = request.headers.get('X-Lovable-Delivery'); const event = request.headers.get('X-Lovable-Event');
    if (!delivery?.trim() || !event?.trim()) return new Response('Missing delivery headers', { status: 400 });
    let payload: unknown;
    try { ({ payload } = await verifyWebhookRequest({ req: request, secret, maxBodyBytes: 4 * 1024 * 1024 })); }
    catch { return new Response('Unauthorized', { status: 401 }); }
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const stored = await db.from('whatsapp_webhook_events').upsert({ delivery_id: delivery, event, payload: payload as never }, { onConflict: 'delivery_id', ignoreDuplicates: true });
    if (stored.error) return new Response('Persistence failed', { status: 500 });
    const processed = await db.rpc('whatsapp_process_delivery', { p_delivery: delivery });
    if (processed.error) {
      const recorded = await db.from('whatsapp_webhook_events').update({ processing_error: processed.error.message }).eq('delivery_id', delivery);
      return new Response(recorded.error ? 'Persistence failed' : 'Processing pending', { status: 500 });
    }
    // Work is durable before acknowledgement. Bounded recovery runs on each delivery.
    const { runWhatsAppWork } = await import('@/lib/whatsapp-worker.server');
    try { await runWhatsAppWork(); } catch (e) { console.error('WhatsApp work remains pending', e); }
    return Response.json({ ok: true });
  } } },
});