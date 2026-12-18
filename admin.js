import { DB, STORE_MODE, STATUS, DEFAULT_PLANS, fmtEGP, fmtDate } from './data.js';

const $ = (s, r=document) => r.querySelector(s);
const el = (t, cls, html) => { const n = document.createElement(t); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

let ORDERS = [];
let PLANS = [];
let SETTINGS = {};
let FILTER = 'all';
let QUERY = '';
let receiptCache = {};

function toast(msg){
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast._t); toast._t = setTimeout(()=>t.classList.remove('on'), 2000);
}

/* ---------------- الدخول ---------------- */
async function boot(){
  $('#admMode').textContent = STORE_MODE === 'demo' ? 'وضع تجربة محلي' : 'Firebase';
  if (STORE_MODE === 'demo'){
    $('#loginSub').textContent = 'وضع التجربة: اكتب أي إيميل وكلمة السر demo1234';
    $('#admEmail').value = 'owner@local';
  }
  const user = await DB.currentAdmin();
  if (user) enterPanel(); else showLogin();
}

function showLogin(){
  $('#loginView').classList.remove('hidden');
  $('#panelView').classList.add('hidden');
}

async function enterPanel(){
  $('#loginView').classList.add('hidden');
  $('#panelView').classList.remove('hidden');
  await loadAll();
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('#admEmail').value.trim();
  const pass = $('#admPass').value;
  const err = $('#loginErr');
  err.style.display = 'none';
  const btn = $('#btnLogin'); const old = btn.textContent;
  btn.disabled = true; btn.textContent = 'جاري الدخول…';
  try{
    await DB.login(email, pass);
    await enterPanel();
  }catch(ex){
    console.error(ex);
    err.textContent = 'بيانات الدخول غلط.';
    err.style.display = 'block';
  }finally{ btn.disabled = false; btn.textContent = old; }
});

$('#btnForgot').addEventListener('click', async () => {
  const email = $('#admEmail').value.trim();
  if (!email){ toast('اكتب الإيميل الأول'); return; }
  try{
    await DB.resetPassword(email);
    toast('بعتنالك لينك تغيير كلمة السر على الإيميل');
  }catch(e){
    console.error(e);
    toast(STORE_MODE === 'demo' ? 'وضع التجربة: كلمة السر demo1234' : 'تعذر إرسال اللينك');
  }
});

$('#btnLogout').addEventListener('click', async () => { await DB.logout(); showLogin(); });
$('#btnRefresh').addEventListener('click', async () => { await loadAll(); toast('تم التحديث'); });

/* ---------------- تحميل ---------------- */
async function loadAll(){
  try{
    SETTINGS = await DB.getSettings();
    PLANS = await DB.listPlans();
    ORDERS = await DB.listOrders();
  }catch(e){ console.error(e); toast('تعذر تحميل البيانات'); }
  $('#admStoreName').textContent = SETTINGS.storeName || 'لوحة الطلبات';
  renderChips();
  renderOrders();
  renderPlansAdmin();
  fillSettings();
}

function renderChips(){
  const counts = { all: ORDERS.length };
  Object.keys(STATUS).forEach(k => counts[k] = ORDERS.filter(o => o.status === k).length);
  const chips = $('#statusChips');
  chips.innerHTML = '';
  const defs = [['all','الكل'], ...Object.values(STATUS).map(s => [s.key, s.label])];
  defs.forEach(([k, label]) => {
    const c = el('button', 'chip' + (FILTER === k ? ' active' : ''), `${label} <span class="c">${counts[k]||0}</span>`);
    c.addEventListener('click', () => { FILTER = k; renderChips(); renderOrders(); });
    chips.appendChild(c);
  });
}

