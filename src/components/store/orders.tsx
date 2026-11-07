// @ts-nocheck
import React, { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { FileText, MessageSquare, RefreshCw, CreditCard } from "lucide-react";

export const STORE_WHATSAPP = "967736520627";
// بيانات حساب حاسب / الكريمي — تُستبدل بالبيانات الحقيقية من صاحب المتجر
export const HASEB_ACCOUNT = { name: "محلات علي صادق للتجارة العامة", number: "سيُضاف قريباً", bank: "بنك الكريمي - خدمة حاسب" };

export const STATUS_LABELS = {
  awaiting_payment: { t: "بانتظار الدفع", c: "bg-amber-100 text-amber-800" },
  payment_review: { t: "جاري التحقق من الدفع", c: "bg-blue-100 text-blue-800" },
  confirmed: { t: "مؤكد - قيد التجهيز", c: "bg-emerald-100 text-emerald-800" },
  delivered: { t: "تم التسليم", c: "bg-gray-200 text-gray-800" },
  cancelled: { t: "ملغي", c: "bg-red-100 text-red-800" },
};

export const fmt = (n) => Number(n || 0).toLocaleString("en-US");

export async function fetchOrder(id) {
  const { data } = await supabase.from("orders").select("*, order_items(*)").eq("id", id).maybeSingle();
  return data;
}

export function whatsappText(o) {
  const method = o.payment_method === "credit" ? "طلب بالأجل (عميل معتمد) 📝" : "سداد عبر خدمة حاسب / بنك الكريمي 💳";
  let t = `🛒 *طلب ${o.payment_method === "credit" ? "نهائي" : "جديد"} - محلات علي صادق للتجارة العامة*\n`;
  t += `----------------------------------------\n`;
  t += `📑 *رقم الفاتورة:* ${o.order_number}\n`;
  t += `👤 *العميل:* ${o.customer_name}\n📱 *الجوال:* ${o.phone}\n`;
  t += `📍 *التوصيل:* تعز - ${o.neighborhood}\n💳 *الدفع:* ${method}\n`;
  if (o.payment_ref) t += `🔢 *رقم عملية حاسب:* ${o.payment_ref}\n`;
  t += `\n📦 *المنتجات:*\n`;
  (o.order_items || []).forEach((i, idx) => {
    t += `${idx + 1}. ${i.name} (${i.unit_title}) × ${i.quantity} = ${fmt(i.price_yer * i.quantity)} YER\n`;
  });
  t += `\n🚚 *التوصيل:* ${fmt(o.delivery_fee_yer)} YER\n`;
  t += `💰 *الإجمالي:* ${fmt(o.total_yer)} YER  |  ${fmt(o.total_sar)} SAR\n`;
  if (o.notes) t += `📝 *ملاحظات:* ${o.notes}\n`;
  t += `----------------------------------------\n`;
  t += o.payment_method === "credit" ? "طلب آجل معتمد — يرجى التجهيز." : "يرجى التحقق من الدفع وتأكيد الطلب.";
  return t;
}

export function openWhatsApp(o) {
  window.open(`https://api.whatsapp.com/send?phone=${STORE_WHATSAPP}&text=${encodeURIComponent(whatsappText(o))}`, "_blank");
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function printInvoice(o) {
  const w = window.open("", "_blank");
  if (!w) return alert("اسمح بالنوافذ المنبثقة لطباعة الفاتورة");
  const rows = (o.order_items || []).map((i, idx) => `<tr><td>${idx + 1}</td><td>${esc(i.name)}</td><td>${esc(i.unit_title)}</td><td>${i.quantity}</td><td>${fmt(i.price_yer)}</td><td>${fmt(i.price_yer * i.quantity)}</td></tr>`).join("");
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>فاتورة ${esc(o.order_number)}</title>
<style>body{font-family:Tahoma,Arial,sans-serif;padding:24px;color:#111}h1{margin:0;font-size:22px}.muted{color:#555;font-size:12px}
table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}th,td{border:1px solid #ccc;padding:6px;text-align:right}th{background:#f1f5f9}
.head{display:flex;justify-content:space-between;border-bottom:2px solid #0F2137;padding-bottom:12px}.tot{margin-top:12px;font-size:14px}.tot div{display:flex;justify-content:space-between;max-width:320px;margin-right:auto}</style></head><body>
<div class="head"><div><h1>محلات علي صادق للتجارة العامة</h1><div class="muted">تعز — واتساب +${STORE_WHATSAPP}</div></div>
<div><b>فاتورة رقم:</b> ${esc(o.order_number)}<br><span class="muted">${new Date(o.created_at).toLocaleString("ar-YE")}</span><br><b>الحالة:</b> ${STATUS_LABELS[o.status]?.t || o.status}</div></div>
<p><b>العميل:</b> ${esc(o.customer_name)} — ${esc(o.phone)}<br><b>التوصيل:</b> تعز - ${esc(o.neighborhood)}<br><b>الدفع:</b> ${o.payment_method === "credit" ? "آجل" : "حاسب / الكريمي"}${o.payment_ref ? " — رقم العملية: " + esc(o.payment_ref) : ""}</p>
<table><thead><tr><th>#</th><th>الصنف</th><th>الوحدة</th><th>الكمية</th><th>السعر (YER)</th><th>المجموع (YER)</th></tr></thead><tbody>${rows}</tbody></table>
<div class="tot"><div><span>المجموع:</span><b>${fmt(o.subtotal_yer)} YER</b></div><div><span>التوصيل:</span><b>${fmt(o.delivery_fee_yer)} YER</b></div>
<div><span>الإجمالي:</span><b>${fmt(o.total_yer)} YER</b></div><div><span>بالسعودي:</span><b>${fmt(o.total_sar)} SAR</b></div></div>
${o.notes ? `<p><b>ملاحظات:</b> ${esc(o.notes)}</p>` : ""}<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}

export function StatusBadge({ status }) {
  const s = STATUS_LABELS[status] || { t: status, c: "bg-gray-100" };
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${s.c}`}>{s.t}</span>;
}

export function HasebPayBox({ order, onDone }) {
  const [ref, setRef] = useState(order.payment_ref || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async () => {
    setErr(""); setBusy(true);
    const { error } = await supabase.rpc("submit_payment", { p_order_id: order.id, p_ref: ref });
    setBusy(false);
    if (error) return setErr(error.message);
    const fresh = await fetchOrder(order.id);
    openWhatsApp(fresh);
    onDone?.(fresh);
  };
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2 text-xs">
      <h4 className="font-black text-[#0F2137] flex items-center gap-1.5"><CreditCard className="w-4 h-4" /> ادفع عبر خدمة حاسب (بنك الكريمي)</h4>
      <p>حوّل مبلغ <b className="text-emerald-700">{fmt(order.total_yer)} YER</b> (أو {fmt(order.total_sar)} SAR) إلى:</p>
      <div className="bg-white rounded-xl p-2 border">
        <div>الاسم: <b>{HASEB_ACCOUNT.name}</b></div>
        <div>رقم الحساب: <b>{HASEB_ACCOUNT.number}</b></div>
        <div className="text-gray-500">{HASEB_ACCOUNT.bank}</div>
      </div>
      <label className="block font-bold">بعد التحويل اكتب رقم العملية:</label>
      <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="مثال: 123456789" className="w-full p-2 rounded-xl border border-gray-300 bg-white" />
      {err && <p className="text-red-600 font-bold">{err}</p>}
      <button disabled={busy} onClick={submit} className="w-full py-2.5 bg-[#34D399] text-[#0F2137] font-black rounded-xl flex items-center justify-center gap-2 disabled:opacity-60">
        <MessageSquare className="w-4 h-4" /> {busy ? "جاري الإرسال..." : "أكّدت الدفع — أرسل الطلب للمبيعات عبر واتساب"}
      </button>
    </div>
  );
}

function OrderCard({ o, admin, onChanged }) {
  const [open, setOpen] = useState(false);
  const setStatus = async (s) => {
    if (s === "cancelled" && !confirm("إلغاء الطلب وإرجاع الكمية للمخزون؟")) return;
    const { error } = await supabase.rpc("set_order_status", { p_order_id: o.id, p_status: s });
    if (error) return alert(error.message);
    onChanged();
  };
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2 text-xs shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-black text-[#0F2137] text-sm">{o.order_number}</div>
        <StatusBadge status={o.status} />
      </div>
      <div className="text-gray-600">
        {new Date(o.created_at).toLocaleString("ar-YE")} — {o.payment_method === "credit" ? "آجل" : "حاسب"}
        {admin && <> — <b>{o.customer_name}</b> ({o.phone}) — {o.neighborhood}</>}
      </div>
      {o.payment_ref && <div>رقم عملية حاسب: <b>{o.payment_ref}</b></div>}
      <div className="font-black text-emerald-700">{fmt(o.total_yer)} YER <span className="text-blue-700">| {fmt(o.total_sar)} SAR</span></div>
      {open && (
        <ul className="bg-gray-50 rounded-xl p-2 space-y-1">
          {o.order_items.map((i) => <li key={i.id}>{i.name} ({i.unit_title}) × {i.quantity} = {fmt(i.price_yer * i.quantity)} YER</li>)}
          {o.notes && <li className="text-gray-500">ملاحظات: {o.notes}</li>}
        </ul>
      )}
      {!admin && o.status === "awaiting_payment" && <HasebPayBox order={o} onDone={onChanged} />}
      <div className="flex flex-wrap gap-2 pt-1">
        <button onClick={() => setOpen(!open)} className="px-3 py-1.5 rounded-lg bg-gray-100 font-bold">{open ? "إخفاء" : "التفاصيل"}</button>
        <button onClick={() => printInvoice(o)} className="px-3 py-1.5 rounded-lg bg-[#0F2137] text-[#34D399] font-bold flex items-center gap-1"><FileText className="w-3.5 h-3.5" /> الفاتورة</button>
        {!admin && o.status !== "awaiting_payment" && o.status !== "cancelled" && (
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
