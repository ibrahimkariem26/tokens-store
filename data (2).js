/* ================= بيانات المتجر: طبقة واحدة فوق تخزينين =================
   - demo (بدون إعدادات Firebase): كل حاجة على المتصفح، للتجربة والعرض.
   - firebase: Firestore للمنتجات/الخطط والطلبات والإيصالات + Auth للوحة.
   ======================================================================== */
const CFG = window.STORE_CONFIG || {};
export const isDemo = !(CFG.firebase && CFG.firebase.apiKey && CFG.firebase.projectId);

export const STATUS = {
  pending:   { key:'pending',   label:'منتظر الدفع', cls:'pending' },
  paid:      { key:'paid',      label:'مدفوع',       cls:'paid' },
  delivered: { key:'delivered', label:'تم التسليم',  cls:'delivered' },
  rejected:  { key:'rejected',  label:'مرفوض',       cls:'rejected' }
};

export const DEFAULT_SETTINGS = {
  storeName: 'توكنز',
  storeSub: 'اشتراكات ميوز · تسليم سريع',
  currency: 'ج.م',
  instapay: '',
  wallet: '',
  walletName: '',
  whatsapp: '',
  payNote: 'بعد التحويل خد صورة الإيصال وارفعها تحت.',
  instinctNumber: '201119806243',
  instinctNote: 'كلمنا على واتساب وهنساعدك تفعّل انستكت على جهازك.',
  baseBillions: 2,
  maxBillions: 4,
  extraPerBillion: 10,
  footNote: 'الاشتراكات بتتفعل على حساب ميوز الخاص بك.',
  pricesDraft: true
};

export const DEFAULT_PLANS = [
  {
    id:'muse-month', name:'اشتراك ميوز + ٢ مليار توكن هدية', subtitle:'',
    duration:'', price:50, oldPrice:0, badge:'الأكثر طلبًا', hot:true,
    features:['اشتراك ميوز على إيميلك الشخصي','تفعيل بعد تأكيد الدفع','دعم على واتساب طول الاشتراك'],
    active:true, order:1
  },
  {
    id:'muse-extra', name:'خطة إضافية', subtitle:'',
    duration:'', price:140, oldPrice:0, badge:'', hot:false,
    features:['نفس مزايا الخطة الأساسية','توفير مقارنة بالدفع المنفصل','تفعيل على إيميلك الشخصي'],
    active:false, order:2
  }
];

