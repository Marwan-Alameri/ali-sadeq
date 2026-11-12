import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle, ReceiptText, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { acknowledgePurchaseGuide, shouldShowPurchaseGuide } from '@/lib/first-visit-guide';

export default function FirstVisitGuide({ onSignIn }: { onSignIn: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try { setOpen(shouldShowPurchaseGuide(window.localStorage)); }
    catch { setOpen(true); }
  }, []);

  function dismiss() {
    try { acknowledgePurchaseGuide(window.localStorage); } catch { /* Storage may be blocked. */ }
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) dismiss(); }}>
      <DialogContent dir="rtl" className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl flex-col gap-0 overflow-hidden rounded-lg p-0 text-foreground">
        <div className="shrink-0 border-b border-border px-5 pb-4 pt-8">
          <DialogTitle className="text-right text-lg leading-7">أهلاً بك في محلات علي صادق</DialogTitle>
          <DialogDescription className="mt-1 text-right">قبل طلبك الأول، تعرّف على خطوات الشراء وإرفاق سند حاسب.</DialogDescription>
        </div>
        <div className="min-h-0 space-y-5 overflow-y-auto px-5 py-4 text-sm leading-7">
          <section>
            <h2 className="mb-1 flex items-center gap-2 font-bold"><UserPlus className="size-5 shrink-0 text-primary" /> ابدأ بإنشاء حساب</h2>
            <p>أنشئ حساباً وسجّل الدخول لتتمكن من الشراء ومتابعة طلباتك.</p>
          </section>
          <section className="border-r-4 border-destructive bg-muted p-3">
            <h2 className="mb-1 flex items-center gap-2 font-bold"><AlertTriangle className="size-5 shrink-0 text-destructive" /> أكّد الطلب أولاً، ثم ادفع</h2>
            <p>لا تدفع عبر نقطة حاسب قبل تأكيد طلبك في الموقع. بعد تأكيد الطلب، سدّد إلى نقطة حاسب الموضّحة في شاشة الدفع، ثم أرفق السند ورقم العملية مباشرةً دون تأخير.</p>
            <p className="mt-2 text-muted-foreground">يُفحص السند بدقة للتحقق من بيانات نقطة حاسب والمبلغ وتاريخ ووقت الدفع ورقم العملية، ولمنع استخدام سند سابق. فحص الصورة لا يغني عن تأكيد المتجر وصول المبلغ.</p>
          </section>
          <section>
            <h2 className="mb-2 flex items-center gap-2 font-bold"><ReceiptText className="size-5 shrink-0 text-primary" /> كيف تحفظ سند حاسب وترفقه؟</h2>
            <ol className="list-decimal space-y-2 ps-5 marker:font-bold marker:text-primary">
              <li>بعد إتمام الدفع، افتح «مشترياتك عبر حاسب» في تطبيق الكريمي.</li>
              <li>اختر الحساب الذي استخدمته للسداد إلى نقطة حاسب.</li>
              <li>افتح آخر عملية دفع تخص طلبك، وتأكد من اكتمالها، ثم اضغط «حفظ» لحفظ صورة السند.</li>
              <li>عُد إلى شاشة الدفع الخاصة بطلبك في الموقع، وأرفق الصورة المحفوظة وأدخل رقم العملية كما يظهر في السند، ثم أرسل السند للفحص.</li>
            </ol>
            <p className="mt-3 font-semibold">أرفق سند الدفع النهائي فقط؛ شاشة «تأكيد الدفع» قبل إتمام العملية ليست سنداً مقبولاً.</p>
          </section>
          <p className="border-t border-border pt-3 text-muted-foreground">لعملاء الآجل المعتمدين: اختر الشراء بالآجل، ولا يلزم إرفاق سند حاسب لهذا الطلب.</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 border-t border-border bg-background px-5 py-4">
          <Button className="flex-1" onClick={dismiss}><CheckCircle className="size-4" /> فهمت، تصفّح المتجر</Button>
          <Button variant="outline" className="flex-1" onClick={() => { dismiss(); onSignIn(); }}><UserPlus className="size-4" /> إنشاء حساب / دخول</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}