function renderOrders(){
  const box = $('#ordersList');
  let list = ORDERS.slice();
  if (FILTER !== 'all') list = list.filter(o => o.status === FILTER);
  if (QUERY){
    const q = QUERY.toLowerCase();
    list = list.filter(o => [o.code,o.name,o.phone,o.email,o.planName].join(' ').toLowerCase().includes(q));
  }
  box.innerHTML = '';
  if (!list.length){
    box.innerHTML = '<div class="empty">مفيش طلبات في القسم ده.</div>';
    return;
  }
  list.forEach(o => {
    const st = STATUS[o.status] || STATUS.pending;
    const card = el('div', 'order');
    card.innerHTML = `
      <div class="row1">
        <div>
          <div class="who">${esc(o.name)} <span style="color:#5C6B85;font-weight:600;font-size:11.5px">· ${esc(o.code)}</span></div>
          <div class="meta">${esc(o.phone)}</div>
        </div>
        <div style="text-align:left">
          <div class="amt">${fmtEGP(o.amount)} ${esc(o.currency||'ج.م')}</div>
          <div style="margin-top:6px"><span class="status ${st.cls}">${st.label}</span></div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;gap:8px;margin-top:9px;font-size:11.5px;color:#93A1B8">
        <span>${esc(o.planName)}${o.billions ? ' · ' + esc(String(o.billions)) + ' مليار' : ''}${o.planDuration ? ' · ' + esc(o.planDuration) : ''}</span>
        <span>${fmtDate(o.createdAt)}</span>
      </div>`;
    card.addEventListener('click', () => openOrder(o));
    box.appendChild(card);
  });
}

$('#searchBox').addEventListener('input', (e) => { QUERY = e.target.value.trim(); renderOrders(); });

/* ---------------- شيت الطلب ---------------- */
function openSheet(html){
  $('#sheetBody').innerHTML = html;
  $('#sheet').classList.add('on');
  $('#sheetBack').classList.add('on');
}
function closeSheet(){
  $('#sheet').classList.remove('on');
  $('#sheetBack').classList.remove('on');
}
$('#sheetBack').addEventListener('click', closeSheet);

