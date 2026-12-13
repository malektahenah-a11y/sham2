(function () {
'use strict';
const S = window.Sham;
S.call('public').then((d) => {
  ['students', 'teachers', 'sessions'].forEach((k) => { document.getElementById('st-' + k).textContent = d.stats[k]; });
  const filters = document.getElementById('filters');
  let current = 'الكل';
  const draw = () => {
    filters.innerHTML = ['الكل'].concat(S.C.TYPES).map((t) => '<button type="button" class="chip" aria-pressed="' + (t === current) + '">' + t + '</button>').join('');
    const list = d.posts.filter((p) => current === 'الكل' || p.type === current);
    document.getElementById('feed').innerHTML = list.map(S.postCard).join('') || S.empty('لا توجد أخبار من هذا النوع بعد.');
  };
  filters.addEventListener('click', (e) => {
    if (!e.target.matches('.chip')) return;
    current = e.target.textContent;
    draw();
  });
  draw();
}).catch((e) => S.toast(e.message, true));
})();
