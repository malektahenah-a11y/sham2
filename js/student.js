(function () {
'use strict';
const S = window.Sham;
const $ = (id) => document.getElementById(id);
function render(d) {
  const teacher = d.users[0];
  const present = d.sessions.filter((s) => s.attendance !== 'غائب').length;
  const rate = d.sessions.length ? Math.round(present / d.sessions.length * 100) + '%' : '—';
  $('summary').innerHTML = [[S.esc(d.me.program), 'برنامجي'], [teacher ? S.esc(teacher.name) : '—', 'معلمي'],
    [d.me.nextClass ? S.fmtDate(d.me.nextClass) : 'لم يُحدَّد', 'الحصة القادمة'], [rate, 'نسبة الحضور']]
    .map(([v, t]) => '<div><b>' + v + '</b><span>' + t + '</span></div>').join('');
  const last = d.sessions.find((s) => s.homework);
  $('homework').textContent = last ? last.homework : 'لا يوجد واجب حالياً.';
  $('log').innerHTML = d.sessions.map((s) => '<tr><td>' + S.fmtDate(s.date) + '</td><td>' + s.attendance + '</td><td>' + S.esc(s.lesson || '—') + '</td><td>' +
    (s.grade || '—') + '</td><td>' + S.esc(s.homework || '—') + '</td><td>' + S.esc(s.note || '—') + '</td></tr>').join('') ||
    '<tr><td colspan="6">' + S.empty('ستظهر هنا حصصك بعد أن يسجّلها المعلم.') + '</td></tr>';
  $('news').innerHTML = d.posts.map(S.postCard).join('') || S.empty('لم يُنشر أي خبر بعد.');
}
S.guard('student', render);
})();
