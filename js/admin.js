(function () {
'use strict';
const S = window.Sham;
const $ = (id) => document.getElementById(id);
const form = $('user-form');
let data, reload;
$('program').innerHTML = S.options(S.C.PROGRAMS);
$('post-type').innerHTML = S.options(S.C.TYPES);
$('post-date').value = S.today();

const nameOf = (id) => (data.users.find((u) => u.id === id) || {}).name || '—';
const syncRole = () => { form.querySelector('.student-only').hidden = form.elements.role.value !== 'student'; };

function resetForm() {
  form.reset();
  form.elements.id.value = '';
  form.elements.role.disabled = false;
  $('user-pass').required = true;
  $('form-title').textContent = 'إنشاء حساب جديد';
  $('pass-label').textContent = 'كلمة المرور (8 أحرف على الأقل)';
  $('save').textContent = 'إنشاء الحساب';
  $('cancel').hidden = true;
  syncRole();
}

function drawUsers() {
  const q = $('search').value.trim();
  const list = data.users.filter((u) => u.role !== 'admin' && u.name.includes(q));
  $('users').innerHTML = list.map((u) => '<tr><td>' + S.esc(u.name) + '</td><td>' + S.C.ROLES[u.role] + '</td><td dir="ltr">' + S.esc(u.username) + '</td><td>' +
    (u.role === 'student' ? S.esc(u.program) + '<small>المعلم: ' + S.esc(nameOf(u.teacherId)) + '</small>' : S.esc(u.phone || '—')) +
    '</td><td><span class="tag ' + (u.active ? 'tag-ok' : 'tag-off') + '">' + (u.active ? 'فعّال' : 'موقوف') + '</span></td><td class="row-actions" data-id="' + u.id + '">' +
    '<button type="button" data-do="edit">تعديل</button><button type="button" data-do="toggle">' + (u.active ? 'إيقاف' : 'تفعيل') +
    '</button><button type="button" data-do="delete" class="danger">حذف</button></td></tr>').join('') ||
    '<tr><td colspan="6">' + S.empty(q ? 'لا توجد نتائج.' : 'لا توجد حسابات بعد. أنشئ معلماً أولاً ثم أضف طلابه.') + '</td></tr>';
}

function render(d, r) {
  data = d; reload = r;
  const count = (role) => d.users.filter((u) => u.role === role).length;
  $('counts').innerHTML = [[count('student'), 'طالب'], [count('teacher'), 'معلم'], [d.sessions.length, 'حصة مسجّلة'], [d.posts.length, 'خبر منشور']]
    .map(([n, t]) => '<div><b>' + n + '</b><span>' + t + '</span></div>').join('');
  const chosen = $('teacher').value;
  $('teacher').innerHTML = '<option value="">بدون معلم حالياً</option>' + d.users.filter((u) => u.role === 'teacher').map((u) => '<option value="' + u.id + '">' + S.esc(u.name) + '</option>').join('');
  $('teacher').value = chosen;
  drawUsers();
  $('posts').innerHTML = d.posts.map((p) => '<div>' + S.postCard(p) + '<button type="button" class="link-btn danger" data-post="' + p.id + '">حذف الخبر</button></div>').join('') || S.empty('لم يُنشر أي خبر بعد.');
  $('log').innerHTML = d.sessions.map((s) => '<tr><td>' + S.fmtDate(s.date) + '</td><td>' + S.esc(nameOf(s.studentId)) + '</td><td>' + S.esc(nameOf(s.teacherId)) +
    '</td><td>' + s.attendance + '</td><td>' + S.esc(s.lesson || '—') + '</td><td>' + (s.grade || '—') + '</td></tr>').join('') || '<tr><td colspan="6">' + S.empty('لم يسجّل المعلمون أي حصة بعد.') + '</td></tr>';
}

form.elements.role.addEventListener('change', syncRole);
$('search').addEventListener('input', drawUsers);
$('cancel').addEventListener('click', resetForm);
S.onSubmit(form, async (f) => {
  f.role = form.elements.role.value;
  await S.call('saveUser', f);
  const edited = !!f.id;
  resetForm();
  await reload(edited ? 'تم حفظ التعديلات' : 'تم إنشاء الحساب. سلّم اسم المستخدم وكلمة المرور لصاحبه.');
});
S.onSubmit($('post-form'), async (f) => {
  await S.call('addPost', f);
  $('post-form').reset();
  $('post-date').value = S.today();
  await reload('تم نشر الخبر');
});
const act = async (fn) => { try { await fn(); } catch (e) { S.toast(e.message, true); } };
$('users').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-do]');
  if (!btn) return;
  const id = Number(btn.parentNode.dataset.id);
  const u = data.users.find((x) => x.id === id);
  if (btn.dataset.do === 'edit') {
    resetForm();
    ['id', 'role', 'name', 'username', 'phone', 'program', 'teacherId'].forEach((k) => {
      if (u[k] != null) form.elements[k].value = u[k];
    });
    form.elements.role.disabled = true;
    $('user-pass').required = false;
    $('form-title').textContent = 'تعديل حساب ' + u.name;
    $('pass-label').textContent = 'كلمة مرور جديدة (اتركها فارغة للإبقاء على الحالية)';
    $('save').textContent = 'حفظ التعديلات';
    $('cancel').hidden = false;
    syncRole();
    form.scrollIntoView({ behavior: 'smooth' });
  } else if (btn.dataset.do === 'toggle') {
    act(async () => { await S.call('toggleUser', { id }); await reload('تم تحديث حالة الحساب'); });
  } else if (S.confirmClick(btn)) {
    act(async () => { await S.call('deleteUser', { id }); resetForm(); await reload('تم حذف الحساب وسجل حصصه'); });
  }
});
$('posts').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-post]');
  if (btn && S.confirmClick(btn)) act(async () => { await S.call('deletePost', { id: btn.dataset.post }); await reload('تم حذف الخبر'); });
});
$('user-pass').required = true;
syncRole();
S.guard('admin', render);
})();