async function openOrder(o){
  const st = STATUS[o.status] || STATUS.pending;
  openSheet(`
    <h2>${esc(o.name)}</h2>
    <div style="font-size:12px;color:#93A1B8;margin-bottom:12px">${esc(o.code)} · ${st.label}</div>
    <div class="kv"><span class="k">الخطة</span><span class="v rtl">${esc(o.planName)} — ${esc(o.planDuration||'')}</span></div>
    ${o.billions ? `<div class="kv"><span class="k">عدد المليارات</span><span class="v rtl">${esc(String(o.billions))} مليار توكن</span></div>` : ''}
    <div class="kv"><span class="k">المبلغ</span><span class="v">${fmtEGP(o.amount)} ${esc(o.currency||'ج.م')}</span></div>
    <div class="kv"><span class="k">الموبايل</span><span class="v"><a href="tel:${esc(o.phone)}" style="color:#67E8F9">${esc(o.phone)}</a></span></div>
    <div class="kv"><span class="k">إيميل العميل</span><span class="v">${esc(o.email)}</span></div>
    ${o.note ? `<div class="kv"><span class="k">ملاحظات</span><span class="v rtl">${esc(o.note)}</span></div>` : ''}
    ${o.deliveryMethod ? `<div class="kv"><span class="k">طريقة التسليم</span><span class="v rtl">${o.deliveryMethod === 'ready' ? 'حساب جاهز' : 'على إيميل العميل'}</span></div>` : ''}
    ${o.deliveryNote ? `<div class="kv"><span class="k">تفاصيل التسليم</span><span class="v rtl">${esc(o.deliveryNote)}</span></div>` : ''}
    ${o.deliveredEmail ? `<div class="kv"><span class="k">الإيميل المسلَّم</span><span class="v">${esc(o.deliveredEmail)}</span></div>` : ''}
    ${o.rejectReason ? `<div class="kv"><span class="k">سبب الرفض</span><span class="v rtl">${esc(o.rejectReason)}</span></div>` : ''}
    <div class="kv"><span class="k">وقت الطلب</span><span class="v rtl">${fmtDate(o.createdAt)}</span></div>

    <div style="margin-top:14px;font-size:13px;font-weight:800">إيصال التحويل</div>
    <div id="receiptBox"><div class="empty" style="padding:18px"><span class="spinner"></span></div></div>

    <div style="margin-top:16px;font-size:13px;font-weight:800">طريقة التسليم</div>
    <div class="field" style="margin-top:8px;margin-bottom:8px">
      <select id="dmMethod">
        <option value="">— لسه متحددتش —</option>
        <option value="email">على إيميل العميل</option>
        <option value="ready">حساب جاهز</option>
      </select>
    </div>
    <div class="field" style="margin-bottom:8px">
      <input id="dmNote" type="text" placeholder="تفاصيل التسليم (إيميل التسليم أو بيانات الحساب)">
    </div>
    <button class="btn soft sm" id="dmSave" type="button" style="width:auto">حفظ طريقة التسليم</button>

    <div style="margin-top:16px;font-size:13px;font-weight:800">الإجراءات</div>
    <div id="actions" style="display:flex;flex-direction:column;gap:8px;margin-top:8px"></div>

    <div style="margin-top:16px;font-size:13px;font-weight:800">سجل الطلب</div>
    <ul class="timeline">
      ${(o.history||[]).map(h => `<li><b>${(STATUS[h.status]||{}).label || h.status}</b><span>${fmtDate(h.at)}</span>${h.note?`<span>— ${esc(h.note)}</span>`:''}</li>`).join('')}
    </ul>
    <button class="btn ghost" style="margin-top:14px" onclick="document.getElementById('sheetBack').click()">إغلاق</button>
  `);

  renderActions(o);

  const dmSel = $('#dmMethod'), dmNote = $('#dmNote');
  if (dmSel){ dmSel.value = o.deliveryMethod || ''; dmNote.value = o.deliveryNote || ''; }
  const dmSave = $('#dmSave');
  if (dmSave){
    dmSave.addEventListener('click', async () => {
      const method = dmSel.value;
      const note = dmNote.value.trim();
      const history = [...(o.history||[]), { status:o.status, at:new Date().toISOString(), note:`طريقة التسليم: ${method === 'ready' ? 'حساب جاهز' : method === 'email' ? 'إيميل العميل' : 'غير محددة'}${note ? ' — ' + note : ''}` }];
      try{
        await DB.updateOrder(o.code, { deliveryMethod: method, deliveryNote: note, history });
        o.deliveryMethod = method; o.deliveryNote = note; o.history = history;
        toast('تم حفظ طريقة التسليم');
        openOrder(o);
      }catch(e){ console.error(e); toast('تعذر الحفظ'); }
    });
  }

  const box = $('#receiptBox');
  try{
    const src = receiptCache[o.code] || await DB.getReceipt(o.code);
    receiptCache[o.code] = src;
    box.innerHTML = src
      ? `<img class="receipt-img" src="${src}" alt="إيصال ${esc(o.code)}">`
      : '<div class="empty" style="padding:14px">مفيش صورة إيصال مرفوعة.</div>';
  }catch(e){
    console.error(e);
    box.innerHTML = '<div class="empty" style="padding:14px">تعذر تحميل صورة الإيصال.</div>';
  }
}

function renderActions(o){
  const box = $('#actions');
  box.innerHTML = '';
  const add = (label, cls, fn) => {
    const b = el('button', 'btn ' + cls, label);
    b.type = 'button';
    b.addEventListener('click', fn);
    box.appendChild(b);
    return b;
  };

  if (o.status === 'pending'){
    add('تأكيد الدفع', 'good', () => setStatus(o, 'paid', 'تم تأكيد الدفع'));
    add('رفض الطلب', 'bad', () => rejectOrder(o));
  }
  if (o.status === 'paid'){
    if (!o.deliveryMethod){
      const note = el('div', '', '<div style="font-size:11.5px;color:#FCD34D;background:rgba(251,191,36,.1);border:1px solid rgba(251,191,36,.3);border-radius:12px;padding:9px 11px;line-height:1.7">سجّل «طريقة التسليم» الأول، وبعدها تقدر تحوّل الطلب لـ«تم التسليم».</div>');
      box.appendChild(note);
    }
    add('تم التسليم', '', () => deliverOrder(o));
    add('رجوع لمنتظر الدفع', 'ghost', () => setStatus(o, 'pending', 'تم الرجوع لحالة منتظر الدفع'));
  }
  if (o.status === 'delivered'){
    add('فتح واتساب العميل', 'soft', () => window.open('https://wa.me/' + (o.phone||'').replace(/\D/g,''), '_blank'));
    add('رجوع لمدفوع', 'ghost', () => setStatus(o, 'paid', 'تم الرجوع لحالة مدفوع'));
  }
  if (o.status === 'rejected'){
    add('إرجاع لمنتظر الدفع', 'ghost', () => setStatus(o, 'pending', 'تم إرجاع الطلب'));
  }
}

