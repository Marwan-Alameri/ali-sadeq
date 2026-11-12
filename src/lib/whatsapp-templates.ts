// Arabic WhatsApp Business templates, ready to submit to Meta once the business number is connected.
export const BOT_NUMBER = "967734370578";
export const MERCHANT_NUMBER = "967770414539";

export type WaTemplate = { name: string; title: string; category: "UTILITY"; language: "ar"; body: string; variables: string[]; example: string[] };

export const WA_TEMPLATES: WaTemplate[] = [
  {
    name: "order_invoice", title: "الفاتورة للزبون", category: "UTILITY", language: "ar",
    body: `مرحباً {{1}} 👋
شكراً لطلبك من محلات علي صادق للتجارة العامة.

📄 رقم الفاتورة: {{2}}
💰 إجمالي المبلغ: {{3}}
💳 طريقة السداد: {{4}}

يرجى رفع سند التحويل من صفحة طلباتك فور السداد ليتم تأكيد طلبك والبدء بتجهيزه.`,
    variables: ["اسم العميل", "رقم الفاتورة", "المبلغ والعملة", "وسيلة الدفع وبيانات الحساب"],
    example: ["أحمد", "AS-1001", "25,000 ريال يمني", "خدمة حاسب - بنك الكريمي على الرقم 1744368"],
  },
  {
    name: "merchant_order_alert", title: "إشعار التاجر", category: "UTILITY", language: "ar",
    body: `🔔 تنبيه: طلب جديد في المتجر!

📄 رقم الفاتورة: {{1}}
👤 اسم العميل: {{2}}
💰 المبلغ المطلوب: {{3}}
📌 حالة الدفع: {{4}}

يرجى مطابقة التحويل مع حسابك البنكي قبل اعتماد الطلب من لوحة التحكم.`,
    variables: ["رقم الفاتورة", "اسم العميل", "المبلغ والعملة", "حالة الدفع"],
    example: ["AS-1001", "أحمد", "25,000 ريال يمني", "جاري التحقق من الدفع"],
  },
  {
    name: "order_status_update", title: "تحديث الحالة للزبون", category: "UTILITY", language: "ar",
    body: `مرحباً {{1}} 👋

تم تحديث حالة طلبك رقم {{2}} في محلات علي صادق:
📦 الحالة الحالية: {{3}}
🚚 مندوب التوصيل: {{4}}

شكراً لتسوقك معنا، ويسعدنا دائماً خدمتك!`,
    variables: ["اسم العميل", "رقم الفاتورة", "الحالة الجديدة", "اسم المندوب ورقمه"],
    example: ["أحمد", "AS-1001", "مؤكد - قيد التجهيز", "محمد 777000000"],
  },
];

export function fillTemplate(t: WaTemplate, values: string[]) {
  if (values.length !== t.variables.length) throw new Error("عدد المتغيرات لا يطابق القالب");
  return t.body.replace(/\{\{(\d+)\}\}/g, (_, n) => values[Number(n) - 1] ?? "");
}

/** Meta Cloud API payload for sending an approved template. */
export function templatePayload(t: WaTemplate, to: string, values: string[]) {
  fillTemplate(t, values);
  return { messaging_product: "whatsapp", to, type: "template", template: { name: t.name, language: { code: t.language }, components: [{ type: "body", parameters: values.map((text) => ({ type: "text", text })) }] } };
}

/** Meta template-creation payload (submitted after the number is connected). */
export function creationPayload(t: WaTemplate) {
  return { name: t.name, language: t.language, category: t.category, components: [{ type: "BODY", text: t.body, example: { body_text: [t.example] } }] };
}
