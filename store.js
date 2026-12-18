import { DB, fmtEGP, fmtDate, makeCode } from './data.js';

const $ = (s, r=document) => r.querySelector(s);
const el = (t, cls, html) => { const n = document.createElement(t); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };

let SETTINGS = null;
let PLANS = [];
let CURRENT = null;
let RECEIPT = '';
let busy = false;
let LAST = { code:'', phone:'' };
let BILLIONS = 2;

const CHECK = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#A78BFA" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';

function toast(msg){
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast._t); toast._t = setTimeout(()=>t.classList.remove('on'), 2200);
}

function show(view){
  ['home','order','done','track'].forEach(v => $('#view-'+v).classList.toggle('hidden', v !== view));
  window.scrollTo(0, 0);
}

async function boot(){
  try{
    await DB.init();
    SETTINGS = await DB.getSettings();
    PLANS = (await DB.listPlans()).filter(p => p.active !== false);
    applySettings();
    renderPlans();
  }catch(e){
    console.error(e);
    $('#plansList').innerHTML = '<div class="empty">تعذر تحميل الخطط. حاول تحدّث الصفحة.</div>';
  }
}

function applySettings(){
  document.title = SETTINGS.storeName || 'متجر الاشتراكات';
  $('#brandName').textContent = SETTINGS.storeName || 'متجر الاشتراكات';
  $('#brandSub').textContent = SETTINGS.storeSub || '';
  $('#footNote').textContent = SETTINGS.footNote || '';
  $('#payNote').textContent = SETTINGS.payNote || '';
  const num = String(SETTINGS.instinctNumber || '').replace(/\D/g,'');
  const btnI = $('#btnInstinct');
  if (btnI){
    if (num){
      btnI.href = 'https://wa.me/' + num;
      btnI.style.display = 'inline-flex';
    } else {
      btnI.style.display = 'none';
    }
  }
  const noteI = $('#instinctNote');
  if (noteI) noteI.textContent = SETTINGS.instinctNote || '';
}

function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function renderPlans(){
  const box = $('#plansList');
  box.innerHTML = '';
  if (!PLANS.length){ box.innerHTML = '<div class="empty">مفيش خطط متاحة دلوقتي.</div>'; return; }
  PLANS.forEach(p => {
    const card = el('div', 'plan' + (p.hot ? ' best' : ''));
    card.innerHTML = `
      <div class="plan-top">
        <div style="flex:1">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <h3 class="plan-name">${esc(p.name)}</h3>
            ${p.badge ? `<span class="plan-badge ${p.hot?'hot':''}">${esc(p.badge)}</span>` : ''}
          </div>
          <div class="plan-dur">${esc(p.subtitle || p.duration || '')}</div>
        </div>
      </div>
      <div class="plan-price">
        <span class="price-now">${fmtEGP(p.price)}</span>
        <span class="price-cur">${esc(SETTINGS.currency || 'ج.م')}</span>
        ${p.oldPrice && Number(p.oldPrice) > Number(p.price) ? `<span class="price-old">${fmtEGP(p.oldPrice)}</span>` : ''}
      </div>
      <ul class="plan-feats">
        ${(p.features||[]).map(f => `<li>${CHECK}<span>${esc(f)}</span></li>`).join('')}
      </ul>
      <div class="plan-cta">
        <span>اطلب الخطة</span>
        <span class="arrow">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#D9CDFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>
        </span>
      </div>`;
    card.addEventListener('click', () => openOrder(p));
    box.appendChild(card);
  });
}

const BASE_BILLIONS = 2, MAX_BILLIONS = 4, EXTRA_PER_BILLION = 10;
function baseBillions(){ return Number(SETTINGS.baseBillions) || BASE_BILLIONS; }
function maxBillions(){ return Math.min(Number(SETTINGS.maxBillions) || MAX_BILLIONS, MAX_BILLIONS); }
function extraPerBillion(){ return Number(SETTINGS.extraPerBillion) || EXTRA_PER_BILLION; }
function priceFor(b){
  const base = Number(CURRENT.price) || 0;
  return base + (Number(b) - baseBillions()) * extraPerBillion();
}

const AR_DIGITS = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
function arNum(n){ return String(n).split('').map(d => AR_DIGITS[Number(d)] ?? d).join(''); }