async function setStatus(o, status, note){
  try{
    const history = [...(o.history||[]), { status, at: new Date().toISOString(), note }];
    await DB.updateOrder(o.code, { status, history });
    o.status = status; o.history = history; o.updatedAt = new Date().toISOString();
    await DB.syncTracking(o);
    toast('تم التحديث');
    renderChips(); renderOrders(); openOrder(o);
  }catch(e){ console.error(e); toast('تعذر حفظ التحديث'); }
}

function deliverOrder(o){
  if (!o.deliveryMethod){
    toast('لازم تحدد طريقة التسليم الأول');
    const sel = document.getElementById('dmMethod');
    if (sel){ sel.focus(); sel.scrollIntoView({ behavior:'smooth', block:'center' }); }
    return;
  }
  const body = $('#actions');
  body.innerHTML = `
    <div class="field" style="margin:0">
      <label>الإيميل اللي اتسلّم عليه</label>
      <input id="dEmail" type="email" dir="ltr" value="${esc(o.deliveredEmail || o.email)}">
      <div class="hint">سجّل الإيميل اللي فعلاً اتفعّل عليه الاشتراك.</div>
    </div>
    <button class="btn good" id="dOk" type="button">تأكيد التسليم</button>
    <button class="btn ghost" id="dCancel" type="button">إلغاء</button>`;
  $('#dCancel').addEventListener('click', () => renderActions(o));
  $('#dOk').addEventListener('click', async () => {
    const email = $('#dEmail').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { toast('اكتب إيميل صحيح'); return; }
    const history = [...(o.history||[]), { status:'delivered', at:new Date().toISOString(), note:'تم التسليم على ' + email }];
    try{
      await DB.updateOrder(o.code, { status:'delivered', deliveredEmail: email, history });
      o.status = 'delivered'; o.deliveredEmail = email; o.history = history; o.updatedAt = new Date().toISOString();
      await DB.syncTracking(o);
      toast('تم تسجيل التسليم');
      renderChips(); renderOrders(); openOrder(o);
    }catch(e){ console.error(e); toast('تعذر حفظ التسليم'); }
  });
}

function rejectOrder(o){
  const body = $('#actions');
  body.innerHTML = `
    <div class="field" style="margin:0">
      <label>سبب الرفض</label>
      <input id="rReason" type="text" placeholder="مثال: مفيش إيصال واضح / المبلغ مش مطابق">
    </div>
    <button class="btn bad" id="rOk" type="button">تأكيد الرفض</button>
    <button class="btn ghost" id="rCancel" type="button">إلغاء</button>`;
  $('#rCancel').addEventListener('click', () => renderActions(o));
  $('#rOk').addEventListener('click', async () => {
    const reason = $('#rReason').value.trim();
    const history = [...(o.history||[]), { status:'rejected', at:new Date().toISOString(), note: reason || 'تم الرفض' }];
    try{
      await DB.updateOrder(o.code, { status:'rejected', rejectReason: reason, history });
      o.status = 'rejected'; o.rejectReason = reason; o.history = history; o.updatedAt = new Date().toISOString();
      await DB.syncTracking(o);
      toast('تم رفض الطلب');
      renderChips(); renderOrders(); openOrder(o);
    }catch(e){ console.error(e); toast('تعذر حفظ الرفض'); }
  });
}

