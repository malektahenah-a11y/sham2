(function () {
'use strict';
const S = window.Sham;
S.call('public').then((d) => {
  document.getElementById('latest').innerHTML = d.posts.slice(0, 3).map(S.postCard).join('') || S.empty('لم يُنشر أي خبر بعد.');
}).catch((e) => S.toast(e.message, true));
})();