function renderTiers(){
  const box = $('#tiers');
  if (!box) return;
  box.innerHTML = '';
  for (let b = baseBillions(); b <= maxBillions(); b++){
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tier' + (b === BILLIONS ? ' active' : '');
    btn.dataset.b = String(b);
    btn.innerHTML = `<b>${arNum(b)}</b><span>مليار</span>`;
    btn.addEventListener('click', () => {
      BILLIONS = Math.min(b, MAX_BILLIONS);
      box.querySelectorAll('.tier').forEach(x => x.classList.toggle('active', Number(x.dataset.b) === b));
      updatePrice();
    });
    box.appendChild(btn);
  }
  const hint = $('#tierHint');
  if (hint) hint.textContent = `كل مليار زيادة بـ${fmtEGP(extraPerBillion())} جنيه. الحد الأقصى ${fmtEGP(maxBillions())} مليار.`;
}

function updatePrice(){
  const total = `${fmtEGP(priceFor(BILLIONS))} ${SETTINGS.currency || 'ج.م'}`;
  const sp = $('#sumPrice'); if (sp) sp.textContent = total;
  const pa = $('#payAmount'); if (pa) pa.textContent = total;
}

function openOrder(plan){
  CURRENT = plan; RECEIPT = '';
  $('#sumName').textContent = plan.name;
  $('#sumDur').textContent = plan.subtitle || plan.duration || '';
  BILLIONS = baseBillions();
  renderTiers();
  updatePrice();
  renderPayRows();
  resetUpload();
  $('#orderForm').reset();
  document.querySelectorAll('.field.invalid').forEach(f => f.classList.remove('invalid'));
  $('#receiptErr').style.display = 'none';
  show('order');
}

function renderPayRows(){
  const rows = $('#payRows');
  rows.innerHTML = '';
  const items = [];
  const addWa = () => {
    if (!SETTINGS.whatsapp) return;
    const wa = document.createElement('a');
    wa.href = 'https://wa.me/' + String(SETTINGS.whatsapp).replace(/\D/g,'');
    wa.target = '_blank';
    wa.rel = 'noopener';
    wa.className = 'btn soft';
    wa.style.marginTop = '12px';
    wa.textContent = 'ابعت الإيصال على واتساب';
    rows.appendChild(wa);
  };
  if (SETTINGS.instapay) items.push({ k:'إنستاباي', v: SETTINGS.instapay });
  if (SETTINGS.wallet) items.push({ k: SETTINGS.walletName ? `محفظة ${SETTINGS.walletName}` : 'محفظة إلكترونية', v: SETTINGS.wallet });
  if (!items.length){
    rows.innerHTML = '<div style="font-size:12.5px;color:#93A1B8;padding:8px 0;line-height:1.8">الدفع بيتم تحويل إنستاباي أو محفظة، وتفاصيل التحويل بتظهر هنا. لو محتاج مساعدة كلمنا على واتساب.</div>';
    addWa();
    return;
  }
  items.forEach(it => {
    const r = el('div','pay-row');
    r.innerHTML = `<span class="k">${esc(it.k)}</span>
      <span style="display:flex;align-items:center;gap:8px"><span class="v">${esc(it.v)}</span>
      <button type="button" class="copy">نسخ</button></span>`;
    r.querySelector('.copy').addEventListener('click', async (e) => {
      const b = e.currentTarget;
      try{ await navigator.clipboard.writeText(it.v); }catch(err){
        const ta = document.createElement('textarea'); ta.value = it.v; document.body.appendChild(ta); ta.select();
        try{ document.execCommand('copy'); }catch(e2){}
        ta.remove();
      }
      b.textContent = 'تم النسخ'; b.classList.add('done');
      setTimeout(()=>{ b.textContent = 'نسخ'; b.classList.remove('done'); }, 1600);
    });
    rows.appendChild(r);
  });
  addWa();
}

function resetUpload(){
  const box = $('#uploadBox');
  box.classList.remove('has');
  box.innerHTML = `<div class="up-ic">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#D9CDFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/></svg>
    </div>
    <div class="up-t">ارفع صورة الإيصال</div>
    <div class="up-s">من الكاميرا أو من المعرض</div>`;
  RECEIPT = '';
}