/* ---------------- الخطط ---------------- */
function renderPlansAdmin(){
  const box = $('#plansAdmin');
  box.innerHTML = '';
  $('#draftBanner').classList.toggle('hidden', !SETTINGS.pricesDraft);
  if (!PLANS.length){
    box.innerHTML = '<div class="empty">مفيش خطط لسه. ابدأ بالخطط الافتراضية وعدّلها بعدين.</div>';
    const seed = el('button', 'btn soft', 'إضافة الخطط الافتراضية');
    seed.type = 'button';
    seed.addEventListener('click', async () => {
      try{
        for (const pl of DEFAULT_PLANS) await DB.savePlan(pl);
        PLANS = await DB.listPlans();
        renderPlansAdmin();
        toast('تمت إضافة الخطط — عدّل الأسعار');
      }catch(e){ console.error(e); toast('تعذر إضافة الخطط'); }
    });
    box.appendChild(seed);
    return;
  }
  PLANS.slice().sort((a,b)=>(a.order||0)-(b.order||0)).forEach(p => {
    const row = el('div', 'plan-row' + (p.active === false ? ' off' : ''));
    row.innerHTML = `
      <div style="min-width:0">
        <div class="n">${esc(p.name)} ${p.active === false ? '<span style="font-size:10.5px;color:#FCA5A5">(مخفية)</span>' : ''}</div>
        <div class="s">${esc(p.subtitle||'')}</div>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <div class="p">${fmtEGP(p.price)} ${esc(SETTINGS.currency||'ج.م')}</div>
        <button class="copy" type="button">تعديل</button>
      </div>`;
    row.querySelector('.copy').addEventListener('click', () => editPlan(p));
    box.appendChild(row);
  });
}

function editPlan(p){
  const isNew = !p;
  const plan = p || { id:'plan-' + Date.now().toString(36), name:'', subtitle:'', duration:'', price:0, oldPrice:0, badge:'', hot:false, features:[], active:true, order: PLANS.length + 1 };
  openSheet(`
    <h2>${isNew ? 'خطة جديدة' : 'تعديل الخطة'}</h2>
    <div class="field"><label>اسم الخطة</label><input id="pName" type="text" value="${esc(plan.name)}"></div>
    <div class="field"><label>سطر تحت الاسم</label><input id="pSub" type="text" value="${esc(plan.subtitle||'')}"></div>
    <div style="display:flex;gap:10px">
      <div class="field" style="flex:1"><label>السعر</label><input id="pPrice" type="number" inputmode="numeric" value="${Number(plan.price)||0}"></div>
      <div class="field" style="flex:1"><label>السعر قبل الخصم</label><input id="pOld" type="number" inputmode="numeric" value="${Number(plan.oldPrice)||0}"></div>
    </div>
    <div class="field"><label>شارة (اختياري)</label><input id="pBadge" type="text" value="${esc(plan.badge||'')}" placeholder="الأكثر طلبًا"></div>
    <div class="field"><label>المزايا (كل ميزة في سطر)</label><textarea id="pFeats">${esc((plan.features||[]).join('\n'))}</textarea></div>
    <div class="field" style="display:flex;align-items:center;gap:10px">
      <input id="pHot" type="checkbox" style="width:20px;height:20px" ${plan.hot?'checked':''}>
      <label for="pHot" style="margin:0">إبراز الخطة (الأكثر طلبًا)</label>
    </div>
    <div class="field" style="display:flex;align-items:center;gap:10px">
      <input id="pActive" type="checkbox" style="width:20px;height:20px" ${plan.active !== false ?'checked':''}>
      <label for="pActive" style="margin:0">ظاهرة في المتجر</label>
    </div>
    <button class="btn" id="pSave" type="button">حفظ</button>
    ${isNew ? '' : '<button class="btn bad" id="pDel" type="button" style="margin-top:8px">حذف الخطة</button>'}
    <button class="btn ghost" id="pCancel" type="button" style="margin-top:8px">إلغاء</button>
  `);
  $('#pCancel').addEventListener('click', closeSheet);
  $('#pSave').addEventListener('click', async () => {
    const data = {
      ...plan,
      name: $('#pName').value.trim(),
      subtitle: $('#pSub').value.trim(),
      duration: '',
      price: Number($('#pPrice').value) || 0,
      oldPrice: Number($('#pOld').value) || 0,
      badge: $('#pBadge').value.trim(),
      features: $('#pFeats').value.split('\n').map(s => s.trim()).filter(Boolean),
      hot: $('#pHot').checked,
      active: $('#pActive').checked
    };
    if (!data.name){ toast('اكتب اسم الخطة'); return; }
    try{
      await DB.savePlan(data);
      PLANS = await DB.listPlans();
      SETTINGS.pricesDraft = false;
      await DB.saveSettings({ pricesDraft:false });
      $('#draftBanner').classList.add('hidden');
      renderPlansAdmin(); closeSheet(); toast('تم حفظ الخطة');
    }catch(e){ console.error(e); toast('تعذر حفظ الخطة'); }
  });
  if (!isNew){
    $('#pDel').addEventListener('click', async () => {
      if (!confirm('حذف الخطة؟')) return;
      try{ await DB.deletePlan(plan.id); PLANS = await DB.listPlans(); renderPlansAdmin(); closeSheet(); toast('تم الحذف'); }
      catch(e){ console.error(e); toast('تعذر الحذف'); }
    });
  }
}

