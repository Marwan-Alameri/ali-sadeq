// @ts-nocheck
import React, { useState, useMemo, useEffect } from "react";
import {
  ShoppingBag,
  ShoppingCart,
  ShieldCheck,
  UserCheck,
  PackageCheck,
  Search,
  Plus,
  Trash2,
  Edit,
  TrendingUp,
  AlertTriangle,
  PhoneCall,
  MapPin,
  Clock,
  Truck,
  DollarSign,
  CheckCircle,
  LogIn,
  LogOut,
  BarChart3,
  Users,
  Box,
  Calendar,
  X,
  FileText,
  MessageSquare,
  Sparkles,
  ArrowRight,
  ChevronRight,
  Filter,
  RefreshCw,
  Eye,
  Camera,
  Layers,
  Award,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import WhatsAppTemplatesPanel from "@/components/store/WhatsAppTemplatesPanel";
import AdministratorsPanel from "@/components/store/AdministratorsPanel";
import { useServerFn } from "@tanstack/react-start";
import { wakeOrderWhatsApp } from "@/lib/administration.functions";
import { pricedTotal, canUseSAR, cartonsNeeded, isSarAccountPayment, sarPriceFor } from "@/lib/store-rules";
import { uploadImage } from "@/lib/store-media";
import { getPublicCatalog } from "@/lib/catalog.functions";
import { lovable } from "@/integrations/lovable/index";
import { FinancePanel } from "./FinancePanel";
import { CreditPanel } from "./CreditPanel";
import { OrdersPanel, HasebPayBox, fetchOrder, openWhatsApp, printInvoice, fmt, sarView } from "./orders";
import { StoreSettingsPanel, useStoreSettings } from "./StoreSettingsPanel";
import FirstVisitGuide from "./FirstVisitGuide";
import storeLogo from "@/assets/store-logo.jpg.asset.json";
import taksibLogo from "@/assets/taksib-logo.png.asset.json";
const TAKSIB_WA = "967734370578";

// --- البيانات الأولية الافتراضية للعلامة التجارية والمخزون ---

const INITIAL_CATEGORIES = [
  { id: "staples", name: "السلع التموينية الأساسية", icon: "🌾", desc: "الأرز، السكر، الدقيق، القمح، والزيوت والسمن" },
  { id: "canned", name: "المعلبات والسلع الجاهزة", icon: "🥫", desc: "التونة، الفاصوليا، الفول، الصلصة، والأجبان" },
  { id: "groceries", name: "المواد الاستهلاكية والمحليات", icon: "☕", desc: "الشاي، القهوة، العصائر، المعكرونة، والإندومي" },
  { id: "cleaners", name: "المنظفات والمستلزمات المنزلية", icon: "🧼", desc: "مساحيق الغسيل، الصابون، والكلوركس" },
];

const INITIAL_PRODUCTS = [
  {
    id: 1,
    name: "أرز السعيد مزة بسمتي (40 كجم)",
    category: "staples",
    unitType: "كيس 40 كجم",
    priceYER: 85000,
    priceSAR: 220,
    stockCartons: 45,
    expiryDate: "2026-12-31",
    imageUrl: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&q=80&w=400",
    salesCount: 320,
    isPopular: true
  },
  {
    id: 2,
    name: "سكر السعيد ناعم (50 كجم)",
    category: "staples",
    unitType: "كيس 50 كجم",
    priceYER: 62000,
    priceSAR: 160,
    stockCartons: 18,
    expiryDate: "2027-05-15",
    imageUrl: "https://images.unsplash.com/photo-1622484210800-4b21448b11b7?auto=format&fit=crop&q=80&w=400",
    salesCount: 410,
    isPopular: true
  },
  {
    id: 3,
    name: "دقيق السنابل فاخر (25 كجم)",
    category: "staples",
    unitType: "كيس 25 كجم",
    priceYER: 28500,
    priceSAR: 75,
    stockCartons: 60,
    expiryDate: "2026-09-30",
    imageUrl: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&q=80&w=400",
    salesCount: 290,
    isPopular: false
  },
  {
    id: 4,
    name: "زيت عافية للطبخ (كرتون 12 حبة × 1.8 لتر)",
    category: "staples",
    unitType: "كرتون",
    priceYER: 42000,
    priceSAR: 110,
    stockCartons: 25,
    expiryDate: "2026-11-20",
    imageUrl: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&q=80&w=400",
    salesCount: 185,
    isPopular: true
  },
  {
    id: 5,
    name: "تونة الغويزي فاخرة (كرتون 48 علبة)",
    category: "canned",
    unitType: "كرتون",
    priceYER: 54000,
    priceSAR: 140,
    stockCartons: 30,
    expiryDate: "2027-08-10",
    imageUrl: "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&q=80&w=400",
    salesCount: 520,
    isPopular: true
  },
  {
    id: 6,
    name: "فاصوليا رنا حمراء (نصف كرتون - 24 علبة)",
    category: "canned",
    unitType: "نصف كرتون",
    priceYER: 13500,
    priceSAR: 35,
    stockCartons: 0, // منتهي المخزون للتجربة
    expiryDate: "2026-06-01",
    imageUrl: "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&q=80&w=400",
    salesCount: 95,
    isPopular: false
  },
  {
    id: 7,
    name: "معجون طماطم مدهش (كرتون 24 باكيت)",
    category: "canned",
    unitType: "كرتون",
    priceYER: 18000,
    priceSAR: 48,
    stockCartons: 80,
    expiryDate: "2026-10-15",
    imageUrl: "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&q=80&w=400",
    salesCount: 380,
    isPopular: true
  },
  {
    id: 8,
    name: "شاي الكبوس أصلي (كرتون 20 باكيت × 225 جم)",
    category: "groceries",
    unitType: "كرتون",
    priceYER: 36000,
    priceSAR: 95,
    stockCartons: 12,
    expiryDate: "2027-01-01",
    imageUrl: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&q=80&w=400",
    salesCount: 610,
    isPopular: true
  },
  {
    id: 9,
    name: "إندومي دجاج بلدي (كرتون 40 حبة)",
    category: "groceries",
    unitType: "كرتون",
    priceYER: 16500,
    priceSAR: 44,
    stockCartons: 100,
    expiryDate: "2026-08-30",
    imageUrl: "https://images.unsplash.com/photo-1612927601601-6638404737ce?auto=format&fit=crop&q=80&w=400",
    salesCount: 490,
    isPopular: true
  },
  {
    id: 10,
    name: "مسحوق غسيل فوركس (كرتون 4 كيس × 5 كجم)",
    category: "cleaners",
    unitType: "كرتون",
    priceYER: 24000,
    priceSAR: 62,
    stockCartons: 8, // منتج راكد / مخزون منخفض
    expiryDate: "2028-01-01",
    imageUrl: "https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&q=80&w=400",
    salesCount: 12, // راكد
    isPopular: false
  },
  {
    id: 11,
    name: "صابون معطر لوكس (كرتون 72 حبة)",
    category: "cleaners",
    unitType: "كرتون",
    priceYER: 31000,
    priceSAR: 82,
    stockCartons: 5,
    expiryDate: "2027-12-12",
    imageUrl: "https://images.unsplash.com/photo-1607006344380-b6775a0824a7?auto=format&fit=crop&q=80&w=400",
    salesCount: 8, // راكد
    isPopular: false
  }
];

const COURIERS = [
  { id: 1, name: "صلاح الزريقي", phone: "+967771234567", zone: "وسط المدينة وشارع جمال" },
  { id: 2, name: "محمد المقرمي", phone: "+967777890123", zone: "بير باشا والحصب والمظفر" },
  { id: 3, name: "عبدالله الشميري", phone: "+967733456789", zone: "حوض الأشراف والمسبح والمغتربين" }
];

const APPROVED_CREDIT_USERS = [
  { email: "wholesale@taiz.com", name: "بقالة الخير - شارع جمال", limitYER: 2000000, approved: true },
  { email: "alnoor@taiz.com", name: "تموينات النور - الحصب", limitYER: 1500000, approved: true },
  { email: "newclient@taiz.com", name: "سوبرماركت البركة - المسبح", limitYER: 1000000, approved: false }
];

export default function App({ initialProducts = [] }: { initialProducts?: Array<{ id: number; name: string; category: string; unitType: string; priceYER: number; priceSAR: number; stockCartons: number; expiryDate: string; imageSource: string; imageUrl: string; salesCount: number; isPopular: boolean }> }) {
  // --- حالات التطبيق الأساسية ---
  const [products, setProducts] = useState(initialProducts);
  const [reloadKey, setReloadKey] = useState(0);
  const [customerPhone, setCustomerPhone] = useState("");
  const [placing, setPlacing] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const wakeWhatsApp = useServerFn(wakeOrderWhatsApp);
  // تحميل المنتجات من قاعدة البيانات
  useEffect(() => {
    let active = true;
    getPublicCatalog().then(data => { if (active) setProducts(data); }).catch(() => {});
    return () => { active = false; };
  }, [reloadKey]);
  useEffect(() => { const timer = setInterval(() => setReloadKey(k => k + 1), 3000000); return () => clearInterval(timer); }, []);
  const [cart, setCart] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currency, setCurrency] = useState("YER"); // YER or SAR
  
  // حالات المستخدم وتسجيل الدخول
  const [user, setUser] = useState(null); // { email, role: 'admin' | 'credit' | 'guest', name }
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  // حالات السلة والدفع والطلب
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartNotice, setCartNotice] = useState("");
  useEffect(() => { if (!cartNotice) return; const t = setTimeout(() => setCartNotice(""), 1800); return () => clearTimeout(t); }, [cartNotice]);
  const [lowStockLimit, setLowStockLimit] = useState(10);
  useEffect(() => { const v = Number(localStorage.getItem("lowStockLimit")); if (v > 0) setLowStockLimit(v); }, []);
  const [paymentMethod, setPaymentMethod] = useState("haseb"); // haseb | kuraimi_yer | kuraimi_sar | credit
  const [deliveryZone, setDeliveryZone] = useState("free"); // 'free' (قريب من سوق ديلوكس) or 'half' (بقية أحياء تعز)
  const [selectedNeighborhood, setSelectedNeighborhood] = useState("شارع جمال");
  const [clientNotes, setClientNotes] = useState("");
  
  // شاشة بطاقة التوصيل والنجاح
  const [completedOrder, setCompletedOrder] = useState(null);
  const [activeTab, setActiveTab] = useState("store"); // 'store' | 'admin'

  // حالات لوحة تحكم الأدمن
  const [approvedUsers, setApprovedUsers] = useState(APPROVED_CREDIT_USERS);
  const [newProd, setNewProd] = useState({
    name: "",
    category: "staples",
    unitType: "كرتون",
    priceYER: "",
    priceSAR: "",
    stockCartons: "",
    expiryDate: "",
    imageUrl: "",
    allowHalf: true, yerFixed:false,allowPiece:false,pieceLabel:"",piecesPerCarton:"",piecePriceYER:"",piecePriceSAR:""
  });
  const [editingProductId, setEditingProductId] = useState(null);
  const [productFile, setProductFile] = useState(null);
  const [productBusy, setProductBusy] = useState(false);
  const [productMessage, setProductMessage] = useState("");
  const [showBestSellers, setShowBestSellers] = useState(false);
  const [showStaleProducts, setShowStaleProducts] = useState(false);
  useEffect(() => { if (!canUseSAR(user?.role)) setCurrency("YER"); }, [user?.role]);
  const showSAR = currency === "SAR" && canUseSAR(user?.role);
  sarView.on = showSAR;
  const settings = useStoreSettings(reloadKey);
  const formRef = React.useRef(null);
  const [deliveryFee, setDeliveryFee] = useState(1500);

  // --- حسابات السلة والمبالغ ---
  const cartSubtotalYER = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.priceYER * item.quantity, 0);
  }, [cart]);

  const cartSubtotalSAR = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.priceSAR * item.quantity, 0);
  }, [cart]);

  const effectiveMethod = user?.isApprovedCredit && paymentMethod === "credit" ? "credit" : paymentMethod;
  const sarCheckout = isSarAccountPayment(effectiveMethod);
  // رسوم التوصيل بحسب المنطقة؛ طلبات حساب SAR تدفع أجرة المندوب نقداً باليمني عند الوصول.
  const safeFee = Math.max(500, Math.round(Number(deliveryFee) || 500));
  const deliveryFeeYER = sarCheckout || deliveryZone === "free" ? 0 : safeFee;
  const deliveryFeeSAR = sarCheckout || deliveryZone === "free" || cartSubtotalSAR <= 0 ? 0 : Math.round(safeFee / (settings?.sar_rate || 375) * 100) / 100;
  const cartHasMissingSAR = cart.some(item => Number(item.priceSAR) <= 0);

  const pricingYER = pricedTotal(cartSubtotalYER, cart.length ? deliveryFeeYER : 0, "YER", effectiveMethod);
  const pricingSAR = pricedTotal(cartSubtotalSAR, cart.length ? deliveryFeeSAR : 0, "SAR", effectiveMethod);
  const totalYER = pricingYER.total;
  const totalSAR = pricingSAR.total;

  // --- تسجيل الدخول الحقيقي (Lovable Cloud) ---
  const [authMode, setAuthMode] = useState("signin"); // signin | signup
  const [signupName, setSignupName] = useState("");
  const [authInfo, setAuthInfo] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const loadUser = async (authUser) => {
    if (!authUser) { setUser(null); return; }
    const [{ data: roles }, { data: profile }, { data: platformRole }, { data: limitedRole }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", authUser.id),
      supabase.from("profiles").select("full_name, shop_name").eq("id", authUser.id).maybeSingle(),
      supabase.rpc("is_platform_admin"),
      supabase.from("store_administrators").select("user_id").eq("user_id", authUser.id).maybeSingle(),
    ]);
    const list = (roles || []).map((r) => r.role);
    const role = list.includes("admin") || platformRole === true || limitedRole ? "admin" : list.includes("credit") ? "credit" : "guest";
    setUser({
      id: authUser.id,
      email: authUser.email,
      role,
      name: profile?.shop_name || profile?.full_name || authUser.email?.split("@")[0] || "عميل المتجر",
      isApprovedCredit: list.includes("credit"),
      isPlatformAdmin: platformRole === true,
      isLimitedAdmin: !!limitedRole && platformRole !== true && !list.includes("admin"),
    });
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => loadUser(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        loadUser(session?.user ?? null);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setAuthInfo("");
    setAuthBusy(true);
    try {
      if (authMode === "signup") {
        if (loginPassword.length < 8) { setLoginError("كلمة المرور يجب أن تكون 8 أحرف على الأقل."); return; }
        const { data, error } = await supabase.auth.signUp({
          email: loginEmail.trim(),
          password: loginPassword,
          options: { emailRedirectTo: window.location.origin, data: { full_name: signupName.trim() } },
        });
        if (error) { setLoginError(error.message.includes("registered") ? "هذا البريد مسجل مسبقاً، سجّل الدخول." : (error.message.includes("not allowed") ? "هذا البريد غير صالح، استخدم بريداً حقيقياً." : "تعذر إنشاء الحساب، حاول مرة أخرى.")); return; }
        if (!data.session) { setAuthInfo("تم إنشاء الحساب ✅ افتح بريدك واضغط رابط التأكيد ثم سجّل الدخول."); return; }
        setLoginModalOpen(false);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: loginEmail.trim(), password: loginPassword });
        if (error) { setLoginError(error.message.includes("confirm") ? "يرجى تأكيد بريدك أولاً من الرابط المرسل إليك." : "البريد أو كلمة المرور غير صحيحة."); return; }
        setLoginModalOpen(false);
        setLoginPassword("");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogle = async () => {
    setLoginError("");
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) { setLoginError("تعذر الدخول بحساب Google، حاول مرة أخرى."); return; }
    if (result.redirected) return;
    setLoginModalOpen(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setActiveTab("store");
  };

  // --- عمليات السلة ---
  const unitOf = (item) => item.isPiece ? "piece" : item.isHalf ? "half" : "carton";
  const cartonsOf = (item, qty = item.quantity) => cartonsNeeded(qty, unitOf(item), item.piecesPerCarton);
  const addToCart = (product, unit = "carton") => {
    if (product.stockCartons <= 0) return;
    const isHalf = unit === "half", isPiece = unit === "piece";
    setCart((prev) => {
      const same = (i) => i.id === product.id && unitOf(i) === unit;
      const existing = prev.find(same);
      const used = prev.filter(i => i.id === product.id).reduce((n,i) => n + cartonsOf(i, i.quantity + (same(i) ? 1 : 0)), 0)
        + (existing ? 0 : cartonsNeeded(1, unit, product.piecesPerCarton));
      if (used > product.stockCartons) { alert(`عذراً، الكمية المطلوبة تتجاوز المخزون المتاح (${product.stockCartons})`); return prev; }
      if (existing) return prev.map((item) => same(item) ? { ...item, quantity: item.quantity + 1 } : item);
      const priceYER = isPiece ? product.piecePriceYER : isHalf ? product.priceYER / 2 : product.priceYER;
      const priceSAR = isPiece ? product.piecePriceSAR : isHalf ? product.priceSAR / 2 : product.priceSAR;
      return [...prev, { ...product, isHalf, isPiece, unitTitle: isPiece ? product.pieceLabel : isHalf ? `نصف ${product.unitType}` : product.unitType, priceYER, priceSAR, quantity: 1 }];
    });
    setCartNotice(`أُضيف ${product.name} إلى السلة`);
  };

  const updateCartQty = (id, unit, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id === id && unitOf(item) === unit) {
            const newQty = item.quantity + delta;
            const stock = products.find(p => p.id === id)?.stockCartons ?? 0;
            const used = prev.filter(i => i.id === id).reduce((n,i) => n + cartonsOf(i, unitOf(i) === unit ? Math.max(0,newQty) : i.quantity),0);
            if (delta > 0 && used > stock) { alert("الكمية تتجاوز المخزون المتاح"); return item; }
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  // --- تصفية البحث والأقسام ---
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCategory = selectedCategory === "all" || p.category === selectedCategory;
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  // --- منتجات التحليلات للأدمن ---
  const topSellers = useMemo(() => {
    return [...products].sort((a, b) => b.salesCount - a.salesCount).slice(0, 5);
  }, [products]);

  const staleProducts = useMemo(() => {
    return [...products].filter((p) => p.salesCount < 20 || p.stockCartons < 10);
  }, [products]);

  // --- إتمام الطلب: يُحفظ في قاعدة البيانات وتُحسب الأسعار من الخادم ---
  const handleCheckout = async () => {
    if (cart.length === 0 || placing) return;
    setCheckoutError("");
    if (!user) { setLoginModalOpen(true); setCheckoutError("سجّل الدخول أولاً لإتمام الطلب."); return; }
    if (customerPhone.replace(/\D/g, "").length < 7) { setCheckoutError("أدخل رقم جوالك للتواصل والتوصيل."); return; }
    if (sarCheckout && cartHasMissingSAR) { setCheckoutError("توجد منتجات غير مسعّرة بالريال السعودي. احذفها أو اختر الدفع بالريال اليمني."); return; }
    const courier = { name: '', phone: '', zone: '' }; // Assigned by the merchant, never invented at checkout.
    setPlacing(true);
    const { data, error } = await supabase.rpc("place_order", {
      p_items: cart.map((c) => ({ product_id: c.id, is_half: !!c.isHalf, is_piece: !!c.isPiece, quantity: c.quantity })),
      p_zone: sarCheckout ? "courier_on_arrival" : deliveryZone === "free" ? "free" : String(safeFee),
      p_neighborhood: !sarCheckout && deliveryZone === "free" ? "قرب سوق ديلوكس" : selectedNeighborhood,
      p_phone: customerPhone,
      p_notes: clientNotes,
      p_method: effectiveMethod,
      p_courier_name: courier.name,
      p_courier_phone: courier.phone,
    });
    if (error) { setPlacing(false); setCheckoutError(error.message || "تعذر إرسال الطلب، حاول مرة أخرى."); return; }
    const order = await fetchOrder(data.id);
    void wakeWhatsApp({ data: { id: data.id } }).catch(() => {});
    setPlacing(false);
    if (!order) { setCart([]); setReloadKey(k => k + 1); setCheckoutError("حُفظ الطلب؛ تابع تفاصيله من طلباتي."); return; }
    setCompletedOrder({ ...order, courier: { ...courier, name: order.courier_name, phone: order.courier_phone } });
    setCart([]);
    setClientNotes("");
    setIsCartOpen(false);
    setReloadKey((k) => k + 1);
  };

  // --- لوحة التحكم: إضافة وتعديل منتج ---
  const autoYER = (f) => !!(settings?.sar_pricing && settings.sar_rate > 0 && !f.yerFixed);
  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (user?.role !== "admin" || productBusy) return;
    setProductMessage(""); setProductBusy(true);
    let uploaded = "";
    try {
      const stock = Number(newProd.stockCartons);
      const auto = autoYER(newProd);
      const effectiveYER = auto ? Math.round(Number(newProd.priceSAR) * settings.sar_rate) : Number(newProd.priceYER);
      const effectiveSAR = sarPriceFor(!!newProd.yerFixed, newProd.priceSAR);
      if (!newProd.name.trim() || !newProd.unitType.trim() || effectiveYER <= 0 || (!newProd.yerFixed && effectiveSAR <= 0) || !Number.isInteger(stock) || stock < 0) throw new Error("أدخل اسم المنتج وأسعاراً موجبة ومخزوناً صحيحاً غير سالب.");
      const piecesPer = Number(newProd.piecesPerCarton);
      const pieceYER = auto ? Math.round(Number(newProd.piecePriceSAR) * settings.sar_rate) : Number(newProd.piecePriceYER);
      const pieceSAR = sarPriceFor(!!newProd.yerFixed, newProd.piecePriceSAR);
      if (newProd.allowPiece && (!newProd.pieceLabel.trim() || !Number.isInteger(piecesPer) || piecesPer < 2 || pieceYER <= 0 || (!newProd.yerFixed && pieceSAR <= 0))) throw new Error("أدخل اسم الوحدة الصغيرة (مثل دبة أو باكت) وعددها في الكرتون وسعرها.");
      let image = newProd.imageUrl;
      if (productFile) { uploaded = await uploadImage(productFile, "product-images", user.id); image = `product-images/${uploaded}`; }
      const record = { name:newProd.name.trim(), category_id:newProd.category, unit_type:newProd.unitType.trim(), price_yer:effectiveYER, price_sar:effectiveSAR, stock_cartons:stock, allow_half:newProd.allowHalf !== false, yer_fixed:!!newProd.yerFixed, allow_piece:!!newProd.allowPiece, ...(newProd.allowPiece ? { piece_label:newProd.pieceLabel.trim(), pieces_per_carton:piecesPer, piece_price_yer:pieceYER, piece_price_sar:pieceSAR } : {}), expiry_date:newProd.expiryDate || null, image_url:image || null };
      const query = editingProductId ? supabase.from("products").update(record).eq("id",editingProductId) : supabase.from("products").insert(record);
      const { data, error } = await query.select("id").single();
      if (error || !data) throw new Error("تعذر حفظ المنتج. تحقق من البيانات والصلاحيات.");
      setEditingProductId(null); setProductFile(null);
      setNewProd({ name:"",category:"staples",unitType:"كرتون",priceYER:"",priceSAR:"",stockCartons:"",expiryDate:"",imageUrl:"",allowHalf:true,yerFixed:false,allowPiece:false,pieceLabel:"",piecesPerCarton:"",piecePriceYER:"",piecePriceSAR:"" });
      setReloadKey(k => k + 1); setProductMessage("تم حفظ المنتج بنجاح.");
    } catch (error) {
      if (uploaded) await supabase.storage.from("product-images").remove([uploaded]);
      setProductMessage(error.message || "تعذر حفظ المنتج.");
    } finally { setProductBusy(false); }
  };

  const handleEditClick = (p) => {
    setProductFile(null); setProductMessage(""); setEditingProductId(p.id);
    setNewProd({ name:p.name,category:p.category,unitType:p.unitType,priceYER:p.priceYER,priceSAR:p.priceSAR,stockCartons:p.stockCartons,expiryDate:p.expiryDate,imageUrl:p.imageSource || p.imageUrl,allowHalf:p.allowHalf !== false,yerFixed:!!p.yerFixed,allowPiece:!!p.allowPiece,pieceLabel:p.allowPiece ? p.pieceLabel : "",piecesPerCarton:p.allowPiece ? p.piecesPerCarton : "",piecePriceYER:p.allowPiece ? p.piecePriceYER : "",piecePriceSAR:p.allowPiece ? p.piecePriceSAR : "" });
    setTimeout(() => formRef.current?.scrollIntoView({ behavior:"smooth", block:"start" }), 50);
  };
  const handleDeleteProduct = async (id) => {
    if (user?.role !== "admin" || productBusy || !confirm("هل تريد حذف المنتج نهائياً؟ الفواتير السابقة ستبقى محفوظة.")) return;
    setProductBusy(true);
    try {
      const { data, error } = await supabase.from("products").delete().eq("id",id).select("id").single();
      if (error || !data) throw new Error("تعذر حذف المنتج.");
      setCart(prev => prev.filter(i => i.id !== id)); setReloadKey(k => k + 1); setProductMessage("تم حذف المنتج.");
    } catch (error) { setProductMessage(error.message); }
    finally { setProductBusy(false); }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2137] font-sans dir-rtl" dir="rtl">
      <FirstVisitGuide onSignIn={() => setLoginModalOpen(true)} />
      {/* ================= HEADER / شريط العناوين والتنقل ================= */}
      <header className="sticky top-0 z-40 bg-[#0F2137] text-white shadow-xl border-b border-[#34D399]/20">
        {/* الشريط العلوي للمعلومات والعملة */}
        <div className="bg-[#0A1625] text-xs py-1.5 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-2">
            <div className="flex items-center gap-4 text-gray-300">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#34D399]" />
                تعز - المركز الرئيسي أسفل سوق ديلوكس
              </span>
              <span className="hidden md:flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#34D399]" />
                خدمة الجملة والتجزئة المباشرة
              </span>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <div className="flex items-center gap-1">
                <Button size="sm" variant={currency === "YER" ? "secondary" : "ghost"} onClick={() => setCurrency("YER")}>ريال يمني (YER)</Button>
                <Button size="sm" variant={currency === "SAR" ? "secondary" : "ghost"} disabled={!canUseSAR(user?.role)} title="الريال السعودي متاح للأدمن فقط" onClick={() => { if (canUseSAR(user?.role)) setCurrency("SAR"); }}>ريال سعودي (SAR)</Button>
              </div>

              {/* أزرار تسجيل الدخول وحساب المستخدم */}
              {user ? (
                <div className="flex min-w-0 items-center gap-2">
                  <span className="bg-[#34D399]/20 text-[#34D399] text-xs px-2.5 py-0.5 rounded-md flex items-center gap-1 font-semibold break-words">
                    <UserCheck className="w-3 h-3" />
                    {user.name} ({user.role === "admin" ? "أدمن" : user.role === "credit" ? "عميل أجل" : "عميل"})
                  </span>
                  <button
                    onClick={handleLogout}
                    className="text-red-400 hover:text-red-300 p-1 title='تسجيل خروج'"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setLoginModalOpen(true)}
                  className="flex items-center gap-1 text-xs text-[#34D399] hover:underline font-bold bg-[#34D399]/10 px-2.5 py-1 rounded-md border border-[#34D399]/30"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  تسجيل الدخول / أدمن
                </button>
              )}
            </div>
          </div>
        </div>

        {/* الشريط الرئيسي للهوية واللوجو */}
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab("store")}>
            <img src={storeLogo.url} alt="شعار محلات علي صادق" className="w-12 h-12 rounded-xl object-cover border-2 border-[#34D399] shadow-lg bg-white" />
            <div>
              <h1 className="text-xl md:text-2xl font-black text-white flex flex-wrap items-center gap-2">
                محلات علي صادق
                <span className="text-xs bg-[#34D399] text-[#0F2137] px-2 py-0.5 rounded-full font-extrabold">
                  جملة & تجزئة
                </span>
              </h1>
              <p className="text-xs text-gray-300">للتجارة العامة والسلع التموينية - تعز</p>
            </div>
          </div>

          {/* التنقل بين المتجر ولواحة التحكم السريعة */}
          <div className="flex max-w-full flex-wrap items-center gap-3">
            {user && user.role !== "admin" && (
              <button
                onClick={() => setActiveTab(activeTab === "myorders" ? "store" : "myorders")}
                className={`px-3 py-2 text-xs font-bold rounded-xl border border-gray-700 ${activeTab === "myorders" ? "bg-[#34D399] text-[#0F2137]" : "text-gray-200"}`}
              >
                {activeTab === "myorders" ? "المتجر" : "طلباتي"}
              </button>
            )}
            {user && user.role === "admin" && (
              <div className="flex flex-wrap bg-[#0A1625] p-1 rounded-xl border border-gray-700">
                <button
                  onClick={() => setActiveTab("orders")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${activeTab === "orders" ? "bg-[#34D399] text-[#0F2137]" : "text-gray-300 hover:text-white"}`}
                >
                  الطلبات
                </button>
                <button
                  onClick={() => setActiveTab("store")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all ${
                    activeTab === "store"
                      ? "bg-[#34D399] text-[#0F2137]"
                      : "text-gray-300 hover:text-white"
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  المتجر
                </button>
                <button
                  onClick={() => setActiveTab("admin")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all ${
                    activeTab === "admin"
                      ? "bg-[#34D399] text-[#0F2137]"
                      : "text-gray-300 hover:text-white"
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  لوحة التحكم
                </button>
              </div>
            )}

            {user?.isPlatformAdmin && <Button onClick={() => setActiveTab("finance")}>مالية المنصة</Button>}
            {user?.isPlatformAdmin && <Button onClick={() => setActiveTab("users")}>المستخدمون</Button>}
            {user && <Button variant="secondary" onClick={() => setActiveTab("credit")}>حسابات الآجل</Button>}
            {cartNotice && <div role="status" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-[#0F2137] text-[#34D399] text-xs font-bold px-4 py-2 rounded-xl shadow-xl">{cartNotice} — اضغط السلة لإتمام الطلب</div>}
            {/* زر السلة العائم السريع */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative bg-gradient-to-r from-[#34D399] to-emerald-400 text-[#0F2137] font-extrabold px-4 py-2.5 rounded-xl shadow-lg hover:brightness-110 active:scale-95 transition-all flex items-center gap-2"
            >
              <ShoppingCart className="w-5 h-5" />
              <span className="hidden sm:inline">سلة الطلبات</span>
              {cart.length > 0 && (
                <span className="bg-[#0F2137] text-[#34D399] text-xs w-5 h-5 rounded-full flex items-center justify-center font-black animate-bounce">
                  {cart.reduce((a, c) => a + c.quantity, 0)}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* ================= MAIN CONTENT AREA ================= */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {activeTab === "users" && user?.isPlatformAdmin ? (
          <AdministratorsPanel />
        ) : activeTab === "finance" && user?.isPlatformAdmin ? (
          <FinancePanel />
        ) : activeTab === "credit" && user ? (
          <CreditPanel userId={user.id} merchant={user.role === "admin"} platform={user.isPlatformAdmin} />
        ) : activeTab === "orders" && user?.role === "admin" ? (
          <OrdersPanel admin userId={user.id} />
        ) : activeTab === "myorders" && user ? (
          <OrdersPanel userId={user.id} />
        ) : activeTab !== "admin" || user?.role !== "admin" ? (
          <>
            {/* HERO HERO SECTION / بنر الترحيب والعروض */}
            <div className="relative rounded-3xl bg-gradient-to-r from-[#0F2137] via-[#1A365D] to-[#0F2137] text-white p-6 md:p-10 mb-8 shadow-2xl border border-[#34D399]/30 overflow-hidden">
              <div className="absolute top-0 right-0 w-96 h-96 bg-[#34D399]/10 rounded-full blur-3xl pointer-events-none"></div>
              <div className="relative z-10 grid md:grid-cols-3 gap-6 items-center">
                <div className="md:col-span-2 space-y-3">
                  <div className="inline-flex items-center gap-2 bg-[#34D399]/20 text-[#34D399] px-3 py-1 rounded-full text-xs font-bold border border-[#34D399]/30">
                    <Sparkles className="w-3.5 h-3.5" />
                    مع تكسيب.. اختصرنا المسافات، لتصلك أسعار ومنتجات محلات علي صادق أينما كنت
                  </div>
                  <h2 className="text-2xl md:text-4xl font-black leading-tight">
                    محلات علي صادق للتجارة العامة
                  </h2>
                  <p className="text-sm md:text-base text-gray-300 leading-relaxed">
                    نوفر كافة أصناف المواد الغذائية، التموين، المعلبات، المنظفات، والزيوت
                    بأفضل أسعار الجملة (بالكرتون، نصف الكرتون، والأكياس 50 كجم/25 كجم).
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#34D399] pt-2">
                    <div className="flex items-center gap-1.5 bg-[#0A1625]/60 px-3 py-1.5 rounded-lg border border-gray-700">
                      <Truck className="w-4 h-4" />
                      توصيل لكافة أحياء مدينة تعز
                    </div>
                    <div className="flex items-center gap-1.5 bg-[#0A1625]/60 px-3 py-1.5 rounded-lg border border-gray-700">
                      <ShieldCheck className="w-4 h-4" />
                      خيارات الدفع بالأجل للعملاء المعتمدين
                    </div>
                  </div>
                </div>

                {/* إعلان تكسيب للحلول الرقمية */}
                <div aria-label="تكسيب للحلول الرقمية" className="bg-brand-surface p-5 rounded-lg border border-brand-accent/30 text-center space-y-3 text-brand-foreground">
                  <div className="flex items-center justify-center gap-3">
                    <img src={taksibLogo.url} alt="شعار تكسيب" width={64} height={64} className="size-16 shrink-0 rounded-lg bg-background object-contain p-1" />
                    <div className="text-right">
                      <span className="text-xs text-brand-muted">شريكك الرقمي</span>
                      <h3 className="font-black text-xl text-brand-accent">تكسيب</h3>
                      <p className="text-xs">للحلول الرقمية</p>
                    </div>
                  </div>
                  <p className="font-bold text-sm">حوّل تجارتك إلى تجربة رقمية</p>
                  <p className="text-xs leading-6 text-brand-muted">متاجر إلكترونية · حلول دفع · بوتات واتساب</p>
                  <Button asChild className="w-full bg-brand-accent text-brand-surface hover:bg-brand-accent/90 text-xs font-bold">
                    <a href={`https://wa.me/${TAKSIB_WA}?text=${encodeURIComponent('مرحباً تكسيب، أود الاستفسار عن حلولكم الرقمية.')}`} target="_blank" rel="noreferrer">
                      <MessageSquare className="size-4" /> تواصل مع تكسيب
                    </a>
                  </Button>
                </div>
              </div>
            </div>

            {/* SEARCH & FILTERS / شريط البحث وتصفية الأقسام */}
            <div className="space-y-4 mb-8">
              <div className="flex flex-col md:flex-row gap-3 justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-gray-200">
                {/* حقل البحث */}
                <div className="relative w-full md:w-96">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث عن منتج (أرز، سكر، دقيق، تونة، شاي...)"
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-gray-300 focus:border-[#34D399] focus:ring-2 focus:ring-[#34D399]/20 text-sm outline-none transition-all"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* خيارات العرض والإشعارات */}
                <div className="flex items-center gap-2 text-xs font-semibold text-gray-600 w-full md:w-auto justify-end">
                  <span className="bg-gray-100 px-3 py-1.5 rounded-lg border border-gray-200">
                    عدد المنتجات المعروضة: <strong className="text-[#0F2137]">{filteredProducts.length}</strong>
                  </span>
                </div>
              </div>

              {/* أزرار الأقسام الأربعة الرئيسية */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
                <button
                  onClick={() => setSelectedCategory("all")}
                  className={`p-3.5 rounded-2xl text-xs font-black transition-all flex flex-col items-center gap-1.5 border ${
                    selectedCategory === "all"
                      ? "bg-[#0F2137] text-[#34D399] border-[#0F2137] shadow-lg scale-[1.02]"
                      : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <span className="text-xl">🏬</span>
                  <span>كافة الأصناف</span>
                </button>

                {INITIAL_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`p-3.5 rounded-2xl text-xs font-black transition-all flex flex-col items-center text-center gap-1.5 border ${
                      selectedCategory === cat.id
                        ? "bg-[#0F2137] text-[#34D399] border-[#0F2137] shadow-lg scale-[1.02]"
                        : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <span className="text-xl">{cat.icon}</span>
                    <span>{cat.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* PRODUCT GRID / شبكة عرض المنتجات */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProducts.map((product) => {
                const isOutOfStock = product.stockCartons <= 0;
                const shownYER = pricedTotal(product.priceYER,0,"YER",effectiveMethod).total;
                const shownSAR = pricedTotal(product.priceSAR,0,"SAR",effectiveMethod).total;
                const price = currency === "YER" || product.priceSAR <= 0 ? shownYER : shownSAR;
                const currencyLabel = currency === "YER" ? "YER" : "SAR";

                return (
                  <div
                    key={product.id}
                    className={`bg-white rounded-2xl overflow-hidden border transition-all duration-300 flex flex-col justify-between shadow-sm hover:shadow-xl relative group ${
                      isOutOfStock ? "border-red-200 opacity-80" : "border-gray-200 hover:border-[#34D399]"
                    }`}
                  >
                    {/* وسم نفاد المخزون أو الأكثر مبيعاً */}
                    <div className="absolute top-3 right-3 z-10 flex flex-col gap-1">
                      {isOutOfStock ? (
                        <span className="bg-red-600 text-white text-[10px] font-black px-2.5 py-1 rounded-full shadow">
                          نفدت الكمية بالمخزن
                        </span>
                      ) : product.stockCartons < 10 ? (
                        <span className="bg-amber-500 text-white text-[10px] font-black px-2.5 py-1 rounded-full shadow">
                          أوشك على النفاد — متبقي {product.stockCartons}
                        </span>
                      ) : null}

                      {product.isPopular && !isOutOfStock && (
                        <span className="bg-[#0F2137] text-[#34D399] text-[10px] font-black px-2.5 py-1 rounded-full border border-[#34D399]/40 shadow">
                          🔥 الأكثر طلباً
                        </span>
                      )}
                    </div>

                    <div>
                      {/* صورة المنتج */}
                      <div className="relative h-48 bg-gray-100 overflow-hidden">
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute bottom-2 left-2 bg-[#0F2137]/80 backdrop-blur-md text-white text-[11px] px-2.5 py-1 rounded-lg font-semibold">
                          {product.unitType}
                        </div>
                      </div>

                      {/* تفاصيل المنتج */}
                      <div className="p-4 space-y-2">
                        <h3 className="font-bold text-sm text-[#0F2137] leading-snug line-clamp-2 min-h-[40px]">
                          {product.name}
                        </h3>

                        <div className="flex items-center justify-between text-xs text-gray-500 border-t border-b border-gray-100 py-1.5">
                          <span>الصلاحية: <strong className="text-gray-700">{product.expiryDate}</strong></span>
                          <span>المخزون: <strong className="text-[#0F2137]">{product.stockCartons} كرتون</strong></span>
                        </div>

                        {/* سعر المنتج بالعملتين */}
                        <div className="bg-emerald-50/60 p-2.5 rounded-xl border border-emerald-100 mt-2 space-y-1">
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-gray-600 font-medium">السعر (ريال يمني):</span>
                            <span className="font-black text-[#0F2137] text-sm">
                              {fmt(shownYER)} YER
                            </span>
                          </div>
                          {user?.role === "admin" && currency === "SAR" && product.priceSAR > 0 && <div className="flex justify-between items-center text-xs text-emerald-800">
                            <span className="font-medium">السعر (ريال سعودي):</span>
                            <span className="font-bold text-xs">
                              {fmt(shownSAR)} SAR
                            </span>
                          </div>}
                        </div>
                      </div>
                    </div>

                    {/* أزرار الإضافة إلى السلة (كرتون كامل أو نصف كرتون) */}
                    <div className="p-4 pt-0 space-y-2">
                      <button
                        onClick={() => addToCart(product, false)}
                        disabled={isOutOfStock}
                        className={`w-full py-2.5 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-1.5 shadow-md ${
                          isOutOfStock
                            ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                            : "bg-[#0F2137] text-[#34D399] hover:bg-[#1A365D] active:scale-95"
                        }`}
                      >
                        <Plus className="w-4 h-4" />
                        إضافة كرتون كامل ({price.toLocaleString()} {currencyLabel})
                      </button>

                      {/* إمكانية طلب نصف كرتون للمعلبات والأصناف المناسبة */}
                      {product.unitType.includes("كرتون") && product.allowHalf !== false && (
                        <button
                          onClick={() => addToCart(product, "half")}
                          disabled={isOutOfStock}
                          className={`w-full py-1.5 rounded-lg text-[11px] font-bold border transition-all flex items-center justify-center gap-1 ${
                            isOutOfStock
                              ? "bg-gray-100 text-gray-300 border-gray-200 cursor-not-allowed"
                              : "border-[#0F2137]/30 text-[#0F2137] hover:bg-emerald-50"
                          }`}
                        >
                          طلب (نصف كرتون)
                        </button>
                      )}
                      {product.allowPiece && product.piecePriceYER > 0 && (
                        <button
                          onClick={() => addToCart(product, "piece")}
                          disabled={isOutOfStock}
                          className={`w-full py-1.5 rounded-lg text-[11px] font-bold border transition-all flex items-center justify-center gap-1 ${
                            isOutOfStock
                              ? "bg-gray-100 text-gray-300 border-gray-200 cursor-not-allowed"
                              : "border-[#0F2137]/30 text-[#0F2137] hover:bg-emerald-50"
                          }`}
                        >
                          طلب {product.pieceLabel} واحدة ({(showSAR && product.piecePriceSAR > 0 ? product.piecePriceSAR : product.piecePriceYER).toLocaleString()} {showSAR && product.piecePriceSAR > 0 ? "SAR" : "YER"})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredProducts.length === 0 && (
              <div className="bg-white rounded-3xl p-12 text-center border border-gray-200 max-w-md mx-auto my-12 space-y-3">
                <div className="w-16 h-16 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto">
                  <Search className="w-8 h-8" />
                </div>
                <h3 className="font-bold text-[#0F2137]">لم نجد منتجات تطابق بحثك</h3>
                <p className="text-xs text-gray-500">جرب البحث بكلمات أخرى أو تصفح الأقسام الرئيسية.</p>
                <button
                  onClick={() => {
                    setSelectedCategory("all");
                    setSearchQuery("");
                  }}
                  className="px-4 py-2 bg-[#34D399] text-[#0F2137] font-bold text-xs rounded-xl hover:brightness-110"
                >
                  إعادة عرض كافة الأصناف
                </button>
              </div>
            )}

            <section className="mt-12 rounded-3xl bg-[#0F2137] text-white p-6 md:p-8 border border-[#34D399]/30 flex flex-col md:flex-row items-center gap-6">
              <img src={taksibLogo.url} alt="شعار شركة تكسيب للحلول الرقمية" className="w-28 h-28 object-contain rounded-2xl bg-white p-2" />
              <div className="flex-1 space-y-2 text-center md:text-right">
                <h3 className="text-xl font-black text-[#34D399]">تكسيب للحلول الرقمية</h3>
                <p className="text-sm text-gray-300 leading-relaxed">تواصل معنا.. نُحوّل الرؤى التجارية إلى واقع رقمي ملموس. متاجر إلكترونية، أنظمة دفع وتحقق ذكية، وبوتات واتساب تخدم عملاءك على مدار الساعة.</p>
              </div>
              <a href={`https://wa.me/${TAKSIB_WA}`} target="_blank" rel="noreferrer" className="px-5 py-3 bg-[#34D399] text-[#0F2137] font-black rounded-xl text-sm whitespace-nowrap">تواصل مباشرة عبر الواتساب</a>
            </section>
          </>
        ) : (
          /* ================= ADMIN DASHBOARD / لوحة التحكم والأدمن ================= */
          <div className="space-y-8">
            {/* شريط معلومات الأدمن الإحصائي */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-100 text-[#0F2137] flex items-center justify-center font-bold">
                  <Box className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold">إجمالي الأصناف بالمخزن</p>
                  <h3 className="text-xl font-black text-[#0F2137]">{products.length} منتج</h3>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold">
                  <TrendingUp className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold">المنتجات الأكثر مبيعاً</p>
                  <h3 className="text-xl font-black text-[#0F2137]">{topSellers.length} أصناف</h3>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold">أصناف راكدة / مخزون منخفض</p>
                  <h3 className="text-xl font-black text-amber-700">{staleProducts.length} أصناف</h3>
                </div>
              </div>

              {!user.isLimitedAdmin && <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold">العملاء المعتمدين (أجل)</p>
                  <h3 className="text-xl font-black text-[#0F2137]">
                    {approvedUsers.filter((u) => u.approved).length} عميل
                  </h3>
                </div>
              </div>}
            </div>

            {/* قسم التحليلات الذكية (المنتجات الأكثر طلباً والمنتجات الراكدة) */}
            <div className="grid md:grid-cols-2 gap-6">
              {/* الأكثر طلباً (Best Sellers) */}
              <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <h3 className="font-extrabold text-base text-[#0F2137] flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-[#34D399]" />
                    المنتجات الأكثر طلباً وحركة (Best Sellers)
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2.5 py-0.5 rounded-full">محدث لحظياً</span>
                    <button aria-expanded={showBestSellers} onClick={() => setShowBestSellers(v => !v)} className="px-2.5 py-1 rounded-lg bg-gray-100 font-bold text-xs flex items-center gap-1">{showBestSellers ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}{showBestSellers ? 'إخفاء' : 'عرض المنتجات'}</button>
                  </div>
                </div>

                {showBestSellers && <div className="space-y-3">
                  {topSellers.map((item, idx) => (
                    <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-[#0F2137] text-[#34D399] font-black text-xs flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <div>
                          <h4 className="text-xs font-bold text-[#0F2137]">{item.name}</h4>
                          <p className="text-[10px] text-gray-500">{item.unitType}</p>
                        </div>
                      </div>
                      <div className="text-left">
                        <span className="text-xs font-black text-emerald-600 block">{item.salesCount} طلب</span>
                        <span className="text-[10px] text-gray-400">المتبقي: {item.stockCartons} كرتون</span>
                      </div>
                    </div>
                  ))}
                </div>}
              </div>

              {/* المنتجات الراكدة (Stale / Low Demand Items) */}
              <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <h3 className="font-extrabold text-base text-[#0F2137] flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                    المنتجات الراكدة بطيئة الحركة
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs bg-amber-100 text-amber-800 font-bold px-2.5 py-0.5 rounded-full">تتطلب عروض ترويجية</span>
                    <button aria-expanded={showStaleProducts} onClick={() => setShowStaleProducts(v => !v)} className="px-2.5 py-1 rounded-lg bg-gray-100 font-bold text-xs flex items-center gap-1">{showStaleProducts ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}{showStaleProducts ? 'إخفاء' : 'عرض المنتجات'}</button>
                  </div>
                </div>

                {showStaleProducts && <div className="space-y-3">
                  {staleProducts.length > 0 ? (
                    staleProducts.map((item) => (
                      <div key={item.id} className="flex items-center justify-between p-3 bg-amber-50/50 rounded-xl border border-amber-100">
                        <div>
                          <h4 className="text-xs font-bold text-[#0F2137]">{item.name}</h4>
                          <p className="text-[10px] text-amber-700">ملاحظة: المبيعات القليلة مقارنة بالمخزون</p>
                        </div>
                        <div className="text-left">
                          <span className="text-xs font-bold text-amber-800 block">{item.salesCount} مبيعات فقط</span>
                          <span className="text-[10px] text-gray-500">المخزون: {item.stockCartons}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-gray-500 text-center py-6">لا توجد منتجات راكدة حالياً.</p>
                  )}
                </div>}
              </div>
            </div>

            {/* نموذج إضافة / تعديل منتج في المخزون */}
            <div ref={formRef} className="scroll-mt-40 bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
              <h3 className="font-extrabold text-base text-[#0F2137] flex items-center gap-2 border-b pb-3">
                <Plus className="w-5 h-5 text-[#34D399]" />
                {editingProductId ? "تعديل بيانات المنتج والمخزون" : "إضافة منتج جديد لمخزون المتجر"}
              </h3>

              <form onSubmit={handleSaveProduct} className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">اسم المنتج التفصيلي</label>
                  <input
                    type="text"
                    required
                    value={newProd.name}
                    onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                    placeholder="مثال: أرز الشحرور مزة 40 كجم"
                    className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#34D399] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">القسم الرئيسي</label>
                  <select
                    value={newProd.category}
                    onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#34D399] outline-none bg-white"
                  >
                    {INITIAL_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">نوع التعبئة / وحدة البيع</label>
                  <input
                    type="text"
                    required
                    value={newProd.unitType}
                    onChange={(e) => setNewProd({ ...newProd, unitType: e.target.value })}
                    placeholder="مثال: كرتون / كيس 50 كجم / شدة"
                    className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#34D399] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">السعر بالريال اليمني (YER)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required={!autoYER(newProd)}
                    value={autoYER(newProd) ? (Number(newProd.priceSAR) ? Math.round(Number(newProd.priceSAR) * settings.sar_rate) : "") : newProd.priceYER}
                    readOnly={autoYER(newProd)}
                    title={settings?.sar_pricing ? "يُحسب تلقائياً: السعودي × سعر الصرف" : undefined}
                    onChange={(e) => setNewProd({ ...newProd, priceYER: e.target.value })}
                    placeholder="45000"
                    className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#34D399] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">السعر بالريال السعودي (SAR)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required={!newProd.yerFixed}
                    readOnly={!!newProd.yerFixed}
                    value={newProd.yerFixed ? 0 : newProd.priceSAR}
                    onChange={(e) => setNewProd({ ...newProd, priceSAR: e.target.value })}
                    placeholder={newProd.yerFixed ? "غير مسعّر بالسعودي" : "120"}
                    className={`w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#34D399] outline-none ${newProd.yerFixed ? "bg-gray-100 text-gray-500" : ""}`}
                  />
                  {newProd.yerFixed && <p className="text-[11px] text-gray-600 mt-1">المنتج مسعّر بالريال اليمني فقط، لذلك لا يُحسب له سعر سعودي ويبقى 0.</p>}
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">عدد الكراتين / الأكياس بالمخزن</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={newProd.stockCartons}
                    onChange={(e) => setNewProd({ ...newProd, stockCartons: e.target.value })}
                    placeholder="50"
                    className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#34D399] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">تاريخ انتهاء الصلاحية</label>
                  <input
                    type="date"
                    value={newProd.expiryDate}
                    onChange={(e) => setNewProd({ ...newProd, expiryDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#34D399] outline-none"
                  />
                </div>

                <label className="flex items-center gap-2 font-bold text-gray-700">
                  <input type="checkbox" checked={newProd.allowHalf !== false} onChange={(e) => setNewProd({ ...newProd, allowHalf: e.target.checked })} />
                  السماح بطلب نصف كرتون (بنصف السعر بالضبط)
                </label>
                <label className="flex items-center gap-2 font-bold text-gray-700">
                  <input type="checkbox" checked={!!newProd.yerFixed} onChange={(e) => setNewProd({ ...newProd, yerFixed: e.target.checked, priceYER: e.target.checked && autoYER(newProd) && Number(newProd.priceSAR) ? String(Math.round(Number(newProd.priceSAR) * settings.sar_rate)) : newProd.priceYER, priceSAR: e.target.checked ? "" : newProd.priceSAR, piecePriceSAR: e.target.checked ? "" : newProd.piecePriceSAR })} />
                  تسعير ثابت بالريال اليمني (لا يتغير عند تطبيق سعر الصرف)
                </label>
                <label className="flex items-center gap-2 font-bold text-gray-700 md:col-span-3">
                  <input type="checkbox" checked={!!newProd.allowPiece} onChange={(e) => setNewProd({ ...newProd, allowPiece: e.target.checked })} />
                  السماح بالبيع بالوحدة الصغيرة من الكرتون (باكت، دبة، حبة...)
                </label>
                {newProd.allowPiece && (
                  <div className="md:col-span-3 grid md:grid-cols-4 gap-3 bg-emerald-50 p-3 rounded-xl">
                    <label className="space-y-1"><span className="block font-bold text-gray-700">اسم الوحدة</span><input value={newProd.pieceLabel} onChange={(e) => setNewProd({ ...newProd, pieceLabel: e.target.value })} placeholder="دبة" className="w-full p-2.5 rounded-xl border border-gray-300" /></label>
                    <label className="space-y-1"><span className="block font-bold text-gray-700">عددها في الكرتون</span><input type="number" min="2" step="1" value={newProd.piecesPerCarton} onChange={(e) => setNewProd({ ...newProd, piecesPerCarton: e.target.value })} placeholder="4" className="w-full p-2.5 rounded-xl border border-gray-300" /></label>
                    <label className="space-y-1"><span className="block font-bold text-gray-700">سعر الوحدة (YER)</span><input type="number" min="0" step="any" readOnly={autoYER(newProd)} value={autoYER(newProd) ? (Number(newProd.piecePriceSAR) ? Math.round(Number(newProd.piecePriceSAR) * settings.sar_rate) : "") : newProd.piecePriceYER} onChange={(e) => setNewProd({ ...newProd, piecePriceYER: e.target.value })} className="w-full p-2.5 rounded-xl border border-gray-300" /></label>
                    <label className="space-y-1"><span className="block font-bold text-gray-700">سعر الوحدة (SAR){newProd.yerFixed ? " - غير مسعّر" : ""}</span><input type="number" min="0" step="any" readOnly={!!newProd.yerFixed} value={newProd.yerFixed ? 0 : newProd.piecePriceSAR} onChange={(e) => setNewProd({ ...newProd, piecePriceSAR: e.target.value })} className={`w-full p-2.5 rounded-xl border border-gray-300 ${newProd.yerFixed ? "bg-gray-100 text-gray-500" : ""}`} /></label>
                    <p className="md:col-span-4 text-[11px] text-gray-600">يُخصم كرتون كامل من المخزون عند بدء بيع وحداته (مثلاً 1 إلى 4 دبات = كرتون واحد).</p>
                  </div>
                )}
                <div className="md:col-span-2 space-y-2">
                  <label className="block font-bold text-foreground" htmlFor="product-image">صورة المنتج</label>
                  <input id="product-image" type="file" accept="image/jpeg,image/png,image/webp" disabled={productBusy} onChange={e => setProductFile(e.target.files?.[0] || null)} className="w-full rounded-md border border-input bg-background p-2 text-foreground" />
                  {productFile && <span className="text-muted-foreground">{productFile.name}</span>}
                </div>
                {productMessage && <p role="status" className="md:col-span-3 text-foreground">{productMessage}</p>}
                <div className="md:col-span-3 flex justify-end gap-2 pt-2">
                  {editingProductId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProductId(null); setProductFile(null); setProductMessage("");
                        setNewProd({
                          name: "",
                          category: "staples",
                          unitType: "كرتون",
                          priceYER: "",
                          priceSAR: "",
                          stockCartons: "",
                          expiryDate: "",
                          imageUrl: "",
                          allowHalf: true, yerFixed:false,allowPiece:false,pieceLabel:"",piecesPerCarton:"",piecePriceYER:"",piecePriceSAR:""
                        });
                      }}
                      className="px-4 py-2 bg-gray-200 text-gray-700 font-bold rounded-xl"
                    >
                      إلغاء التعديل
                    </button>
                  )}

                  <Button type="submit" disabled={productBusy}>
                    {productBusy ? "جاري الحفظ..." : editingProductId ? "تحديث بيانات المنتج" : "حفظ وإضافة المنتج للمخزن"}
                  </Button>
                </div>
              </form>
            </div>

            <div role="alert" className="bg-amber-50 p-4 rounded-3xl border border-amber-300 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-extrabold text-sm text-amber-900">تنبيه المخزون المنخفض</h3>
                <label className="flex items-center gap-2">حد التنبيه (كرتون):
                  <input type="number" min={1} value={lowStockLimit} onChange={(e) => { const v = Math.max(1, Number(e.target.value) || 1); setLowStockLimit(v); localStorage.setItem("lowStockLimit", String(v)); }} className="w-20 p-1 rounded-lg border border-amber-300 bg-white" />
                </label>
              </div>
              {products.filter((p) => p.stockCartons < lowStockLimit).length === 0 ? <p className="text-amber-800">لا توجد منتجات تحت الحد المحدد.</p> :
                <ul className="grid sm:grid-cols-2 gap-1">{products.filter((p) => p.stockCartons < lowStockLimit).sort((a, b) => a.stockCartons - b.stockCartons).map((p) => <li key={p.id} className="flex justify-between bg-white rounded-lg px-2 py-1 border border-amber-200"><span className="font-bold">{p.name}</span><span className={p.stockCartons === 0 ? "text-red-600 font-black" : "text-amber-800 font-black"}>{p.stockCartons === 0 ? "نفد" : `متبقي ${p.stockCartons}`}</span></li>)}</ul>}
            </div>

            {user.isPlatformAdmin && <WhatsAppTemplatesPanel />}

            <StoreSettingsPanel owner={!!user.isPlatformAdmin} limited={!!user.isLimitedAdmin} onSaved={() => setReloadKey(k => k + 1)} />

            <CreditPanel userId={user.id} merchant platform={user.isPlatformAdmin} />

            {/* جدول إدارة كامل المنتجات بالمخزن */}
            <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
              <h3 className="font-extrabold text-base text-[#0F2137] flex items-center justify-between border-b pb-3">
                <span>سجل وقائمة المخزون الحالي</span>
                <span className="text-xs text-gray-500 font-normal">إجمالي الاصناف: {products.length}</span>
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead>
                    <tr className="bg-gray-50 border-b text-gray-600">
                      <th className="p-3">المنتج</th>
                      <th className="p-3">القسم</th>
                      <th className="p-3">السعر (YER)</th>
                      <th className="p-3">السعر (SAR)</th>
                      <th className="p-3">المخزون</th>
                      <th className="p-3">المبيعات</th>
                      <th className="p-3 text-center">تعديل/حذف</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id} className="border-b hover:bg-gray-50">
                        <td className="p-3 flex items-center gap-2">
                          <img src={p.imageUrl} alt={p.name} className="w-8 h-8 rounded-lg object-cover" />
                          <span className="font-bold text-[#0F2137]">{p.name}</span>
                        </td>
                        <td className="p-3 text-gray-500">
                          {INITIAL_CATEGORIES.find((c) => c.id === p.category)?.name}
                        </td>
                        <td className="p-3 font-bold text-emerald-700">{p.priceYER.toLocaleString()}</td>
                        <td className="p-3 font-bold text-blue-700">{p.priceSAR > 0 ? p.priceSAR.toLocaleString() : "غير مسعّر"}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              p.stockCartons === 0
                                ? "bg-red-100 text-red-700"
                                : p.stockCartons < 10
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            {p.stockCartons} كرتون
                          </span>
                        </td>
                        <td className="p-3 font-semibold">{p.salesCount}</td>
                        <td className="p-3 text-center space-x-1 space-x-reverse">
                          {<><button
                            onClick={() => handleEditClick(p)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg"
                            title="تعديل"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button></>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ================= MODAL / نافذة السلة والشراء ================= */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end">
          <div role="dialog" aria-label="سلة الطلبات" className="w-full max-w-md min-w-0 shrink-0 bg-white h-full shadow-2xl flex flex-col justify-between">
            {/* رأس السلة */}
            <div className="bg-[#0F2137] text-white p-4 flex items-center justify-between border-b border-[#34D399]/30">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-[#34D399]" />
                <h3 className="font-extrabold text-base">سلة طلبات الجملة</h3>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                className="text-gray-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* محتويات السلة */}
            <div className="p-4 overflow-y-auto flex-1 space-y-4">
              {cart.length === 0 ? (
                <div className="text-center py-16 text-gray-400 space-y-3">
                  <ShoppingBag className="w-12 h-12 mx-auto stroke-1" />
                  <p className="text-sm">السلة فارغة حالياً. أضف بعض المنتجات!</p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map((item) => (
                      <div
                        key={`${item.id}-${unitOf(item)}`}
                        className="bg-gray-50 p-3 rounded-2xl border border-gray-200 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <img src={item.imageUrl} alt={item.name} className="w-12 h-12 rounded-xl object-cover" />
                          <div>
                            <h4 className="font-bold text-xs text-[#0F2137]">{item.name}</h4>
                            <span className="text-[11px] text-gray-500 block">
                              {item.unitTitle} ({!sarCheckout && (!showSAR || item.priceSAR <= 0) ? `${fmt(item.priceYER * pricingYER.factor)} YER` : `${fmt(item.priceSAR * pricingSAR.factor)} SAR`})
                            </span>
                          </div>
                        </div>

                        {/* التحكم بالكمية */}
                        <div className="flex items-center gap-2 bg-white px-2 py-1 rounded-xl border border-gray-200">
                          <button
                            onClick={() => updateCartQty(item.id, unitOf(item), -1)}
                            className="text-gray-600 hover:text-red-600 font-bold px-1"
                          >
                            -
                          </button>
                          <span className="text-xs font-black text-[#0F2137]">{item.quantity}</span>
                          <button
                            onClick={() => updateCartQty(item.id, unitOf(item), 1)}
                            className="text-gray-600 hover:text-emerald-600 font-bold px-1"
                          >
                            +
                          </button>
                          <button aria-label={`حذف ${item.name} من السلة`} title="حذف" onClick={() => setCart((prev) => prev.filter((i) => !(i.id === item.id && unitOf(i) === unitOf(item))))} className="text-red-500 hover:text-red-700 px-1">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* إعدادات الدفع والتوصيل */}
                  <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100 space-y-3 text-xs">
                    <h4 className="font-black text-[#0F2137] flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-emerald-600" />
                      منطقة ومكان التوصيل في تعز
                    </h4>

                    <div className="space-y-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="delivery"
                          checked={!sarCheckout && deliveryZone === "free"}
                          disabled={sarCheckout}
                          onChange={() => setDeliveryZone("free")}
                          className="accent-[#0F2137]"
                        />
                        <span>توصيل مجاني (قريب من أسفل سوق ديلوكس)</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="delivery"
                          checked={!sarCheckout && deliveryZone === "half"}
                          disabled={sarCheckout}
                          onChange={() => setDeliveryZone("half")}
                          className="accent-[#0F2137]"
                        />
                        <span>توصيل لأحياء تعز — أنت تحدد أجرة المندوب</span>
                      </label>
                      {sarCheckout && <label className="flex items-center gap-2 rounded-xl bg-white p-2 font-bold text-amber-900 border border-amber-200"><input type="radio" checked disabled readOnly /> احسب مندوب التوصيل فور وصوله إليك بالريال اليمني</label>}
                      {!sarCheckout && deliveryZone === "half" && <div className="space-y-1.5 bg-white rounded-xl p-2 border border-emerald-200">
                        <label className="block font-bold">أجرة التوصيل (من 500 ريال فأكثر):</label>
                        <div className="flex gap-2">
                          <select value={[500,1000,1500,2000,2500,3000,4000,5000].includes(safeFee) ? safeFee : ""} onChange={(e) => e.target.value && setDeliveryFee(Number(e.target.value))} className="flex-1 p-2 rounded-xl border border-gray-300 bg-white font-bold">
                            {[500,1000,1500,2000,2500,3000,4000,5000].map(v => <option key={v} value={v}>{fmt(v)} YER</option>)}
                            <option value="">مبلغ آخر…</option>
                          </select>
                          <input aria-label="أجرة التوصيل" type="number" min={500} step={100} value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} onBlur={() => setDeliveryFee(safeFee)} className="w-28 p-2 rounded-xl border border-gray-300" />
                        </div>
                        <p className="text-[11px] text-emerald-900 leading-relaxed">🤲 تركنا هذا الخيار لك.. مندوب التوصيل يحمل طلبك تحت الشمس والمطر ليصل إليك سالماً، فضع نفسك مكانه وأعطه ما يرضي ضميرك. «أعطوا الأجير أجره قبل أن يجف عرقه».</p>
                      </div>}
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">حدد الحي / الشارع بتعز:</label>
                      <select
                        value={selectedNeighborhood}
                        onChange={(e) => setSelectedNeighborhood(e.target.value)}
                        className="w-full p-2 rounded-xl border border-gray-300 bg-white font-bold"
                      >
                        <option value="شارع جمال">شارع جمال</option>
                        <option value="بير باشا">بير باشا</option>
                        <option value="الحصب">الحصب</option>
                        <option value="المسبح">حي المسبح</option>
                        <option value="حوض الأشراف">حوض الأشراف</option>
                        <option value="شارع المغتربين">شارع المغتربين</option>
                        <option value="حي الثورة">حي الثورة</option>
                        <option value="جولة العواضي">جولة العواضي</option>
                        <option value="باب موسى">باب موسى</option>
                        <option value="التحرير الأسفل">التحرير الأسفل</option>
                      </select>
                    </div>

                    <div className="pt-2 border-t border-emerald-200">
                      <h4 className="font-black text-[#0F2137] mb-2">طريقة السداد والدفع:</h4>
                      <div className="space-y-1.5">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="payment"
                            value="haseb"
                            checked={paymentMethod === "haseb"}
                            onChange={() => setPaymentMethod("haseb")}
                            className="accent-[#0F2137]"
                          />
                          <span>خدمة حاسب / بنك الكريمي 💳</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="radio" name="payment" value="kuraimi_yer" checked={paymentMethod === "kuraimi_yer"} onChange={() => setPaymentMethod("kuraimi_yer")} className="accent-[#0F2137]" />
                          <span>خدمة حساب بالريال اليمني / بنك الكريمي 💳</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="radio" name="payment" value="kuraimi_sar" checked={paymentMethod === "kuraimi_sar"} onChange={() => setPaymentMethod("kuraimi_sar")} className="accent-[#0F2137]" />
                          <span>خدمة حساب بالريال السعودي / بنك الكريمي 💳</span>
                        </label>

<p className="text-[11px] text-gray-500">بعد تأكيد الطلب ستظهر لك بيانات الحساب المعتمد لتحويل المبلغ وإرفاق السند للفحص.</p>

                        {/* خيار طلب بالأجل يظهر للعملاء المعتمدين فقط */}
                        {user && user.role === "credit" && (
                          <label className="flex items-center gap-2 cursor-pointer text-purple-900 font-bold">
                            <input
                              type="radio"
                              name="payment"
                              value="credit"
                              checked={paymentMethod === "credit"}
                              onChange={() => setPaymentMethod("credit")}
                              className="accent-purple-700"
                            />
                            <span>طلب بالأجل (خاص بالعملاء المعتمدين) 📝</span>
                          </label>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">رقم جوالك (للتواصل والتوصيل):</label>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="7XXXXXXXX"
                        className="w-full p-2 rounded-xl border border-gray-300 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">ملاحظات إضافية:</label>
                      <input
                        type="text"
                        value={clientNotes}
                        onChange={(e) => setClientNotes(e.target.value)}
                        placeholder="أي تفاصيل خاصة بالتفريغ أو الشحن..."
                        className="w-full p-2 rounded-xl border border-gray-300 bg-white"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* أسفل السلة - الإجمالي وأزرار الاعتماد */}
            {cart.length > 0 && (
              <div className="p-4 bg-gray-50 border-t space-y-3">
                <div className="space-y-1 text-xs">
                  {!sarCheckout && <div className="flex justify-between font-bold text-[#0F2137]">
                    <span>الإجمالي بالريال اليمني:</span>
                    <span className="text-base text-emerald-700">{totalYER.toLocaleString()} YER</span>
                  </div>}
                  {(sarCheckout || (effectiveMethod === "credit" && currency === "SAR" && canUseSAR(user?.role))) && totalSAR > 0 && <div className="flex justify-between font-bold text-gray-600">
                    <span>الإجمالي بالريال السعودي:</span>
                    <span className="text-sm text-blue-700">{fmt(totalSAR)} SAR</span>
                  </div>}
                  {sarCheckout && <p className="text-amber-800 font-bold">الإجمالي لا يشمل أجرة المندوب؛ تُدفع بالريال اليمني عند الوصول.</p>}
                </div>
                {sarCheckout && cartHasMissingSAR && <p role="alert" className="text-xs text-red-600 font-bold">توجد منتجات غير مسعّرة بالريال السعودي. احذفها أو اختر الدفع بالريال اليمني.</p>}

                {checkoutError && <p className="text-xs text-red-600 font-bold">{checkoutError}</p>}
                {!user && <p className="text-[11px] text-gray-500">لإتمام الطلب يلزم تسجيل الدخول (بحساب Google أو البريد).</p>}
                <button
                  disabled={placing || (sarCheckout && cartHasMissingSAR)}
                  onClick={handleCheckout}
                  className="w-full py-3 bg-[#0F2137] text-[#34D399] font-black rounded-2xl hover:bg-[#1A365D] transition-all shadow-xl flex items-center justify-center gap-2 text-sm"
                >
                  <CheckCircle className="w-5 h-5" />
                  {placing ? "جاري إرسال الطلب..." : (user ? "تأكيد الطلب" : "سجّل الدخول لإتمام الطلب")}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL / بطاقة نجاح الطلب ومندوب التوصيل ================= */}
      {completedOrder && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div role="dialog" aria-label="تفاصيل الطلب" className="bg-white rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto shadow-2xl border border-emerald-200 animate-in zoom-in-95 duration-200">
            {/* رأس البطاقة */}
            <div className="bg-[#0F2137] text-white p-6 text-center space-y-2 relative">
              <div className="w-16 h-16 bg-[#34D399] text-[#0F2137] rounded-full flex items-center justify-center mx-auto shadow-lg animate-bounce">
                <CheckCircle className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-black">{completedOrder.status === "awaiting_payment" ? "تم حفظ طلبك — بقي الدفع" : "تم تسجيل طلبكم بنجاح!"}</h3>
              <p className="text-xs text-[#34D399] font-semibold">
                رقم الفاتورة: {completedOrder.order_number}
              </p>
            </div>

            {/* تفاصيل البطاقة والمندوب */}
            <div className="p-6 space-y-4 text-xs">
              {/* بطاقة مندوب التوصيل الفورية */}
              {completedOrder.courier?.name && completedOrder.courier?.phone ? <div className="bg-gradient-to-r from-emerald-50 to-teal-50 p-4 rounded-2xl border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between border-b border-emerald-200 pb-2">
                  <span className="font-extrabold text-[#0F2137] flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-emerald-600" />
                    مندوب التوصيل المخصص لك:
                  </span>
                  <span className="bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-full font-bold text-[10px]">
                    جاهز للتوصيل
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <div>
                    <h4 className="font-black text-sm text-[#0F2137]">{completedOrder.courier.name}</h4>
                    <p className="text-gray-500 text-[11px]">{completedOrder.courier.zone}</p>
                  </div>
                  <a
                    href={`tel:${completedOrder.courier.phone}`}
                    className="flex items-center gap-1 bg-[#0F2137] text-[#34D399] px-3 py-1.5 rounded-xl font-bold shadow-md hover:brightness-110"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    {completedOrder.courier.phone}
                  </a>
                </div>
              </div> : <p className="text-muted-foreground">التوصيل بترتيب المتجر بعد اعتماد الطلب.</p>}

              {/* ملخص المبالغ والمنتجات */}
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-2">
                <div className="flex justify-between font-bold text-gray-700">
                  <span>عدد الأصناف المشتراة:</span>
                  <span>{completedOrder.order_items.length} أصناف</span>
                </div>
                {!isSarAccountPayment(completedOrder.payment_method) && <div className="flex justify-between font-bold text-[#0F2137]">
                  <span>المبلغ الإجمالي (ريال يمني):</span>
                  <span className="text-emerald-700 font-black">{fmt(completedOrder.total_yer)} YER</span>
                </div>}
                {(isSarAccountPayment(completedOrder.payment_method) || (completedOrder.payment_method === "credit" && currency === "SAR" && canUseSAR(user?.role))) && <div className="flex justify-between font-bold text-gray-600">
                  <span>المبلغ الإجمالي (ريال سعودي):</span>
                  <span className="text-blue-700 font-black">{fmt(completedOrder.total_sar)} SAR</span>
                </div>}
                {isSarAccountPayment(completedOrder.payment_method) && <p className="text-amber-800 font-bold">أجرة المندوب تُحسب وتُدفع بالريال اليمني عند الوصول.</p>}
              </div>

              {completedOrder.status === "awaiting_payment" ? (
                <HasebPayBox admin={user?.role === "admin"} order={completedOrder} onDone={(o) => setCompletedOrder({ ...completedOrder, ...o })} />
              ) : completedOrder.status === "payment_review" ? (
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 text-center font-bold text-blue-900">
                  تم إرسال طلبك ورقم عملية الدفع ✅ سيؤكد قسم المبيعات استلام المبلغ قريباً. تابع الحالة من "طلباتي".
                </div>
              ) : null}
              <div className="space-y-2">
                {completedOrder.status === "confirmed" && (
                  <button
                    onClick={() => openWhatsApp(completedOrder)}
                    className="w-full py-3 bg-[#34D399] text-[#0F2137] font-black rounded-2xl hover:brightness-105 shadow-lg flex items-center justify-center gap-2 text-sm"
                  >
                    <MessageSquare className="w-5 h-5" />
                    إرسال الطلب لقسم المبيعات عبر الواتساب
                  </button>
                )}
                <button
                  onClick={() => printInvoice(completedOrder, showSAR)}
                  className="w-full py-2 bg-[#0F2137] text-[#34D399] font-bold text-xs rounded-xl"
                >
                  طباعة / حفظ الفاتورة
                </button>
                <button
                  onClick={() => setCompletedOrder(null)}
                  className="w-full py-2 bg-gray-100 text-gray-600 font-bold text-xs rounded-xl hover:bg-gray-200"
                >
                  إغلاق وتصفح المتجر
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL / نافذة تسجيل الدخول ================= */}
      {loginModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 relative animate-in fade-in duration-200">
            <button
              onClick={() => setLoginModalOpen(false)}
              className="absolute top-4 left-4 text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center space-y-2 mb-6">
              <div className="w-12 h-12 bg-[#0F2137] text-[#34D399] rounded-2xl flex items-center justify-center mx-auto shadow-md">
                <LogIn className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-lg text-[#0F2137]">{authMode === "signin" ? "تسجيل الدخول" : "إنشاء حساب جديد"}</h3>
              <p className="text-xs text-gray-500">
                {authMode === "signin" ? "ادخل إلى حسابك لمتابعة طلباتك والطلب بالأجل" : "أنشئ حسابك للطلب ومتابعة فواتيرك"}
              </p>
            </div>

            {loginError && (
              <div className="bg-red-50 text-red-700 text-xs p-3 rounded-xl border border-red-200 mb-4 font-bold">
                {loginError}
              </div>
            )}
            {authInfo && (
              <div className="bg-emerald-50 text-emerald-800 text-xs p-3 rounded-xl border border-emerald-200 mb-4 font-bold">
                {authInfo}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogle}
              className="w-full flex items-center justify-center gap-[10px] py-3 px-3 rounded-xl border border-[#747775] bg-white text-[#1F1F1F] text-sm font-medium mb-4"
            >
              <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
              المتابعة بحساب Google
            </button>
            <div className="flex items-center gap-2 text-[11px] text-gray-400 mb-4"><span className="flex-1 h-px bg-gray-200" />أو بالبريد الإلكتروني<span className="flex-1 h-px bg-gray-200" /></div>

            <form onSubmit={handleLogin} className="space-y-4 text-xs">
              {authMode === "signup" && (
                <div>
                  <label className="block font-bold text-gray-700 mb-1">الاسم أو اسم المحل</label>
                  <input
                    type="text"
                    required
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="مثال: بقالة الخير - شارع جمال"
                    className="w-full p-3 rounded-xl border border-gray-300 focus:border-[#34D399] outline-none font-semibold"
                  />
                </div>
              )}
              <div>
                <label className="block font-bold text-gray-700 mb-1">البريد الإلكتروني</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@example.com"
                  dir="ltr"
                  className="w-full p-3 rounded-xl border border-gray-300 focus:border-[#34D399] outline-none font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">كلمة المرور</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full p-3 rounded-xl border border-gray-300 focus:border-[#34D399] outline-none font-semibold"
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 bg-[#0F2137] text-[#34D399] font-black rounded-xl hover:bg-[#1A365D] transition-all shadow-lg text-sm disabled:opacity-60"
              >
                {authBusy ? "جاري التنفيذ..." : authMode === "signin" ? "تسجيل الدخول الآن" : "إنشاء الحساب"}
              </button>
              <p className="text-center text-gray-600">
                {authMode === "signin" ? "ليس لديك حساب؟ " : "لديك حساب؟ "}
                <button type="button" className="font-black text-[#0F2137] underline" onClick={() => { setAuthMode(authMode === "signin" ? "signup" : "signin"); setLoginError(""); setAuthInfo(""); }}>
                  {authMode === "signin" ? "أنشئ حساباً" : "سجّل الدخول"}
                </button>
              </p>
            </form>
          </div>
        </div>
      )}

      {/* ================= FOOTER / تذييل الموقع والمعلومات ================= */}
      <footer className="bg-[#0F2137] text-white mt-16 border-t border-[#34D399]/20 pt-12 pb-6">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-8 mb-8 text-xs">
          <div className="space-y-3">
            <h3 className="text-lg font-black text-[#34D399]">محلات علي صادق للتجارة العامة</h3>
            <p className="text-gray-300 leading-relaxed">
              الموزع المعتمد لكافة أصناف المواد الغذائية والسلع التموينية بالجملة والتجزئة في محافظة تعز.
            </p>
            <div className="flex items-center gap-2 text-[#34D399] font-bold">
              <MapPin className="w-4 h-4" />
              الفرع الرئيسي: تعز - أسفل سوق ديلوكس
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-extrabold text-sm text-white">مناطق ونطاق التوصيل بتعز</h4>
            <ul className="text-gray-300 space-y-1.5 list-disc list-inside">
              <li>بير باشا، الحصب، وشارع جمال</li>
              <li>حي المسبح وحوض الأشراف</li>
              <li>شارع المغتربين وحي الثورة</li>
              <li>جولة العواضي، باب موسى، والتحرير الأسفل</li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-extrabold text-sm text-white">التواصل والخدمة المباشرة</h4>
            <p className="text-gray-300">للاستفسار أو تقديم الشكاوى عن الخدمات المقدمة:</p>
            <a href={`https://wa.me/${TAKSIB_WA}`} target="_blank" rel="noreferrer" className="inline-block px-4 py-2 bg-[#34D399] text-[#0F2137] font-black rounded-xl">تواصل مباشرة عبر الواتساب</a>
            <div className="pt-2">
              <span className="bg-[#34D399]/20 text-[#34D399] px-3 py-1 rounded-full text-[11px] font-bold">
                خدمة سداد حاسب / بنك الكريمي متوفرة 💳
              </span>
            </div>
            <div><span className="bg-[#34D399]/20 text-[#34D399] px-3 py-1 rounded-full text-[11px] font-bold">خدمة حساب بالريال اليمني / بنك الكريمي متوفرة 💳</span></div>
            <div><span className="bg-[#34D399]/20 text-[#34D399] px-3 py-1 rounded-full text-[11px] font-bold">خدمة حساب بالريال السعودي / بنك الكريمي متوفرة 💳</span></div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 border-t border-gray-800 pt-6 text-center text-xs text-gray-400">
          جميع الحقوق محفوظة © - شركة تكسيب – للحلول الرقمية - تعز
        </div>
      </footer>
    </div>
  );
}