import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { processWhatsApp } from "@/lib/administration.functions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { WA_TEMPLATES, BOT_NUMBER, MERCHANT_NUMBER, fillTemplate } from "@/lib/whatsapp-templates";
import { ChevronDown, ChevronUp } from "lucide-react";

type Job = { id:string; recipient:string; state:string; provider_id:string|null; error:unknown; created_at:string; payload:{template?:string;text?:string;values?:string[]} };
const stateLabels: Record<string,string> = {pending:'بانتظار الإرسال',sending:'جاري الإرسال',accepted:'قبلتها Meta',sent:'أُرسلت',delivered:'وصلت',read:'قُرئت',failed:'فشل',retry:'بانتظار المحاولة',unresolved:'نتيجة غير محسومة — مراجعة مطلوبة',expired:'انتهت مهلة الرد'};
const yemenDay = (value:string) => new Date(value).toLocaleDateString('en-CA',{timeZone:'Asia/Aden'});

export default function WhatsAppTemplatesPanel() {
  const [copied, setCopied] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [notice, setNotice] = useState("");
  const [showTemplates, setShowTemplates] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [selectedDay, setSelectedDay] = useState("");
  const process = useServerFn(processWhatsApp);
  const load = async () => { const result = await supabase.from('whatsapp_jobs').select('id,recipient,state,provider_id,error,created_at,payload').order('created_at',{ascending:false}).limit(2000); if(result.error)setNotice(result.error.message);else setJobs((result.data || []) as Job[]); };
  useEffect(()=>{void load();},[]);
  const days = [...new Set(jobs.map(j=>yemenDay(j.created_at)))];
  const dayJobs = selectedDay ? jobs.filter(j=>yemenDay(j.created_at)===selectedDay) : [];
  return (
    <section className="bg-card p-6 rounded-3xl border border-border shadow-sm space-y-3 text-xs">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-extrabold text-base">قوالب بوت واتساب</h3>
        <span className="text-muted-foreground">رقم البوت: +{BOT_NUMBER} — مرتبط؛ الرسائل الاستباقية تنتظر موافقة Meta</span>
      </div>
      <p className="text-muted-foreground">وجهة إشعارات الطلبات: +{MERCHANT_NUMBER}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={()=>setShowTemplates(v=>!v)}>{showTemplates?<ChevronUp/>:<ChevronDown/>} {showTemplates?'إخفاء محتويات القوالب':'عرض محتويات القوالب'}</Button>
        <Button variant="outline" onClick={()=>setShowLog(v=>!v)}>{showLog?<ChevronUp/>:<ChevronDown/>} {showLog?'إخفاء سجل الإرسال اليومي':'عرض سجل الإرسال اليومي'}</Button>
        <Button variant="outline" onClick={async()=>{try{await process();setNotice('تمت معالجة الرسائل المتاحة.');await load();}catch(e){setNotice(e instanceof Error?e.message:'تعذر الإرسال');}}}>معالجة الرسائل وتحديث الحالة</Button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {showLog && <div className="border border-border rounded-2xl p-3 space-y-3">
        <h4 className="font-bold">سجل الرسائل حسب اليوم — توقيت اليمن</h4>
        {days.length===0?<p className="text-muted-foreground">لا توجد رسائل مسجلة.</p>:<div className="flex flex-wrap gap-2">{days.map(day=><Button key={day} size="sm" variant={selectedDay===day?'default':'outline'} onClick={()=>setSelectedDay(day)}>{day} ({jobs.filter(j=>yemenDay(j.created_at)===day).length})</Button>)}</div>}
        {selectedDay && <div className="overflow-x-auto"><table className="w-full text-right"><thead><tr><th className="p-2">الوقت</th><th className="p-2">المستلم</th><th className="p-2">حالة الإرسال</th><th className="p-2">التفاصيل</th></tr></thead><tbody>{dayJobs.map(j=><tr key={j.id} className="border-b border-border align-top"><td className="p-2 whitespace-nowrap">{new Date(j.created_at).toLocaleTimeString('ar-YE',{timeZone:'Asia/Aden'})}</td><td className="p-2">+{j.recipient}</td><td className="p-2">{stateLabels[j.state] ?? j.state}</td><td className="p-2 min-w-64 break-words"><b>{WA_TEMPLATES.find(t=>t.name===j.payload.template)?.title || (j.payload.text?'رد آلي':'رسالة')}</b><p className="whitespace-pre-wrap mt-1">{j.payload.text || (j.payload.template ? fillTemplate(WA_TEMPLATES.find(t=>t.name===j.payload.template)!,j.payload.values||[]) : '—')}</p>{j.error?<p className="text-destructive mt-1">{JSON.stringify(j.error)}</p>:null}</td></tr>)}</tbody></table></div>}
      </div>}
      {showTemplates && <div className="space-y-3">{WA_TEMPLATES.map((t) => (
        <article key={t.name} className="border border-border rounded-2xl p-3 space-y-2">
          <div className="flex justify-between gap-2"><b>{t.title}</b><code className="text-muted-foreground">{t.name}</code></div>
          <p className="leading-6 whitespace-pre-wrap">{t.body}</p>
          <ul className="flex flex-wrap gap-1">{t.variables.map((v, i) => <li key={v} className="bg-muted rounded-full px-2 py-0.5">{`{{${i + 1}}}`} = {v}</li>)}</ul>
          <p className="text-muted-foreground">مثال: {fillTemplate(t, t.example)}</p>
          <Button size="sm" variant="outline" onClick={() => { navigator.clipboard?.writeText(t.body); setCopied(t.name); }}>{copied === t.name ? "تم النسخ" : "نسخ النص"}</Button>
        </article>
      ))}</div>}
    </section>
  );
}