$('#btnAddPlan').addEventListener('click', () => editPlan(null));

/* ---------------- الإعدادات ---------------- */
function fillSettings(){
  $('#sName').value = SETTINGS.storeName || '';
  $('#sSub').value = SETTINGS.storeSub || '';
  $('#sCurrency').value = SETTINGS.currency || 'ج.م';
  $('#sInstapay').value = SETTINGS.instapay || '';
  $('#sWallet').value = SETTINGS.wallet || '';
  $('#sWalletName').value = SETTINGS.walletName || '';
  $('#sWhatsapp').value = SETTINGS.whatsapp || '';
  $('#sInstinct').value = SETTINGS.instinctNumber || '';
  $('#sInstinctNote').value = SETTINGS.instinctNote || '';
  $('#sPayNote').value = SETTINGS.payNote || '';
  $('#sFootNote').value = SETTINGS.footNote || '';
}

$('#settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const s = {
    storeName: $('#sName').value.trim(),
    storeSub: $('#sSub').value.trim(),
    currency: $('#sCurrency').value.trim() || 'ج.م',
    instapay: $('#sInstapay').value.trim(),
    wallet: $('#sWallet').value.trim(),
    walletName: $('#sWalletName').value.trim(),
    whatsapp: $('#sWhatsapp').value.replace(/[^\d]/g,''),
    instinctNumber: $('#sInstinct').value.replace(/[^\d]/g,''),
    instinctNote: $('#sInstinctNote').value.trim(),
    payNote: $('#sPayNote').value.trim(),
    footNote: $('#sFootNote').value.trim()
  };
  try{
    await DB.saveSettings(s);
    SETTINGS = { ...SETTINGS, ...s };
    $('#admStoreName').textContent = s.storeName || 'لوحة الطلبات';
    toast('تم حفظ الإعدادات');
  }catch(e){ console.error(e); toast('تعذر الحفظ'); }
});

/* ---------------- التابات ---------------- */
document.querySelectorAll('.tab').forEach(t => {
  t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    ['orders','plans','settings'].forEach(k => $('#tab-'+k).classList.toggle('hidden', k !== t.dataset.tab));
  });
});

/* ---------------- تنبيه بالطلبات الجديدة واللوحة مفتوحة ---------------- */
setInterval(async () => {
  if (document.hidden || $('#panelView').classList.contains('hidden')) return;
  try{
    const fresh = await DB.listOrders();
    const known = new Set(ORDERS.map(o => o.code));
    const added = fresh.filter(o => !known.has(o.code));
    if (added.length){
      ORDERS = fresh;
      renderChips(); renderOrders();
      toast(`وصل ${added.length} طلب جديد`);
    }
  }catch(e){ /* تجاهل */ }
}, 60000);

boot();
