(function () {
'use strict';
const S = window.Sham;
const wanted = location.hash.slice(1);
const radio = document.querySelector('input[value="' + (['admin', 'teacher', 'student'].includes(wanted) ? wanted : 'student') + '"]');
radio.checked = true;
S.call('public').then((d) => { document.getElementById('first').hidden = d.hasAdmin; }).catch(() => {});
S.onSubmit(document.getElementById('login'), async (f) => {
  const r = await S.call('login', f);
  location.href = r.user.role + '.html';
});
})();