function compress(file, maxKB){
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxSide = 1500;
      let w = img.width, h = img.height;
      const scale = Math.min(1, maxSide / Math.max(w, h));
      w = Math.round(w * scale); h = Math.round(h * scale);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0,0,w,h);
      ctx.drawImage(img, 0, 0, w, h);
      let q = 0.82, out = c.toDataURL('image/jpeg', q);
      const limit = maxKB * 1024;
      while (out.length * 0.75 > limit && q > 0.35){ q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      if (out.length * 0.75 > limit){
        const c2 = document.createElement('canvas');
        c2.width = Math.round(w * 0.72); c2.height = Math.round(h * 0.72);
        c2.getContext('2d').drawImage(c, 0, 0, c2.width, c2.height);
        out = c2.toDataURL('image/jpeg', 0.6);
      }
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}

function markField(id, bad){ $(id).classList.toggle('invalid', !!bad); return !bad; }

function init(){
  $('#uploadBox').addEventListener('click', () => $('#receiptInput').click());
  $('#uploadBox').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') $('#receiptInput').click(); });

  $('#receiptInput').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try{
      const dataUrl = await compress(file, window.STORE_CONFIG.receiptMaxKB || 700);
      RECEIPT = dataUrl;
      const box = $('#uploadBox');
      box.classList.add('has');
      box.innerHTML = `<img src="${dataUrl}" alt="إيصال التحويل"><div class="change">اضغط لتغيير الصورة</div>`;
      $('#receiptErr').style.display = 'none';
    }catch(err){
      console.error(err);
      toast('تعذر قراءة الصورة، جرب صورة تانية');
    }
    e.target.value = '';
  });

  $('#orderForm').addEventListener('submit', submitOrder);
  $('#btnTrack').addEventListener('click', () => openTrack());
  $('#btnTrackNow').addEventListener('click', () => openTrack(LAST.code, LAST.phone));
  $('#btnTrackBack').addEventListener('click', () => show('home'));
  $('#trackForm').addEventListener('submit', submitTrack);
  $('#btnBack').addEventListener('click', () => show('home'));
  $('#btnHome').addEventListener('click', () => show('home'));
  $('#btnNewOrder').addEventListener('click', () => show('home'));
}

async function submitOrder(e){
  e.preventDefault();
  if (busy) return;
  const name = $('#inName').value.trim();
  const phone = $('#inPhone').value.replace(/[\s-]/g,'').trim();
  const email = $('#inEmail').value.trim();
  const note = $('#inNote').value.trim();

  let ok = true;
  ok = markField('#f-name', name.length < 3) && ok;
  ok = markField('#f-phone', !/^01[0125]\d{8}$/.test(phone)) && ok;
  ok = markField('#f-email', !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) && ok;
  const noReceipt = !RECEIPT;
  $('#receiptErr').style.display = noReceipt ? 'block' : 'none';
  ok = ok && !noReceipt;
  if (!ok){
    const firstBad = document.querySelector('.field.invalid') || (noReceipt ? $('#uploadBox') : null);
    if (firstBad) firstBad.scrollIntoView({ behavior:'smooth', block:'center' });
    return;
  }

  busy = true;
  const btn = $('#btnSubmit');
  const old = btn.innerHTML;
  btn.innerHTML = '<span class="spinner"></span>';
  btn.disabled = true;

  const order = {
    code: makeCode(),
    planId: CURRENT.id,
    planName: CURRENT.name,
    planDuration: `${arNum(BILLIONS)} مليار توكن`,
    billions: BILLIONS,
    amount: priceFor(BILLIONS),
    currency: SETTINGS.currency || 'ج.م',
    name, phone, email, note,
    status: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    history: [{ status:'pending', at: new Date().toISOString(), note:'تم إنشاء الطلب' }]
  };

  try{
    await DB.createOrder(order, RECEIPT);
    $('#doneCode').textContent = order.code;
    const wa = (SETTINGS.whatsapp || '').replace(/\D/g,'');
    const btnWa = $('#btnWhats');
    if (wa){
      const txt = `طلب جديد ${order.code}\nالخطة: ${order.planName} (${order.planDuration})\nالمبلغ: ${order.amount} ${order.currency}\nالاسم: ${name}\nالإيميل: ${email}`;
      btnWa.href = `https://wa.me/${wa}?text=${encodeURIComponent(txt)}`;
      btnWa.style.display = 'inline-flex';
    } else {
      btnWa.style.display = 'none';
    }
    LAST = { code: order.code, phone: order.phone };
    show('done');
  }catch(err){
    console.error(err);
    toast('حصلت مشكلة في إرسال الطلب، جرب تاني');
  }finally{
    busy = false;
    btn.innerHTML = old;
    btn.disabled = false;
  }
}

