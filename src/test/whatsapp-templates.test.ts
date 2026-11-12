import { describe, expect, it } from 'vitest';
import { WA_TEMPLATES, fillTemplate, templatePayload, BOT_NUMBER, MERCHANT_NUMBER } from '@/lib/whatsapp-templates';
describe('WhatsApp templates', () => {
  it('has the three templates', () => expect(WA_TEMPLATES.map(t => t.name)).toEqual(['order_invoice','merchant_order_alert','order_status_update']));
  it('every placeholder has a variable and example', () => WA_TEMPLATES.forEach(t => { const n = new Set(t.body.match(/\{\{\d+\}\}/g)).size; expect(t.variables.length).toBe(n); expect(t.example.length).toBe(n); }));
  it('rejects wrong variable count', () => {
    const invoice = WA_TEMPLATES.find(t => t.name === 'order_invoice');
    if (!invoice) throw new Error('Missing invoice template');
    expect(() => fillTemplate(invoice, ['a'])).toThrow();
  });
  it('invoice includes Haseb number when filled', () => {
    const invoice = WA_TEMPLATES.find(t => t.name === 'order_invoice');
    if (!invoice) throw new Error('Missing invoice template');
    expect(fillTemplate(invoice, invoice.example)).toContain('1744368');
  });
  it('bot number is the new business number', () => expect(BOT_NUMBER).toBe('967734370578'));
  it('order alerts go to the merchant number', () => expect(MERCHANT_NUMBER).toBe('967770414539'));
  it('payload positional params', () => {
    const alert = WA_TEMPLATES.find(t => t.name === 'merchant_order_alert');
    if (!alert) throw new Error('Missing merchant template');
    expect(templatePayload(alert, '967770414539', alert.example).template.components[0]?.parameters).toHaveLength(4);
  });
  it.each([
    ['25,000 ريال يمني', 'خدمة حاسب - بنك الكريمي على الرقم 1744368'],
    ['25,000 ريال يمني', 'حساب الكريمي بالريال اليمني — 123456 — علي صادق'],
    ['250 ريال سعودي', 'حساب الكريمي بالريال السعودي — 654321 — علي صادق'],
  ])('preserves dynamic payment values for %s', (amount, destination) => {
    const invoice = WA_TEMPLATES.find(t => t.name === 'order_invoice');
    if (!invoice) throw new Error('Missing invoice template');
    const values = ['أحمد', 'AS-1001', amount, destination];
    const payload = templatePayload(invoice, '967700000000', values);
    expect(payload.template.components[0]?.parameters).toEqual(values.map(text => ({ type: 'text', text })));
  });
});
