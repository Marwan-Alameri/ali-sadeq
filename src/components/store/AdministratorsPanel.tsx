import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { listAdministrators, inviteAdministrator } from '@/lib/administration.functions';
import { supabase } from '@/integrations/supabase/client';

export default function AdministratorsPanel() {
  const list = useServerFn(listAdministrators); const invite = useServerFn(inviteAdministrator);
  const [rows, setRows] = useState<{id:string;email:string;limited:boolean;full:boolean}[]>([]);
  const [email,setEmail] = useState(''); const [busy,setBusy] = useState(false); const [message,setMessage] = useState('');
  const load = async () => { try { setRows(await list()); } catch(e) { setMessage(e instanceof Error ? e.message : 'تعذر تحميل المستخدمين'); } };
  useEffect(() => { void load(); }, []);
  return <section className="space-y-4 text-foreground">
    <h2 className="text-xl font-bold">إدارة المستخدمين والصلاحيات</h2>
    <form className="flex flex-wrap gap-2" onSubmit={async e => {e.preventDefault();setBusy(true);setMessage('');try {await invite({data:{email}});setMessage('تم منح صلاحية المدير المحدود؛ أُرسلت دعوة إذا كان الحساب جديداً.');setEmail('');await load();}catch(e){setMessage(e instanceof Error?e.message:'تعذر إضافة المدير');}finally{setBusy(false);}}}>
      <input aria-label="بريد المدير الجديد" type="email" required value={email} onChange={e=>setEmail(e.target.value)} className="min-w-0 flex-1 border border-input rounded-md bg-background p-2" placeholder="البريد الإلكتروني" />
      <Button disabled={busy} type="submit">إضافة مدير محدود</Button>
    </form>
    {message && <p role="status">{message}</p>}
    <div className="overflow-x-auto"><table className="w-full text-right text-sm"><thead><tr><th className="p-2">البريد</th><th className="p-2">الصلاحية</th><th className="p-2">الإجراء</th></tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-b border-border"><td className="p-2 break-all">{r.email}</td><td className="p-2">{r.full?'مدير كامل':r.limited?'مدير محدود':'حساب مسجل'}</td><td className="p-2">{r.limited && <Button variant="outline" disabled={busy} onClick={async()=>{setBusy(true);const result=await supabase.rpc('manage_store_administrator',{p_user:r.id,p_enabled:false});if(result.error)setMessage(result.error.message);else await load();setBusy(false);}}>إلغاء الصلاحية</Button>}</td></tr>)}</tbody></table></div>
  </section>;
}