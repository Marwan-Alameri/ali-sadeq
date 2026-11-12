// @ts-nocheck
import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { validateReceipt } from "@/lib/receipts.functions";
import { wakeOrderWhatsApp } from "@/lib/administration.functions";
import { uploadImage } from "@/lib/store-media";
import { supabase } from "@/integrations/supabase/client";
import { isSarAccountPayment, paymentMethodLabel, validPaymentReference } from "@/lib/store-rules";
import { FileText, RefreshCw, CreditCard } from "lucide-react";

export const STORE_WHATSAPP = "967770414539";
// رقم خدمة حاسب الذي قدمه صاحب المشروع؛ ليس رقم حساب بنكي.
export const HASEB_DEFAULT = { name: "محلات علي صادق للتجارة العامة", number: "1744368", bank: "بنك الكريمي - خدمة حاسب" };
const EMPTY_PAYMENT_SETTINGS = { haseb_point_number: HASEB_DEFAULT.number, haseb_point_name: HASEB_DEFAULT.name, kuraimi_yer_account_number: "", kuraimi_yer_account_name: "", kuraimi_sar_account_number: "", kuraimi_sar_account_name: "" };
export function usePaymentSettings() {
  const [settings, setSettings] = useState(EMPTY_PAYMENT_SETTINGS);
  useEffect(() => { supabase.from('store_settings').select('haseb_point_number,haseb_point_name,kuraimi_yer_account_number,kuraimi_yer_account_name,kuraimi_sar_account_number,kuraimi_sar_account_name').maybeSingle().then(({ data }) => { if (data) setSettings(data); }); }, []);
  return settings;
}

export const STATUS_LABELS = {
  awaiting_payment: { t: "بانتظار الدفع", c: "bg-amber-100 text-amber-800" },
  payment_review: { t: "جاري التحقق من الدفع", c: "bg-blue-100 text-blue-800" },
  confirmed: { t: "مؤكد - قيد التجهيز", c: "bg-emerald-100 text-emerald-800" },
  delivered: { t: "تم التسليم", c: "bg-gray-200 text-gray-800" },
  cancelled: { t: "ملغي", c: "bg-red-100 text-red-800" },
};

/** SAR is shown only after an admin explicitly selects SAR in the header, except for SAR-account orders. */
export const sarView = { on: false };
export const fmt = (n) => Number(n || 0).toLocaleString("en-US");
const orderCurrency = (o) => isSarAccountPayment(o.payment_method) ? "SAR" : "YER";
const orderTotal = (o) => orderCurrency(o) === "SAR" ? o.total_sar : o.total_yer;

export async function fetchOrder(id) {
  const { data } = await supabase.from("orders").select("*, order_items(*)").eq("id", id).maybeSingle();
  return data;
}

export function whatsappText(o) {
  const currency = orderCurrency(o);
  let t = `🛒 *طلب ${o.payment_method === "credit" ? "نهائي" : "جديد"} - محلات علي صادق للتجارة العامة*\n`;
  t += `----------------------------------------\n`;
  t += `📑 *رقم الفاتورة:* ${o.order_number}\n`;
  t += `👤 *العميل:* ${o.customer_name}\n📱 *الجوال:* ${o.phone}\n`;
  t += `📍 *التوصيل:* تعز - ${o.neighborhood}\n💳 *الدفع:* ${paymentMethodLabel(o.payment_method)}\n`;
  if (o.payment_ref) t += `🔢 *رقم العملية:* ${o.payment_ref}\n`;
  t += `\n📦 *المنتجات:*\n`;
  (o.order_items || []).forEach((i, idx) => {
    const price = currency === "SAR" ? i.price_sar : i.price_yer;
    t += `${idx + 1}. ${i.name} (${i.unit_title}) × ${i.quantity} = ${fmt(price * i.quantity)} ${currency}\n`;
  });
  if (o.courier_name) t += `🛵 *المندوب:* ${o.courier_name} - ${o.courier_phone}\n`;
  if (currency === "SAR") t += `\n🚚 *التوصيل:* تُحسب أجرة المندوب وتُدفع بالريال اليمني عند الوصول\n`;
  else t += `\n🚚 *التوصيل:* ${fmt(o.delivery_fee_yer)} YER\n`;
  t += `💰 *الإجمالي:* ${fmt(orderTotal(o))} ${currency}\n`;
  if (o.notes) t += `📝 *ملاحظات:* ${o.notes}\n`;
  t += `----------------------------------------\n`;
  t += o.payment_method === "credit" ? "طلب آجل معتمد — يرجى التجهيز." : "يرجى التحقق من الدفع وتأكيد الطلب.";
  return t;
}

