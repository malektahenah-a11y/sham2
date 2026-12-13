(function () {
'use strict';
const S = window.Sham;
const $ = (id) => document.getElementById(id);
let data, reload;
$('attendance').innerHTML = S.options(S.C.ATTENDANCE);
$('grade').innerHTML = S.options(S.C.GRADES);
$('date').value = S.today();

function render(d, r) {
  data = d; reload = r;
  const nameOf = (id) => (d.users.find((u) => u.id === id) || {}).name || '—';
  $('students').innerHTML = d.users.map((u) => '<form class="card next-form" data-id="' + u.id + '"><h3>' + S.esc(u.name) + '</h3><p>' + S.esc(u.program) +
    (u.phone ? ' · <span dir="ltr">' + S.esc(u.phone) + '</span>' : '') + '</p><label>موعد الحصة القادمة<input type="datetime-local" name="nextClass" value="' + S.esc(u.nextClass || '') +
    '"></label><button class="btn btn-olive btn-sm" type="submit">حفظ الموعد</button></form>').join('') || S.empty('لم تربط الإدارة أي طالب بحسابك بعد.');
  $('students').querySelectorAll('form').forEach((f) => S.onSubmit(f, async (v) => {
    await S.call('setNextClass', { studentId: f.dataset.id, nextClass: v.nextClass });
    await reload('تم حفظ الموعد');
  }));
  const chosen = $('student').value;
  $('student').innerHTML = d.users.map((u) => '<option value="' + u.id + '">' + S.esc(u.name) + '</option>').join('');
  if (chosen) $('student').value = chosen;
  $('log').innerHTML = d.sessions.map((s) => '<tr><td>' + S.fmtDate(s.date) + '</td><td>' + S.esc(nameOf(s.studentId)) + '</td><td>' + s.attendance + '</td><td>' +
    S.esc(s.lesson || '—') + '</td><td>' + (s.grade || '—') + '</td><td>' + S.esc(s.homework || '—') + '</td><td>' + S.esc(s.note || '—') + '</td></tr>').join('') ||
    '<tr><td colspan="7">' + S.empty('لا توجد حصص مسجّلة بعد.') + '</td></tr>';
}

S.onSubmit($('session-form'), async (f) => {
  await S.call('addSession', f);
  $('session-form').reset();
  $('date').value = S.today();
  await reload('تم حفظ الحصة');
});
S.guard('teacher', render);
})();
