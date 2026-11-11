import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { processWhatsApp } from "@/lib/administration.functions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { WA_TEMPLATES, BOT_NUMBER, MERCHANT_NUMBER, fillTemplate } from "@/lib/whatsapp-templates";

export default function WhatsAppTemplatesPanel() {
  const [copied, setCopied] = useState("");
  const [jobs, setJobs] = useState<{id:string;recipient:string;state:string;provider_id:string|null;error:unknown}[]>([]);
  const [notice, setNotice] = useState("");
  const process = useServerFn(processWhatsApp);
  const load = async () => { const result = await supabase.from('whatsapp_jobs').select('id,recipient,state,provider_id,error').order('created_at',{ascending:false}).limit(20); if(result.error)setNotice(result.error.message);else setJobs(result.data); };
  useEffect(()=>{void load();},[]);
  return (
    <section className="bg-card p-6 rounded-3xl border border-border shadow-sm space-y-3 text-xs">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-extrabold text-base">قوالب بوت واتساب</h3>
        <span className="text-muted-foreground">رقم البوت: +{BOT_NUMBER} — مرتبط؛ الرسائل الاستباقية تنتظر موافقة Meta</span>
      </div>
      <p className="text-muted-foreground">وجهة إشعارات الطلبات: +{MERCHANT_NUMBER}</p>
      <Button variant="outline" onClick={async()=>{try{await process();setNotice('تمت معالجة الرسائل المتاحة.');await load();}catch(e){setNotice(e instanceof Error?e.message:'تعذر الإرسال');}}}>معالجة الرسائل وتحديث الحالة</Button>
      {notice && <p role="status">{notice}</p>}
      <div className="overflow-x-auto"><table className="w-full text-right"><thead><tr><th>المستلم</th><th>حالة الإرسال</th><th>التفاصيل</th></tr></thead><tbody>{jobs.map(j=><tr key={j.id} className="border-b border-border"><td className="p-2">+{j.recipient}</td><td className="p-2">{({pending:'بانتظار الإرسال',sending:'جاري الإرسال',accepted:'قبلتها Meta',sent:'أُرسلت',delivered:'وصلت',read:'قُرئت',failed:'فشل',retry:'بانتظار المحاولة',unresolved:'نتيجة غير محسومة — مراجعة مطلوبة',expired:'انتهت مهلة الرد'} as Record<string,string>)[j.state] ?? j.state}</td><td className="p-2 max-w-64 break-words">{j.error?JSON.stringify(j.error):'—'}</td></tr>)}</tbody></table></div>
      {WA_TEMPLATES.map((t) => (
        <article key={t.name} className="border border-border rounded-2xl p-3 space-y-2">
          <div className="flex justify-between gap-2"><b>{t.title}</b><code className="text-muted-foreground">{t.name}</code></div>
          <p className="leading-6 whitespace-pre-wrap">{t.body}</p>
          <ul className="flex flex-wrap gap-1">{t.variables.map((v, i) => <li key={v} className="bg-muted rounded-full px-2 py-0.5">{`{{${i + 1}}}`} = {v}</li>)}</ul>
          <p className="text-muted-foreground">مثال: {fillTemplate(t, t.example)}</p>
          <Button size="sm" variant="outline" onClick={() => { navigator.clipboard?.writeText(t.body); setCopied(t.name); }}>{copied === t.name ? "تم النسخ" : "نسخ النص"}</Button>
        </article>
      ))}
    </section>
  );
}