export function openWhatsApp(o) {
  if (!o || !["confirmed", "delivered"].includes(o.status)) return;
  window.open(`https://api.whatsapp.com/send?phone=${STORE_WHATSAPP}&text=${encodeURIComponent(whatsappText(o))}`, "_blank");
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function printInvoice(o, admin = false) {
  const w = window.open("", "_blank");
  if (!w) return alert("اسمح بالنوافذ المنبثقة لطباعة الفاتورة");
  const currency = orderCurrency(o);
  const rows = (o.order_items || []).map((i, idx) => { const price = currency === "SAR" ? i.price_sar : i.price_yer; return `<tr><td>${idx + 1}</td><td>${esc(i.name)}</td><td>${esc(i.unit_title)}</td><td>${i.quantity}</td><td>${fmt(price)}</td><td>${fmt(price * i.quantity)}</td></tr>`; }).join("");
  const subtotal = currency === "SAR" ? o.subtotal_sar : o.subtotal_yer;
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>فاتورة ${esc(o.order_number)}</title>
<style>body{font-family:Tahoma,Arial,sans-serif;padding:24px;color:#111}h1{margin:0;font-size:22px}.muted{color:#555;font-size:12px}
table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}th,td{border:1px solid #ccc;padding:6px;text-align:right}th{background:#f1f5f9}
.head{display:flex;justify-content:space-between;border-bottom:2px solid #0F2137;padding-bottom:12px}.tot{margin-top:12px;font-size:14px}.tot div{display:flex;justify-content:space-between;max-width:420px;margin-right:auto}</style></head><body>
<div class="head"><div><h1>محلات علي صادق للتجارة العامة</h1><div class="muted">تعز — واتساب +${STORE_WHATSAPP}</div></div>
<div><b>فاتورة رقم:</b> ${esc(o.order_number)}<br><span class="muted">${new Date(o.created_at).toLocaleString("ar-YE")}</span><br><b>الحالة:</b> ${STATUS_LABELS[o.status]?.t || o.status}</div></div>
<p><b>العميل:</b> ${esc(o.customer_name)} — ${esc(o.phone)}<br><b>التوصيل:</b> تعز - ${esc(o.neighborhood)}<br><b>الدفع:</b> ${esc(paymentMethodLabel(o.payment_method))}${o.payment_ref ? " — رقم العملية: " + esc(o.payment_ref) : ""}</p>
<table><thead><tr><th>#</th><th>الصنف</th><th>الوحدة</th><th>الكمية</th><th>السعر (${currency})</th><th>المجموع (${currency})</th></tr></thead><tbody>${rows}</tbody></table>
<div class="tot"><div><span>المجموع:</span><b>${fmt(subtotal)} ${currency}</b></div><div><span>التوصيل:</span><b>${currency === "SAR" ? "تُدفع أجرة المندوب بالريال اليمني عند الوصول" : `${fmt(o.delivery_fee_yer)} YER`}</b></div>
<div><span>الإجمالي:</span><b>${fmt(orderTotal(o))} ${currency}</b></div>${admin && sarView.on && o.payment_method === "credit" && o.total_sar > 0 ? `<div><span>بالسعودي:</span><b>${fmt(o.total_sar)} SAR</b></div>` : ""}</div>
${o.notes ? `<p><b>ملاحظات:</b> ${esc(o.notes)}</p>` : ""}<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}

export function StatusBadge({ status }) {
  const s = STATUS_LABELS[status] || { t: status, c: "bg-gray-100" };
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${s.c}`}>{s.t}</span>;
}

export function HasebPayBox({ order, onDone, admin = false }) {
  const [ref, setRef] = useState(order.payment_ref || "");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const inspect = useServerFn(validateReceipt);
  const settings = usePaymentSettings();
  const wake = useServerFn(wakeOrderWhatsApp);
  const sar = isSarAccountPayment(order.payment_method);
  const directAccount = order.payment_method !== "haseb";
  const accountNumber = order.payment_method === "kuraimi_yer" ? settings.kuraimi_yer_account_number : sar ? settings.kuraimi_sar_account_number : settings.haseb_point_number;
  const accountName = order.payment_method === "kuraimi_yer" ? settings.kuraimi_yer_account_name : sar ? settings.kuraimi_sar_account_name : settings.haseb_point_name;
  const submit = async () => {
    if (busy) return;
    setErr(""); setBusy(true);
    try {
      if (!file) throw new Error("أرفق سند إتمام التحويل النهائي.");
      const reference = ref.trim().replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\s/g, "").toUpperCase();
      if (!validPaymentReference(order.payment_method, reference)) throw new Error(order.payment_method === "haseb" ? "أدخل رقم العملية الرسمي بالأرقام." : "أدخل رقم العملية أو المرجع كما يظهر في السند.");
      const path = await uploadImage(file, "payment-receipts", `${order.user_id}/${order.id}`);
      const result = await inspect({ data: { orderId:order.id,path,reference } });
      if (result.error) throw new Error(result.error);
      void wake({ data: { id: order.id } }).catch(() => {});
      const fresh = await fetchOrder(order.id);
      if (fresh) onDone?.(fresh);
    } catch (error) { setErr(error.message || "تعذر إرسال السند."); }
    finally { setBusy(false); }
  };
  return (
    <section className="border-t border-border py-4 space-y-3 text-xs text-foreground">
      <h4 className="font-bold flex items-center gap-2"><CreditCard /> السداد عبر {paymentMethodLabel(order.payment_method)}</h4>
      <p>المبلغ: <b>{fmt(orderTotal(order))} {orderCurrency(order)}</b>{admin && sarView.on && order.payment_method === "credit" && order.total_sar > 0 && <> | {fmt(order.total_sar)} SAR</>}</p>
      {sar && <p className="rounded-lg bg-amber-50 p-2 text-amber-900">أجرة مندوب التوصيل غير مشمولة، وتُحسب وتُدفع بالريال اليمني عند الوصول.</p>}
      <div>{directAccount ? "اسم صاحب الحساب" : "اسم نقطة حاسب"}: <b>{accountName || "لم تُضبط بعد"}</b><br />{directAccount ? "رقم الحساب" : "رقم النقطة"}: <b>{accountNumber || "لم يُضبط بعد"}</b></div>
      <label className="block space-y-1"><span>رقم العملية / المرجع</span><input disabled={busy} maxLength={40} value={ref} onChange={e => setRef(e.target.value)} className="w-full rounded-md border border-input bg-background p-2" /></label>
      <label className="block space-y-1"><span>سند إتمام التحويل</span><input disabled={busy} type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] || null)} className="w-full rounded-md border border-input bg-background p-2" /></label>
      <p className="text-muted-foreground">سند النجاح النهائي فقط؛ شاشة «متابعة / إلغاء» لا تثبت الدفع. يُطابق النظام المرجع والمبلغ والعملة والتوقيت والحساب المستلم، ويظل الطلب قيد التحقق حتى يطابق التاجر التحويل بحسابه.</p>
      {err && <p role="alert" className="text-destructive font-bold">{err}</p>}
      <Button className="w-full whitespace-normal h-auto min-h-9" disabled={busy || !file} onClick={submit}>{busy ? "جاري فحص السند..." : "إرسال السند للتحقق من الدفع"}</Button>
    </section>
  );
}

function CourierForm({ o, onChanged }) {
  const wake = useServerFn(wakeOrderWhatsApp);
  const [name, setName] = useState(o.courier_name || "");
  const [phone, setPhone] = useState(o.courier_phone || "");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("set_order_courier", { p_order_id: o.id, p_name: name, p_phone: phone.replace(/\s/g, "") });
    setBusy(false);
    if (error) return alert(error.message);
    void wake({ data: { id: o.id } }).catch(() => {});
    onChanged();
  };
  return (
    <div className="bg-emerald-50 rounded-xl p-2 space-y-1">
      <b>بيانات المندوب والتوصيل</b>
      <div className="flex flex-wrap gap-2">
        <input aria-label="اسم المندوب" placeholder="اسم المندوب" value={name} onChange={(e) => setName(e.target.value)} className="flex-1 min-w-28 rounded-md border border-input bg-background p-1.5" />
        <input aria-label="رقم المندوب" placeholder="رقم المندوب" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="flex-1 min-w-28 rounded-md border border-input bg-background p-1.5" />
        <Button size="sm" disabled={busy} onClick={save}>{busy ? "..." : "حفظ"}</Button>
      </div>
    </div>
  );
}

function OrderCard({ o, admin, onChanged }) {
  const wake = useServerFn(wakeOrderWhatsApp);
  const [open, setOpen] = useState(false);
  const [receiptURL, setReceiptURL] = useState("");
  const [receiptError, setReceiptError] = useState("");
  const currency = orderCurrency(o);
  const showReceipt = async () => {
    const { data: receipt } = await supabase.from("payment_receipts").select("storage_path").eq("order_id",o.id).maybeSingle();
    if (!receipt) { setReceiptError("لا يوجد سند محفوظ لهذا الطلب."); return; }
    const { data, error } = await supabase.storage.from("payment-receipts").createSignedUrl(receipt.storage_path,300);
    if (error || !data) { setReceiptError("تعذر فتح السند."); return; }
    setReceiptURL(data.signedUrl);
  };
  const setStatus = async (s) => {
    if (s === "confirmed" && !confirm("هل طابقت رقم العملية والمبلغ وتأكدت من وصول التحويل فعلياً لحسابك البنكي؟")) return;
    if (s === "cancelled" && !confirm("إلغاء الطلب وإرجاع الكمية للمخزون؟")) return;
    const { error } = await supabase.rpc("set_order_status", { p_order_id: o.id, p_status: s });
    if (error) return alert(error.message);
    void wake({ data: { id: o.id } }).catch(() => {});
    onChanged();
  };
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2 text-xs shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-black text-[#0F2137] text-sm">{o.order_number}</div>
        <StatusBadge status={o.status} />
      </div>
      <div className="text-gray-600">
        {new Date(o.created_at).toLocaleString("ar-YE")} — {paymentMethodLabel(o.payment_method)}
        {admin && <> — <b>{o.customer_name}</b> ({o.phone}) — {o.neighborhood}</>}
      </div>
      {o.payment_ref && <div>رقم العملية: <b>{o.payment_ref}</b></div>}
      <div className="font-black text-emerald-700">{fmt(orderTotal(o))} {currency} {admin && sarView.on && o.payment_method === "credit" && o.total_sar > 0 && <span className="text-blue-700">| {fmt(o.total_sar)} SAR</span>}</div>
      {currency === "SAR" && <div className="text-amber-800">التوصيل: تُدفع أجرة المندوب بالريال اليمني عند الوصول.</div>}
      {open && (
        <ul className="bg-gray-50 rounded-xl p-2 space-y-1">
          {o.order_items.map((i) => { const price = currency === "SAR" ? i.price_sar : i.price_yer; return <li key={i.id}>{i.name} ({i.unit_title}) × {i.quantity} = {fmt(price * i.quantity)} {currency}</li>; })}
          {o.notes && <li className="text-gray-500">ملاحظات: {o.notes}</li>}
        </ul>
      )}
      {admin && ["confirmed","delivered"].includes(o.status) && <CourierForm o={o} onChanged={onChanged} />}
      {!admin && o.courier_name && o.courier_phone && <div className="bg-emerald-50 rounded-xl p-2">المندوب: <b>{o.courier_name}</b> — <a className="font-bold underline" href={`tel:${o.courier_phone}`}>{o.courier_phone}</a></div>}
      {!admin && ["confirmed"].includes(o.status) && !o.courier_name && <div className="text-muted-foreground">سيضيف المتجر اسم المندوب ورقمه قريباً.</div>}
      {!admin && o.status === "awaiting_payment" && <HasebPayBox order={o} onDone={onChanged} />}
      {receiptURL && <img src={receiptURL} alt="سند التحويل" className="w-full max-h-96 object-contain" />}
      {receiptError && <p className="text-destructive">{receiptError}</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        {admin && o.payment_ref && <Button size="sm" variant="outline" onClick={showReceipt}>عرض سند التحويل</Button>}
        <button onClick={() => setOpen(!open)} className="px-3 py-1.5 rounded-lg bg-gray-100 font-bold">{open ? "إخفاء" : "التفاصيل"}</button>
        <button onClick={() => printInvoice(o,admin)} className="px-3 py-1.5 rounded-lg bg-[#0F2137] text-[#34D399] font-bold flex items-center gap-1"><FileText className="w-3.5 h-3.5" /> الفاتورة</button>
        {!admin && ["confirmed","delivered"].includes(o.status) && (
          <button onClick={() => openWhatsApp(o)} className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-900 font-bold">واتساب</button>
        )}
        {admin && o.status !== "cancelled" && (
          <>
            {o.status === "payment_review" && <button onClick={() => setStatus("confirmed")} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">تأكيد استلام الدفع</button>}
            {o.status === "confirmed" && <button onClick={() => setStatus("delivered")} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold">تم التسليم</button>}
            {o.status !== "delivered" && <button onClick={() => setStatus("cancelled")} className="px-3 py-1.5 rounded-lg bg-red-100 text-red-700 font-bold">إلغاء</button>}
            <a href={`https://wa.me/${String(o.phone).replace(/\D/g, "").replace(/^0+/, "").replace(/^(7)/, "9677")}`} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-900 font-bold">مراسلة العميل</a>
          </>
        )}
      </div>
    </div>
  );
}

