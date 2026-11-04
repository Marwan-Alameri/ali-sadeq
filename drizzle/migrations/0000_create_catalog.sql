CREATE TABLE public.categories (
  id text PRIMARY KEY,
  name text NOT NULL,
  icon text,
  description text,
  sort_order int NOT NULL DEFAULT 0
);
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Categories are public" ON public.categories FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.products (
  id bigserial PRIMARY KEY,
  name text NOT NULL,
  category_id text NOT NULL REFERENCES public.categories(id),
  unit_type text NOT NULL DEFAULT 'كرتون',
  price_yer numeric NOT NULL DEFAULT 0,
  price_sar numeric NOT NULL DEFAULT 0,
  stock_cartons int NOT NULL DEFAULT 0,
  expiry_date date,
  image_url text,
  sales_count int NOT NULL DEFAULT 0,
  is_popular boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.products TO anon, authenticated;
GRANT ALL ON public.products TO service_role;
GRANT USAGE ON SEQUENCE public.products_id_seq TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Products are public" ON public.products FOR SELECT TO anon, authenticated USING (true);

INSERT INTO public.categories (id,name,icon,description,sort_order) VALUES
('staples','السلع التموينية الأساسية','🌾','الأرز، السكر، الدقيق، القمح، والزيوت والسمن',1),
('canned','المعلبات والسلع الجاهزة','🥫','التونة، الفاصوليا، الفول، الصلصة، والأجبان',2),
('groceries','المواد الاستهلاكية والمحليات','☕','الشاي، القهوة، العصائر، المعكرونة، والإندومي',3),
('cleaners','المنظفات والمستلزمات المنزلية','🧼','مساحيق الغسيل، الصابون، والكلوركس',4);

INSERT INTO public.products (name,category_id,unit_type,price_yer,price_sar,stock_cartons,expiry_date,sales_count,is_popular) VALUES
('أرز السعيد مزة بسمتي (40 كجم)','staples','كيس 40 كجم',85000,220,45,'2026-12-31',320,true),
('سكر السعيد ناعم (50 كجم)','staples','كيس 50 كجم',62000,160,18,'2027-05-15',410,true),
('دقيق السنابل فاخر (25 كجم)','staples','كيس 25 كجم',28500,75,60,'2026-09-30',290,false),
('زيت عافية للطبخ (كرتون 12 حبة × 1.8 لتر)','staples','كرتون',42000,110,25,'2026-11-20',185,true),
('تونة الغويزي فاخرة (كرتون 48 علبة)','canned','كرتون',54000,140,30,'2027-08-10',520,true),
('فاصوليا رنا حمراء (نصف كرتون - 24 علبة)','canned','نصف كرتون',13500,35,0,'2026-06-01',95,false),
('معجون طماطم مدهش (كرتون 24 باكيت)','canned','كرتون',18000,48,80,'2026-10-15',380,true),
('شاي الكبوس أصلي (كرتون 20 باكيت × 225 جم)','groceries','كرتون',36000,95,12,'2027-01-01',610,true),
('إندومي دجاج بلدي (كرتون 40 حبة)','groceries','كرتون',16500,44,100,'2026-08-30',490,true),
('مسحوق غسيل فوركس (كرتون 4 كيس × 5 كجم)','cleaners','كرتون',24000,62,8,'2028-01-01',12,false),
('صابون معطر لوكس (كرتون 72 حبة)','cleaners','كرتون',31000,82,5,'2027-12-12',8,false);