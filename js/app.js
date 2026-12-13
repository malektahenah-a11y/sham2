/* الاتصال بالبيانات + الترويسة والتذييل + أدوات مشتركة */
(function () {
  'use strict';
  const C = window.ShamCore;
  const DB_KEY = 'sham_db_v1';
  const SESSION_KEY = 'sham_session';
  const WHATSAPP = 'https://wa.me/962799865676';

  /* ---------- التخزين ---------- */
  const mem = {};
  const store = (kind) => ({
    get(k) { try { return window[kind].getItem(k); } catch (e) { return mem[kind + k] || null; } },
    set(k, v) { try { window[kind].setItem(k, v); } catch (e) { mem[kind + k] = v; } },
    del(k) { try { window[kind].removeItem(k); } catch (e) { delete mem[kind + k]; } }
  });
  const local = store('localStorage');
  const session = store('sessionStorage');

  /* ---------- الوضع: خادم حقيقي أو تجريبي ---------- */
  let modePromise;
  const mode = () => modePromise || (modePromise = fetch('api/ping', { cache: 'no-store' })
    .then((r) => {
      if (r.status >= 500) return 'server';
      return r.ok ? r.json().then((j) => (j && j.sham ? 'server' : 'demo')) : 'demo';
    })
    .catch(() => 'demo'));

  const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  const sha = async (salt, pw) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pw)));
  const env = {
    async hash(pw) {
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      return salt + '$' + await sha(salt, pw);
    },
    async verify(pw, stored) {
      const [salt, h] = String(stored).split('$');
      return (await sha(salt, pw)) === h;
    }
  };

  function demoDb() {
    try {
      const db = JSON.parse(local.get(DB_KEY));
      if (db && db.users) return db;
    } catch (e) { /* بيانات تالفة: نبدأ من جديد */ }
    const db = C.emptyDb();
    [['إعلان', 'فتح باب التسجيل في الحصة التجريبية', 'احجز حصتك التجريبية المجانية عبر واتساب.', '2026-12-10'],
     ['فعالية', 'مجلس مراجعة أسبوعي', 'لقاء لمراجعة المحفوظ مع المعلمين.', '2026-12-05'],
     ['إنجاز', 'ختام مستوى القاعدة النورانية', 'مثال على خبر إنجاز تنشره الإدارة.', '2026-11-28']]
      .forEach(([type, title, body, date]) => db.posts.push({ id: db.seq++, type, title, body, date, sample: true }));
    local.set(DB_KEY, JSON.stringify(db));
    return db;
  }

  async function call(action, params) {
    if ((await mode()) === 'server') {
      let res, json;
      try {
        res = await fetch('api/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params || {}) });
        json = await res.json();
      } catch (e) { throw new Error('تعذّر الاتصال بالخادم. حاول مرة أخرى.'); }
      if (!res.ok) throw new Error(json.error || 'حدث خطأ في الخادم.');
      return json;
    }
    const db = demoDb();
    const result = await C.run(db, action, params, Number(session.get(SESSION_KEY)), env);
    if (!C.READ_ONLY.includes(action)) local.set(DB_KEY, JSON.stringify(db));
    if (result.userId) session.set(SESSION_KEY, String(result.userId));
    return result;
  }

  async function logout() {
    if ((await mode()) === 'server') await fetch('api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {});
    session.del(SESSION_KEY);
    location.href = 'login.html';
  }

  /* ---------- أدوات الواجهة ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (d) => {
    if (!d) return '—';
    const x = new Date(d.length === 10 ? d + 'T12:00' : d);
    const o = { day: 'numeric', month: 'long', year: 'numeric' };
    if (d.length > 10) Object.assign(o, { hour: 'numeric', minute: '2-digit' });
    return new Intl.DateTimeFormat('ar-u-nu-latn', o).format(x);
  };
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const options = (list, selected) => list.map((v) => '<option' + (v === selected ? ' selected' : '') + '>' + esc(v) + '</option>').join('');
  const empty = (m) => '<p class="empty">' + esc(m) + '</p>';
  const postCard = (p) => '<article class="post"><div class="post-meta"><span class="tag">' + esc(p.type) + '</span>' +
    (p.sample ? '<span class="tag tag-sample">مثال</span>' : '') + '<time>' + fmtDate(p.date) + '</time></div><h3>' +
    esc(p.title) + '</h3><p>' + esc(p.body) + '</p></article>';

  function toast(msg, isError) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.toggle('error', !!isError);
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { t.hidden = true; }, 4500);
  }

  /* نموذج: يمنع الإرسال المزدوج ويعرض الخطأ */
  function onSubmit(form, fn) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      try { await fn(Object.fromEntries(new FormData(form))); }
      catch (err) { toast(err.message, true); }
      finally { btn.disabled = false; }
    });
  }

  /* زر يحتاج ضغطتين للتأكيد */
  function confirmClick(btn) {
    if (btn.dataset.armed) return true;
    const old = btn.textContent;
    btn.dataset.armed = '1';
    btn.textContent = 'اضغط للتأكيد';
    setTimeout(() => { delete btn.dataset.armed; btn.textContent = old; }, 3500);
    return false;
  }

  /* ---------- الترويسة والتذييل ---------- */
  function layout() {
    const page = document.body.dataset.page;
    const links = [['index', 'الرئيسية'], ['about', 'من نحن'], ['programs', 'البرامج'], ['activity', 'نشاط الأكاديمية'], ['contact', 'تواصل معنا']];
    const header = document.getElementById('site-header');
    header.innerHTML = '<div class="wrap bar"><a class="brand" href="index.html"><img src="img/icon.webp" alt="" width="44" height="40"><span>منصّة شام</span></a>' +
      '<button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav">القائمة</button><nav id="nav">' +
      links.map(([f, t]) => '<a href="' + f + '.html"' + (f === page ? ' aria-current="page"' : '') + '>' + t + '</a>').join('') +
      '<a class="btn btn-gold btn-sm" href="login.html">تسجيل الدخول</a></nav></div>';
    const btn = header.querySelector('.menu-btn');
    btn.addEventListener('click', () => {
      const open = header.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
    });
    document.getElementById('site-footer').innerHTML = '<div class="wrap foot"><div><strong>منصّة شام</strong><p>تعلّم القرآن من بيتك، مع معلمين مجازين</p></div>' +
      '<div>' + links.map(([f, t]) => '<a href="' + f + '.html">' + t + '</a>').join('') + '</div>' +
      '<div><a href="' + WHATSAPP + '" target="_blank" rel="noopener">واتساب</a><p class="num" dir="ltr">+962 799 865 676</p><p class="num">SHAM PLATFORM © 2026</p></div></div>';
    mode().then((m) => {
      if (m !== 'demo') return;
      const n = document.createElement('p');
      n.className = 'demo-note';
      n.textContent = 'نسخة تجريبية: الحسابات والبيانات محفوظة في هذا المتصفح فقط، فلا تُدخل بيانات حقيقية.';
      header.after(n);
    });
  }

  /* لوحات التحكم: تتحقق من الدور ثم ترسم */
  async function guard(role, render) {
    const root = document.getElementById('dash');
    let data;
    try { data = await call('dashboard'); }
    catch (e) { location.replace('login.html#' + role); return; }
    if (data.me.role !== role) { location.replace(data.me.role + '.html'); return; }
    const reload = async (msg) => {
      data = await call('dashboard');
      render(data, reload);
      if (msg) toast(msg);
    };
    root.hidden = false;
    document.getElementById('who').textContent = data.me.name;
    document.getElementById('logout').addEventListener('click', logout);
    render(data, reload);
    onSubmit(document.getElementById('pass-form'), async (f) => {
      await call('changePassword', f);
      document.getElementById('pass-form').reset();
      toast('تم تغيير كلمة المرور');
    });
  }

  function tabs() {
    const all = document.querySelectorAll('[data-tab]');
    all.forEach((b) => b.addEventListener('click', () => {
      all.forEach((x) => {
        x.setAttribute('aria-selected', String(x === b));
        document.getElementById(x.dataset.tab).hidden = x !== b;
      });
    }));
  }

  window.Sham = { C, call, mode, logout, esc, fmtDate, today, options, empty, postCard, toast, onSubmit, confirmClick, guard, tabs, WHATSAPP };
  layout();
  tabs();
})();