init();
boot();

/* ---------------- تتبع الطلب ---------------- */
const TRACK_TEXT = {
  pending:   { t:'طلبك وصل', d:'طلبك تحت التجهيز. هنراجع الإيصال ونتواصل معاك على واتساب.', cls:'pending' },
  paid:      { t:'تم تأكيد الدفع', d:'الطلب تحت التجهيز، وهنكلمك على واتساب لتأكيد تفاصيل التسليم.', cls:'paid' },
  delivered: { t:'تم التسليم', d:'تم تسليم طلبك. أي مشكلة كلمنا على واتساب.', cls:'delivered' },
  rejected:  { t:'الطلب محتاج مراجعة', d:'في حاجة في الطلب محتاجة توضيح. كلمنا على واتساب برقم الطلب.', cls:'rejected' }
};

function openTrack(code, phone){
  $('#trackErr').style.display = 'none';
  $('#trackResult').innerHTML = '';
  $('#tkCode').value = code || '';
  $('#tkPhone').value = phone || '';
  show('track');
}

async function submitTrack(e){
  e.preventDefault();
  const code = $('#tkCode').value.trim().toUpperCase();
  const phone = $('#tkPhone').value.replace(/[\s-]/g,'').trim();
  const err = $('#trackErr');
  err.style.display = 'none';
  if (!code || phone.length < 6){ err.textContent = 'اكتب كود الطلب ورقم الموبايل صح.'; err.style.display='block'; return; }
  const btn = $('#btnTrackSubmit'); const old = btn.textContent;
  btn.disabled = true; btn.textContent = 'بندور…';
  try{
    const t = await DB.getTracking(code);
    const ok = t && String(t.phoneTail || '') === phone.slice(-4);
    if (!ok){
      $('#trackResult').innerHTML = '<div class="card" style="text-align:center;color:#93A1B8;font-size:13px;line-height:1.9">مفيش طلب بالكود والرقم دول. راجع الكود أو كلمنا على واتساب.</div>';
    } else {
      const st = TRACK_TEXT[t.status] || TRACK_TEXT.pending;
      const steps = ['pending','paid','delivered'];
      const idx = t.status === 'rejected' ? -1 : steps.indexOf(t.status);
      $('#trackResult').innerHTML = `
        <div class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px">
            <div>
              <div style="font-weight:900;font-size:16px">${esc(t.planName)}</div>
              <div style="font-size:12px;color:#93A1B8;margin-top:2px">${esc(t.planDuration||'')} · ${fmtEGP(t.amount)} ${esc(t.currency||'ج.م')}</div>
            </div>
            <span class="status ${st.cls}">${st.t}</span>
          </div>
          <div style="font-size:12.5px;color:#C7D2E5;line-height:1.9">${st.d}</div>
          ${idx >= 0 ? `<div style="display:flex;gap:6px;margin:14px 0 4px">
            ${steps.map((k,i) => `<div style="flex:1;height:5px;border-radius:99px;background:${i<=idx?'#A78BFA':'#243049'}"></div>`).join('')}
          </div>
          <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#6B7A93">
            <span>الطلب</span><span>الدفع</span><span>التسليم</span>
          </div>` : ''}
          <div class="kv" style="margin-top:14px"><span class="k">كود الطلب</span><span class="v">${esc(t.code)}</span></div>
          <div class="kv"><span class="k">الإيميل</span><span class="v">${esc(t.emailMasked||'')}</span></div>
          <div class="kv"><span class="k">آخر تحديث</span><span class="v">${fmtDate(t.updatedAt)}</span></div>
        </div>`;
    }
  }catch(ex){
    console.error(ex);
    err.textContent = 'حصلت مشكلة، جرب تاني.'; err.style.display = 'block';
  }finally{
    btn.disabled = false; btn.textContent = old;
  }
}
