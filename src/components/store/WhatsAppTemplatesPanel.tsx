import { useState } from "react";
import { Button } from "@/components/ui/button";
import { WA_TEMPLATES, BOT_NUMBER, MERCHANT_NUMBER, fillTemplate } from "@/lib/whatsapp-templates";

export default function WhatsAppTemplatesPanel() {
  const [copied, setCopied] = useState("");
  return (
    <section className="bg-card p-6 rounded-3xl border border-border shadow-sm space-y-3 text-xs">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-extrabold text-base">قوالب بوت واتساب</h3>
        <span className="text-muted-foreground">رقم البوت: +{BOT_NUMBER} — تم الربط؛ القوالب مقدّمة لمراجعة Meta، والبوت غير مفعّل بعد</span>
      </div>
      <p className="text-muted-foreground">وجهة إشعارات الطلبات: +{MERCHANT_NUMBER}</p>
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
