(function () {
'use strict';
const S = window.Sham;
document.getElementById('program').innerHTML = S.options(S.C.PROGRAMS);
const form = document.getElementById('trial');
const link = document.getElementById('send');
S.onSubmit(form, async (f) => {
  const msg = 'السلام عليكم، أرغب في حجز حصة تجريبية.\nالاسم: ' + f.name + '\nالعمر: ' + f.age + '\nالبرنامج: ' + f.program + (f.note ? '\nملاحظات: ' + f.note : '');
  link.href = S.WHATSAPP + '?text=' + encodeURIComponent(msg);
  link.hidden = false;
});
form.addEventListener('input', () => { link.hidden = true; });
})();
