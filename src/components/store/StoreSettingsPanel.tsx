import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';

export type StoreSettings = {
  haseb_point_number: string; haseb_point_name: string; sar_rate: number; sar_pricing: boolean;
  kuraimi_yer_account_number: string; kuraimi_yer_account_name: string;
  kuraimi_sar_account_number: string; kuraimi_sar_account_name: string;
};

export function useStoreSettings(reload = 0) {
  const [s, setS] = useState<StoreSettings | null>(null);
  useEffect(() => { supabase.from('store_settings').select('haseb_point_number,haseb_point_name,sar_rate,sar_pricing,kuraimi_yer_account_number,kuraimi_yer_account_name,kuraimi_sar_account_number,kuraimi_sar_account_name').maybeSingle().then(({ data }) => { if (data) setS({ ...data, sar_rate: Number(data.sar_rate) }); }); }, [reload]);
  return s;
}

export function StoreSettingsPanel({ owner, limited, onSaved }: { owner: boolean; limited: boolean; onSaved: () => void }) {
  const [tick, setTick] = useState(0);
  const s = useStoreSettings(tick);
  const [num, setNum] = useState(''), [name, setName] = useState(''), [rate, setRate] = useState(''), [sarPricing, setSarPricing] = useState(false);
  const [yerNumber, setYerNumber] = useState(''), [yerName, setYerName] = useState(''), [sarNumber, setSarNumber] = useState(''), [sarName, setSarName] = useState('');
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { if (s) { setNum(s.haseb_point_number); setName(s.haseb_point_name); setRate(s.sar_rate ? String(s.sar_rate) : ''); setSarPricing(s.sar_pricing); setYerNumber(s.kuraimi_yer_account_number); setYerName(s.kuraimi_yer_account_name); setSarNumber(s.kuraimi_sar_account_number); setSarName(s.kuraimi_sar_account_name); } }, [s]);
  const run = async (fn: () => Promise<{ error: { message: string } | null }>, ok: string) => {
    setBusy(true); setMsg('');
    const { error } = await fn();
    setBusy(false); setMsg(error ? error.message : ok);
    if (!error) { setTick(t => t + 1); onSaved(); }
  };
  const save = () => {
    if (!confirm('تأكد أن أرقام نقطة حاسب والحسابات وأسماء أصحابها مطابقة تماماً لبيانات بنك الكريمي. أي خطأ سيؤدي لرفض سندات العملاء الصحيحة. هل تريد الحفظ؟')) return;
    void run(async () => await supabase.rpc('save_payment_settings', { p_number: num.trim(), p_name: name.trim(), p_rate: Number(rate) || 0, p_sar_pricing: sarPricing, p_yer_number: yerNumber.trim(), p_yer_name: yerName.trim(), p_sar_number: sarNumber.trim(), p_sar_name: sarName.trim() }), 'تم حفظ إعدادات الدفع.');
  };
  const apply = () => {
    if (!confirm(`سيتم تحديث سعر المنتجات بالريال اليمني = السعر بالسعودي × ${rate}، عدا المنتجات المحددة بتسعير ثابت بالريال اليمني. متابعة؟`)) return;
    void run(async () => { const r = await supabase.rpc('apply_sar_rate'); return { error: r.error }; }, 'تم تحديث أسعار المنتجات حسب سعر الصرف.');
  };
  const reset = () => {
    if (prompt('سيتم حذف كل الطلبات والفواتير والسندات وحسابات الآجل وكل الحسابات عدا حسابك، وتبدأ الفواتير من AS-1. اكتب: تصفير') !== 'تصفير') return;
    void run(async () => { const r = await supabase.rpc('reset_store_operations'); return { error: r.error }; }, 'تم تصفير بيانات التشغيل. الفاتورة القادمة AS-1.');
  };
  return (
    <section className="bg-card text-card-foreground p-6 rounded-3xl border border-border space-y-4 text-xs">
      <h3 className="font-extrabold text-base">إعدادات الدفع وسعر الصرف</h3>
      {!limited && <>
        <p role="alert" className="bg-amber-50 border border-amber-300 text-amber-900 rounded-xl p-3 font-bold">تنبيه: أدخل بيانات نقطة حاسب والحسابات كما هي بالضبط في بنك الكريمي؛ تظهر للعميل ويُطابق بها السند تلقائياً.</p>
        <div className="grid md:grid-cols-2 gap-3">
          <label className="space-y-1"><span className="block font-bold">رقم نقطة حاسب</span><input inputMode="numeric" value={num} onChange={e => setNum(e.target.value)} className="w-full p-2 rounded-xl border border-input bg-background" /></label>
          <label className="space-y-1"><span className="block font-bold">اسم نقطة حاسب</span><input value={name} onChange={e => setName(e.target.value)} className="w-full p-2 rounded-xl border border-input bg-background" /></label>
        </div>
        <div className="border-t border-border pt-4 space-y-3">
          <h4 className="font-extrabold">حساب الكريمي بالريال اليمني</h4>
          <div className="grid md:grid-cols-2 gap-3">
            <label className="space-y-1"><span className="block font-bold">رقم الحساب بالريال اليمني</span><input inputMode="numeric" value={yerNumber} onChange={e => setYerNumber(e.target.value)} className="w-full p-2 rounded-xl border border-input bg-background" /></label>
            <label className="space-y-1"><span className="block font-bold">اسم صاحب الحساب</span><input value={yerName} onChange={e => setYerName(e.target.value)} className="w-full p-2 rounded-xl border border-input bg-background" /></label>
          </div>
        </div>
        <div className="border-t border-border pt-4 space-y-3">
          <h4 className="font-extrabold">حساب الكريمي بالريال السعودي</h4>
          <div className="grid md:grid-cols-2 gap-3">
            <label className="space-y-1"><span className="block font-bold">رقم الحساب بالريال السعودي</span><input inputMode="numeric" value={sarNumber} onChange={e => setSarNumber(e.target.value)} className="w-full p-2 rounded-xl border border-input bg-background" /></label>
            <label className="space-y-1"><span className="block font-bold">اسم صاحب الحساب</span><input value={sarName} onChange={e => setSarName(e.target.value)} className="w-full p-2 rounded-xl border border-input bg-background" /></label>
          </div>
        </div>
      </>}
      <div className="grid md:grid-cols-2 gap-3 items-end border-t border-border pt-4">
        <label className="space-y-1"><span className="block font-bold">سعر صرف الريال السعودي (بالريال اليمني)</span><input type="number" min="0" step="any" disabled={limited} value={rate} onChange={e => setRate(e.target.value)} placeholder="411" className="w-full p-2 rounded-xl border border-input bg-background" /></label>
        {!limited && <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={sarPricing} onChange={e => setSarPricing(e.target.checked)} /> التسعير بالسعودي: احسب السعر اليمني تلقائياً (السعودي × سعر الصرف) عند إضافة أو تعديل منتج</label>}
      </div>
      <div className="flex flex-wrap gap-2">
        {!limited && <Button disabled={busy} onClick={save}>حفظ الإعدادات</Button>}
        <Button disabled={busy || !s?.sar_rate} variant="secondary" onClick={apply}>تطبيق سعر الصرف على أسعار كل المنتجات</Button>
        {owner && <Button disabled={busy} variant="destructive" onClick={reset}>تصفير بيانات التشغيل (البدء من AS-1)</Button>}
      </div>
      {msg && <p role="status" className="font-bold">{msg}</p>}
    </section>
  );
}
