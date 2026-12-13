/* منطق المنصة وقواعد الصلاحيات. يعمل نفسه في المتصفح (الوضع التجريبي) وفي الخادم (server.js). */
(function (root) {
  'use strict';

  const ROLES = { admin: 'المدير', teacher: 'المعلم', student: 'الطالب' };
  const PROGRAMS = ['حفظ القرآن', 'التجويد', 'القاعدة النورانية', 'اللغة العربية'];
  const TYPES = ['إعلان', 'فعالية', 'إنجاز'];
  const ATTENDANCE = ['حاضر', 'متأخر', 'غائب'];
  const GRADES = ['ممتاز', 'جيد جداً', 'جيد', 'يحتاج مراجعة'];

  const emptyDb = () => ({ users: [], sessions: [], posts: [], seq: 1 });

  class AppError extends Error {}
  const fail = (m) => { throw new AppError(m); };

  const text = (v, label, max, required = true) => {
    const s = String(v == null ? '' : v).trim();
    if (required && !s) fail('حقل «' + label + '» مطلوب.');
    if (s.length > max) fail('حقل «' + label + '» أطول من المسموح.');
    return s;
  };
  const pick = (v, list, label) => (list.includes(v) ? v : fail('اختر ' + label + ' من القائمة.'));
  const date = (v, label) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : fail('أدخل ' + label + '.'));
  const username = (v) => {
    const s = String(v || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(s)) fail('اسم المستخدم: 3 أحرف على الأقل، إنجليزية أو أرقام، دون مسافات.');
    return s;
  };
  const password = (v) => {
    const s = String(v || '');
    if (s.length < 8 || s.length > 100) fail('كلمة المرور 8 أحرف على الأقل.');
    return s;
  };

  const publicUser = (u) => u && ({ id: u.id, role: u.role, name: u.name, username: u.username,
    phone: u.phone, program: u.program, teacherId: u.teacherId, nextClass: u.nextClass, active: u.active });

  const need = (user, role) => {
    if (!user) fail('انتهت الجلسة. سجّل الدخول من جديد.');
    if (role && user.role !== role) fail('ليس لديك صلاحية لهذا الإجراء.');
    return user;
  };

  function publicData(db) {
    const month = new Date().toISOString().slice(0, 7);
    const count = (role) => db.users.filter((u) => u.role === role && u.active).length;
    return {
      stats: {
        students: count('student'),
        teachers: count('teacher'),
        sessions: db.sessions.filter((s) => s.date.startsWith(month) && s.attendance !== 'غائب').length
      },
      posts: db.posts.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
      hasAdmin: db.users.some((u) => u.role === 'admin')
    };
  }

  /* env: { hash(password) -> Promise<string>, verify(password, stored) -> Promise<boolean> } */
  const actions = {
    async public(db) { return publicData(db); },

    async registerAdmin(db, p, user, env) {
      const hasAdmin = () => db.users.some((u) => u.role === 'admin');
      if (hasAdmin()) fail('تم إنشاء حساب المدير من قبل. استخدم صفحة تسجيل الدخول.');
      const u = { id: 0, role: 'admin', name: text(p.name, 'الاسم', 60), username: username(p.username),
        pass: await env.hash(password(p.password)), active: true };
      if (hasAdmin()) fail('تم إنشاء حساب المدير من قبل.');
      u.id = db.seq++;
      db.users.push(u);
      return { userId: u.id, user: publicUser(u) };
    },

    async login(db, p, user, env) {
      const name = String(p.username || '').trim().toLowerCase();
      const u = db.users.find((x) => x.username === name && x.role === p.role);
      const ok = u && await env.verify(String(p.password || ''), u.pass);
      if (!ok) fail('اسم المستخدم أو كلمة المرور غير صحيحة لحساب ' + (ROLES[p.role] || '') + '.');
      if (!u.active) fail('هذا الحساب موقوف. تواصل مع إدارة المنصة.');
      return { userId: u.id, user: publicUser(u) };
    },

    async dashboard(db, p, user) {
      need(user);
      const byDate = (a, b) => b.date.localeCompare(a.date) || b.id - a.id;
      let users, sessions;
      if (user.role === 'admin') {
        users = db.users;
        sessions = db.sessions;
      } else if (user.role === 'teacher') {
        users = db.users.filter((u) => u.role === 'student' && u.teacherId === user.id && u.active);
        const ids = new Set(users.map((u) => u.id));
        sessions = db.sessions.filter((s) => ids.has(s.studentId));
      } else {
        users = db.users.filter((u) => u.id === user.teacherId);
        sessions = db.sessions.filter((s) => s.studentId === user.id);
      }
      let list = users.map(publicUser);
      if (user.role === 'student') list = list.map((t) => ({ id: t.id, name: t.name, role: t.role }));
      return { me: publicUser(user), users: list, sessions: sessions.slice().sort(byDate),
        posts: publicData(db).posts };
    },

    async saveUser(db, p, user, env) {
      need(user, 'admin');
      const existing = p.id ? db.users.find((u) => u.id === Number(p.id) && u.role !== 'admin') : null;
      if (p.id && !existing) fail('الحساب غير موجود.');
      const role = existing ? existing.role : pick(p.role, ['teacher', 'student'], 'نوع الحساب');
      const data = { name: text(p.name, 'الاسم', 60), username: username(p.username),
        phone: text(p.phone, 'الهاتف', 30, false) };
      if (role === 'student') {
        data.program = pick(p.program, PROGRAMS, 'البرنامج');
        const teacher = p.teacherId ? db.users.find((u) => u.id === Number(p.teacherId) && u.role === 'teacher') : null;
        if (p.teacherId && !teacher) fail('المعلم المختار غير موجود.');
        data.teacherId = teacher ? teacher.id : null;
      }
      const passHash = (!existing || p.password) ? await env.hash(password(p.password)) : null;
      if (db.users.some((u) => u.username === data.username && u !== existing)) fail('اسم المستخدم مستخدم من قبل.');
      if (passHash) data.pass = passHash;
      if (existing) Object.assign(existing, data);
      else db.users.push(Object.assign({ id: db.seq++, role, active: true }, data));
      return {};
    },

    async toggleUser(db, p, user) {
      need(user, 'admin');
      const u = db.users.find((x) => x.id === Number(p.id) && x.role !== 'admin') || fail('الحساب غير موجود.');
      u.active = !u.active;
      return {};
    },

    async deleteUser(db, p, user) {
      need(user, 'admin');
      const u = db.users.find((x) => x.id === Number(p.id) && x.role !== 'admin') || fail('الحساب غير موجود.');
      db.users = db.users.filter((x) => x !== u);
      db.sessions = db.sessions.filter((s) => s.studentId !== u.id);
      db.users.forEach((x) => { if (x.teacherId === u.id) x.teacherId = null; });
      return {};
    },

    async addPost(db, p, user) {
      need(user, 'admin');
      db.posts.push({ id: db.seq++, type: pick(p.type, TYPES, 'نوع النشاط'), title: text(p.title, 'العنوان', 100),
        body: text(p.body, 'التفاصيل', 800), date: date(p.date, 'التاريخ') });
      return {};
    },

    async deletePost(db, p, user) {
      need(user, 'admin');
      db.posts = db.posts.filter((x) => x.id !== Number(p.id));
      return {};
    },

    async addSession(db, p, user) {
      need(user, 'teacher');
      const s = db.users.find((u) => u.id === Number(p.studentId) && u.role === 'student' && u.teacherId === user.id && u.active)
        || fail('اختر طالباً من طلابك.');
      const attendance = pick(p.attendance, ATTENDANCE, 'الحضور');
      const absent = attendance === 'غائب';
      db.sessions.push({ id: db.seq++, studentId: s.id, teacherId: user.id, date: date(p.date, 'تاريخ الحصة'),
        attendance, lesson: text(p.lesson, 'المقطع أو الدرس', 120, !absent),
        grade: absent ? '' : pick(p.grade, GRADES, 'التقييم'),
        homework: text(p.homework, 'الواجب', 200, false), note: text(p.note, 'الملاحظات', 500, false) });
      return {};
    },

    async setNextClass(db, p, user) {
      need(user, 'teacher');
      const s = db.users.find((u) => u.id === Number(p.studentId) && u.teacherId === user.id) || fail('اختر طالباً من طلابك.');
      const v = String(p.nextClass || '');
      if (v && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) fail('أدخل موعداً صحيحاً.');
      s.nextClass = v;
      return {};
    },

    async changePassword(db, p, user, env) {
      need(user);
      if (!(await env.verify(String(p.current || ''), user.pass))) fail('كلمة المرور الحالية غير صحيحة.');
      user.pass = await env.hash(password(p.password));
      return {};
    }
  };

  const READ_ONLY = ['public', 'dashboard', 'login'];

  async function run(db, action, params, userId, env) {
    if (!Object.prototype.hasOwnProperty.call(actions, action)) fail('طلب غير معروف.');
    const user = db.users.find((u) => u.id === userId && u.active) || null;
    return actions[action](db, params || {}, user, env);
  }

  const api = { run, emptyDb, AppError, READ_ONLY, ROLES, PROGRAMS, TYPES, ATTENDANCE, GRADES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ShamCore = api;
})(typeof self !== 'undefined' ? self : this);
