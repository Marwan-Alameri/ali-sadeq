import { describe, expect, it } from 'vitest';
import { WA_TEMPLATES, fillTemplate, templatePayload, BOT_NUMBER, MERCHANT_NUMBER } from '@/lib/whatsapp-templates';
describe('WhatsApp templates', () => {
  it('has the three templates', () => expect(WA_TEMPLATES.map(t => t.name)).toEqual(['order_invoice','merchant_order_alert','order_status_update']));
  it('every placeholder has a variable and example', () => WA_TEMPLATES.forEach(t => { const n = new Set(t.body.match(/\{\{\d+\}\}/g)).size; expect(t.variables.length).toBe(n); expect(t.example.length).toBe(n); }));
  it('rejects wrong variable count', () => expect(() => fillTemplate(WA_TEMPLATES[0]!, ['a'])).toThrow());
  it('invoice includes Haseb number when filled', () => expect(fillTemplate(WA_TEMPLATES[0]!, WA_TEMPLATES[0]!.example)).toContain('1744368'));
  it('bot number is the new business number', () => expect(BOT_NUMBER).toBe('967734370578'));
  it('order alerts go to the merchant number', () => expect(MERCHANT_NUMBER).toBe('967770414539'));
  it('payload positional params', () => expect(templatePayload(WA_TEMPLATES[1]!, '967770414539', WA_TEMPLATES[1]!.example).template.components[0]!.parameters).toHaveLength(4));
});
