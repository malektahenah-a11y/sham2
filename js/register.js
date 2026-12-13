(function () {
'use strict';
const S = window.Sham;
const form = document.getElementById('register');
S.call('public').then(async (d) => {
  document.getElementById(d.hasAdmin ? 'closed' : 'register').hidden = false;
  document.getElementById('code-field').hidden = (await S.mode()) !== 'server';
}).catch((e) => S.toast(e.message, true));
S.onSubmit(form, async (f) => {
  if (f.password !== f.confirm) throw new Error('كلمتا المرور غير متطابقتين.');
  await S.call('registerAdmin', f);
  location.href = 'admin.html';
});
})();