/* ---------------- helpers ---------------- */
const clone = (v) => JSON.parse(JSON.stringify(v));
const nowISO = () => new Date().toISOString();
export function makeCode(){
  const abc = 'ACDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i=0;i<6;i++) s += abc[Math.floor(Math.random()*abc.length)];
  return 'MS-' + s;
}
export function fmtEGP(n){
  const v = Number(n||0);
  return v.toLocaleString('en-US', { maximumFractionDigits: 0 });
}
export function fmtDate(iso){
  const d = new Date(iso);
  if (!iso || isNaN(d.getTime())) return '—';
  const p = (x) => String(x).padStart(2,'0');
  return `${p(d.getDate())}/${p(d.getMonth()+1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}


/* ---------------- مستند التتبع العام (بيانات مختصرة للعميل) ---------------- */
function maskEmail(e){
  const [u, d] = String(e || '').split('@');
  if (!d) return '';
  const head = u.length <= 2 ? u.slice(0,1) + '*' : u.slice(0,2) + '***';
  return head + '@' + d;
}
export function trackDoc(o){
  return {
    code: o.code,
    status: o.status,
    planName: o.planName || '',
    planDuration: o.planDuration || '',
    billions: Number(o.billions) || 0,
    amount: Number(o.amount) || 0,
    currency: o.currency || 'ج.م',
    createdAt: o.createdAt || new Date().toISOString(),
    updatedAt: o.updatedAt || o.createdAt || new Date().toISOString(),
    phoneTail: String(o.phone || '').slice(-4),
    emailMasked: maskEmail(o.email),
    nameFirst: String(o.name || '').split(' ')[0] || ''
  };
}

/* ---------------- بيانات تجريبية (وضع التجربة فقط) ---------------- */
function demoReceipt(amount, when){
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="880" viewBox="0 0 600 880">
  <rect width="600" height="880" fill="#F7F8FA"/>
  <rect x="0" y="0" width="600" height="150" fill="#0F2A5C"/>
  <text x="300" y="70" font-family="Arial" font-size="26" fill="#fff" text-anchor="middle">تحويل ناجح</text>
  <text x="300" y="112" font-family="Arial" font-size="17" fill="#BBD0F0" text-anchor="middle">InstaPay Transfer Receipt</text>
  <circle cx="300" cy="215" r="42" fill="#12B76A"/>
  <path d="M282 215l13 13 24-26" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="300" y="300" font-family="Arial" font-size="40" font-weight="bold" fill="#101828" text-anchor="middle">${amount} EGP</text>
  <text x="300" y="332" font-family="Arial" font-size="15" fill="#667085" text-anchor="middle">تم التحويل بنجاح</text>
  <line x1="60" y1="370" x2="540" y2="370" stroke="#E4E7EC"/>
  <g font-family="Arial" font-size="15" fill="#475467">
    <text x="60" y="415">رقم العملية</text><text x="540" y="415" text-anchor="end" fill="#101828">IPN${Math.floor(Math.random()*900000+100000)}</text>
    <text x="60" y="460">التاريخ</text><text x="540" y="460" text-anchor="end" fill="#101828">${when}</text>
    <text x="60" y="505">من</text><text x="540" y="505" text-anchor="end" fill="#101828">عميل</text>
    <text x="60" y="550">إلى</text><text x="540" y="550" text-anchor="end" fill="#101828">MUSE STORE</text>
    <text x="60" y="595">الحالة</text><text x="540" y="595" text-anchor="end" fill="#12B76A">Completed</text>
  </g>
  <line x1="60" y1="630" x2="540" y2="630" stroke="#E4E7EC"/>
  <text x="300" y="700" font-family="Arial" font-size="13" fill="#98A2B3" text-anchor="middle">هذا إيصال تجريبي لعرض الشكل فقط</text>
  <text x="300" y="726" font-family="Arial" font-size="13" fill="#98A2B3" text-anchor="middle">Demo receipt — not a real payment</text>
</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function demoOrders(){
  const t = (min) => new Date(Date.now() - min*60000).toISOString();
  return [
    { code:'MS-7K2QD', planId:'power-month', planName:'Muse Power', planDuration:'اشتراك ميوز · شهر', amount:1750, currency:'ج.م',
      name:'محمد سيد', phone:'01012345678', email:'mohamed.sayed@gmail.com', note:'محتاج التفعيل النهاردة لو ممكن',
      status:'pending', createdAt:t(12), updatedAt:t(12), history:[{status:'pending',at:t(12),note:'تم إنشاء الطلب'}], _receipt:demoReceipt('1,750','18/12/2026 04:31') },
    { code:'MS-4RB9X', planId:'max-month', planName:'Muse Maximum', planDuration:'اشتراك ميوز · شهر', amount:7500, currency:'ج.م',
      name:'سارة إبراهيم', phone:'01198765432', email:'sara.ibrahim@outlook.com', note:'',
      status:'paid', createdAt:t(95), updatedAt:t(40), history:[{status:'pending',at:t(95),note:'تم إنشاء الطلب'},{status:'paid',at:t(40),note:'تم تأكيد الدفع'}], _receipt:demoReceipt('7,500','18/12/2026 03:05') },
    { code:'MS-9WQ3M', planId:'power-quarter', planName:'Muse Power', planDuration:'اشتراك ميوز · ٣ شهور', amount:4750, currency:'ج.م',
      name:'أحمد عبد الرحمن', phone:'01234567890', email:'ahmed.abdo@gmail.com', note:'',
      status:'delivered', createdAt:t(600), updatedAt:t(180), deliveredEmail:'ahmed.abdo@gmail.com',
      history:[{status:'pending',at:t(600),note:'تم إنشاء الطلب'},{status:'paid',at:t(540),note:'تم تأكيد الدفع'},{status:'delivered',at:t(180),note:'تم التسليم على ahmed.abdo@gmail.com'}], _receipt:demoReceipt('4,750','17/12/2026 18:10') },
    { code:'MS-2HZ8L', planId:'power-month', planName:'Muse Power', planDuration:'اشتراك ميوز · شهر', amount:1750, currency:'ج.م',
      name:'نورهان مصطفى', phone:'01555667788', email:'nourhan.m@yahoo.com', note:'',
      status:'rejected', createdAt:t(1400), updatedAt:t(1300), rejectReason:'صورة الإيصال مش واضحة',
      history:[{status:'pending',at:t(1400),note:'تم إنشاء الطلب'},{status:'rejected',at:t(1300),note:'صورة الإيصال مش واضحة'}], _receipt:demoReceipt('1,750','17/12/2026 08:22') }
  ];
}

/* ================= التخزين المحلي (تجربة) ================= */
const K = { plans:'ms_plans', orders:'ms_orders', settings:'ms_settings', files:'ms_files', auth:'ms_auth', tracking:'ms_tracking' };
const readLS = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : clone(d); } catch(e){ return clone(d); } };
const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){ console.warn('LS full', e); } };

const localDriver = {
  async init(){
    if (!localStorage.getItem(K.plans)) writeLS(K.plans, DEFAULT_PLANS);
    if (!localStorage.getItem(K.settings)) writeLS(K.settings, DEFAULT_SETTINGS);
    if (!localStorage.getItem(K.orders)){
      const seed = demoOrders();
      const files = {};
      const orders = seed.map(o => { const { _receipt, ...rest } = o; files[rest.code] = _receipt; return rest; });
      writeLS(K.orders, orders);
      writeLS(K.files, files);
      const track = {};
      orders.forEach(o => { track[o.code] = trackDoc(o); });
      writeLS(K.tracking, track);
    }
  },
  async listPlans(){
    return readLS(K.plans, DEFAULT_PLANS).sort((a,b)=>(a.order||0)-(b.order||0));
  },
  async savePlan(plan){
    const plans = readLS(K.plans, DEFAULT_PLANS);
    const i = plans.findIndex(p => p.id === plan.id);
    if (i >= 0) plans[i] = { ...plans[i], ...plan }; else plans.push({ ...plan, order: plans.length+1 });
    writeLS(K.plans, plans);
    return plan;
  },
  async deletePlan(id){
    writeLS(K.plans, readLS(K.plans, DEFAULT_PLANS).filter(p => p.id !== id));
  },
  async getSettings(){ return { ...DEFAULT_SETTINGS, ...readLS(K.settings, {}) }; },
  async saveSettings(s){ const cur = await this.getSettings(); writeLS(K.settings, { ...cur, ...s }); },
  async createOrder(order, receiptDataUrl){
    const orders = readLS(K.orders, []);
    orders.unshift(order);
    writeLS(K.orders, orders);
    const files = readLS(K.files, {});
    files[order.code] = receiptDataUrl;
    writeLS(K.files, files);
    await this.syncTracking(order);
    return order;
  },
  async syncTracking(order){
    const track = readLS(K.tracking, {});
    track[order.code] = trackDoc(order);
    writeLS(K.tracking, track);
  },
  async getTracking(code){
    return readLS(K.tracking, {})[String(code||'').toUpperCase()] || null;
  },
  async listOrders(){ return readLS(K.orders, []); },
  async getReceipt(code){ return readLS(K.files, {})[code] || ''; },
  async updateOrder(code, patch){
    const orders = readLS(K.orders, []);
    const i = orders.findIndex(o => o.code === code);
    if (i < 0) return;
    orders[i] = { ...orders[i], ...patch, updatedAt: nowISO() };
    writeLS(K.orders, orders);
    return orders[i];
  },
  async login(email, pass){
    if (pass !== (CFG.demoAdminPass || 'demo1234')) throw new Error('كلمة السر غلط');
    sessionStorage.setItem(K.auth, '1');
    return { email: email || 'demo@local' };
  },
  async logout(){ sessionStorage.removeItem(K.auth); },
  async currentAdmin(){ return sessionStorage.getItem(K.auth) ? { email:'demo@local' } : null; },
  async resetPassword(){ throw new Error('وضع التجربة: كلمة السر هي demo1234'); }
};

/* ================= Firebase ================= */
let fb = null;
async function firebase(){
  if (fb) return fb;
  const [{ initializeApp }, fs, auth] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js')
  ]);
  const app = initializeApp(CFG.firebase);
  fb = { app, db: fs.getFirestore(app), auth: auth.getAuth(app), fs, authMod: auth };
  return fb;
}

const firebaseDriver = {
  async init(){ await firebase(); },
  async listPlans(){
    const { db, fs } = await firebase();
    const snap = await fs.getDocs(fs.query(fs.collection(db,'plans'), fs.orderBy('order','asc')));
    return snap.docs.map(d => ({ id:d.id, ...d.data() }));
  },
  async savePlan(plan){
    const { db, fs } = await firebase();
    const { id, ...data } = plan;
    await fs.setDoc(fs.doc(db,'plans',id), { ...data, updatedAt: nowISO() }, { merge:true });
    return plan;
  },
  async deletePlan(id){
    const { db, fs } = await firebase();
    await fs.deleteDoc(fs.doc(db,'plans',id));
  },
  async getSettings(){
    const { db, fs } = await firebase();
    const snap = await fs.getDoc(fs.doc(db,'settings','app'));
    return { ...DEFAULT_SETTINGS, ...(snap.exists() ? snap.data() : {}) };
  },
  async saveSettings(s){
    const { db, fs } = await firebase();
    await fs.setDoc(fs.doc(db,'settings','app'), { ...s, updatedAt: nowISO() }, { merge:true });
  },
  async createOrder(order, receiptDataUrl){
    const { db, fs } = await firebase();
    const { code, ...rest } = order;
    await fs.setDoc(fs.doc(db,'orders',code), { ...rest, code, createdAt: nowISO(), updatedAt: nowISO() });
    if (receiptDataUrl){
      await fs.setDoc(fs.doc(db,'orders',code,'files','receipt'), { dataUrl: receiptDataUrl, at: nowISO() });
    }
    await this.syncTracking({ ...order, code });
    return order;
  },
  async syncTracking(order){
    const { db, fs } = await firebase();
    await fs.setDoc(fs.doc(db,'tracking',order.code), trackDoc(order));
  },
  async getTracking(code){
    const { db, fs } = await firebase();
    const snap = await fs.getDoc(fs.doc(db,'tracking', String(code||'').toUpperCase()));
    return snap.exists() ? snap.data() : null;
  },
  async listOrders(){
    const { db, fs } = await firebase();
    const snap = await fs.getDocs(fs.query(fs.collection(db,'orders'), fs.orderBy('createdAt','desc'), fs.limit(300)));
    return snap.docs.map(d => ({ id:d.id, ...d.data() }));
  },
  async getReceipt(code){
    const { db, fs } = await firebase();
    const snap = await fs.getDoc(fs.doc(db,'orders',code,'files','receipt'));
    return snap.exists() ? (snap.data().dataUrl || '') : '';
  },
  async updateOrder(code, patch){
    const { db, fs } = await firebase();
    await fs.setDoc(fs.doc(db,'orders',code), { ...patch, updatedAt: nowISO() }, { merge:true });
    return { code, ...patch };
  },
  async login(email, pass){
    const { auth, authMod } = await firebase();
    const res = await authMod.signInWithEmailAndPassword(auth, email, pass);
    return { email: res.user.email };
  },
  async logout(){ const { auth, authMod } = await firebase(); await authMod.signOut(auth); },
  async resetPassword(email){
    const { auth, authMod } = await firebase();
    await authMod.sendPasswordResetEmail(auth, email);
  },
  async currentAdmin(){
    const { auth, authMod } = await firebase();
    if (auth.currentUser) return { email: auth.currentUser.email };
    return await new Promise((resolve) => {
      const unsub = authMod.onAuthStateChanged(auth, (u) => { unsub(); resolve(u ? { email: u.email } : null); });
    });
  }
};

export const DB = isDemo ? localDriver : firebaseDriver;
export const STORE_MODE = isDemo ? 'demo' : 'firebase';