export function OrdersPanel({ admin = false, userId }) {
  const [orders, setOrders] = useState(null);
  const [filter, setFilter] = useState("all");
  const load = async () => {
    let q = supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(200);
    if (!admin) q = q.eq("user_id", userId);
    const { data } = await q;
    setOrders(data || []);
  };
  useEffect(() => { load(); }, [admin, userId]);
  const list = (orders || []).filter((o) => filter === "all" || o.status === filter);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-black text-lg text-[#0F2137]">{admin ? "طلبات العملاء" : "طلباتي"}</h2>
        <button onClick={load} className="px-3 py-1.5 rounded-lg bg-white border text-xs font-bold flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" /> تحديث</button>
      </div>
      {admin && (
        <div className="flex flex-wrap gap-2 text-xs">
          {["all", ...Object.keys(STATUS_LABELS)].map((s) => (
            <button key={s} onClick={() => setFilter(s)} className={`px-3 py-1.5 rounded-full font-bold border ${filter === s ? "bg-[#0F2137] text-[#34D399]" : "bg-white"}`}>
              {s === "all" ? "الكل" : STATUS_LABELS[s].t} ({s === "all" ? (orders || []).length : (orders || []).filter((o) => o.status === s).length})
            </button>
          ))}
        </div>
      )}
      {orders === null ? <p className="text-sm text-gray-500">جاري التحميل...</p> :
        list.length === 0 ? <p className="text-sm text-gray-500 bg-white p-6 rounded-2xl text-center border">لا توجد طلبات بعد.</p> :
        <div className="grid md:grid-cols-2 gap-3">{list.map((o) => <OrderCard key={o.id} o={o} admin={admin} onChanged={load} />)}</div>}
    </div>
  );
}
