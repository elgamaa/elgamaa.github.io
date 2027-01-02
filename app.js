var DATAROLE = 'بيانات الشقق';
var REVIEWER = false;
var auth = { k: '', s: '' }, START = {}, HOME = null;
var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

/* كل النصوص بتتحط بـ textContent، فمفيش كلام من ساكن يتنفذ ككود */
function h(tag, props) {
  var e = document.createElement(tag); props = props || {};
  Object.keys(props).forEach(function (k) {
    if (k === 'on') e.addEventListener('click', props.on);
    else if (k === 'cls') e.className = props.cls;
    else if (k === 'value') e.value = props.value;
    else if (props[k] !== false && props[k] != null) e.setAttribute(k, props[k] === true ? '' : props[k]);
  });
  for (var i = 2; i < arguments.length; i++) [].concat(arguments[i]).forEach(function (c) { if (c != null && c !== false) e.append(c.nodeType ? c : String(c)); });
  return e;
}
function row(a, b, cls) { return h('div', { cls: 'row' }, h('span', {}, a), h('span', { cls: 'num ' + (cls || '') }, b)); }
function money(n) { return Number(n || 0).toLocaleString('en-US'); }
function mName(m) { return MONTHS[Number(m.slice(5, 7)) - 1] + ' ' + m.slice(0, 4); }
function uName(u) { return u.charAt(0) === 'S' ? 'محل ' + u.slice(1) : 'شقة ' + u; }
function newReq() { var a = new Uint32Array(4); crypto.getRandomValues(a); return Array.from(a, function (x) { return x.toString(36); }).join(''); }
function show() { note(''); var app = document.getElementById('app'); app.replaceChildren.apply(app, [].slice.call(arguments)); window.scrollTo(0, 0); }
/* ===== السرعة: آخر شاشة شفتها بتفتح فوراً، والجديد بيتجاب وراها. الفلوس نفسها دايماً بتتراجع على السيرفر ===== */
var KEEP = ['me', 'home', 'myUnit', 'year', 'building', 'manage', 'late'], ASKS = KEEP.concat(['start', 'pending', 'requests', 'unitInfo', 'unitPage', 'sheet26', 'reviews', 'units26', 'whoPaid', 'requestState', 'activity']);
function slot(action, data) { var id = auth.k || auth.s || ''; return 'c:' + id.slice(0, 12) + ':' + action + ':' + (action === 'myUnit' ? '' : JSON.stringify(data || {})); }
function keepGet(action, data) { try { var o = JSON.parse(localStorage.getItem(slot(action, data))); return o && Date.now() - o.t < 7 * 864e5 ? o.d : null; } catch (e) { return null; } }
function keepPut(key, d) { try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d: d })); } catch (e) { keepClear(); } }
function keepClear() { try { Object.keys(localStorage).forEach(function (k) { if (k.slice(0, 2) === 'c:') localStorage.removeItem(k); }); } catch (e) {} }
function call(action, data) {
  // نص عادي من غير headers، عشان جوجل ما بيردش على طلبات الـ preflight
  return fetch(APP_API, { method: 'POST', body: JSON.stringify({ action: action, auth: auth, data: data || {} }) })
    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .catch(function () { throw new Error(navigator.onLine === false ? 'مفيش نت. شغّله وجرّب تاني.' : 'النت ضعيف. جرّب تاني.'); })
    .then(function (r) {
      if (r && r.ok) { if (ASKS.indexOf(action) < 0) keepClear(); return r.data; }
      if (r && r.login) { forget(); loginPage(); var out = new Error(r.error); out.login = true; throw out; }
      var bad = new Error(r && r.error || 'حصلت مشكلة. جرّب تاني.'); bad.ask = r && r.ask; bad.told = !!(r && r.error); throw bad;
    });
}
var TURN = 0;
function load(action, data, draw) {
  var me = ++TURN, keeps = KEEP.indexOf(action) >= 0, key = keeps ? slot(action, data) : '', old = keeps ? keepGet(action, data) : null, oldText = old && JSON.stringify(old);
  if (old) { try { draw(old, true); } catch (e) { old = null; } if (me !== TURN) return; if (old) note('بيتحدّث...'); }
  if (!old) show(h('div', { cls: 'pad' }, h('p', {}, 'بيحمّل...')));
  var root = document.getElementById('app').firstElementChild;
  function here() { return me === TURN && root && root.isConnected; }
  call(action, data).then(function (d) {
    if (keeps) keepPut(key, d);
    if (!here()) return; note('');
    if (!old) return draw(d);
    if (JSON.stringify(d) === oldText) return draw.quiet && draw.quiet(d);
    var f = document.activeElement; if (f && /INPUT|TEXTAREA|SELECT/.test(f.tagName) && document.getElementById('app').contains(f)) return note('فيه جديد. دوس للتحديث', function () { note(''); load(action, data, draw); });
    var y = window.scrollY; draw(d); window.scrollTo(0, y);
  }, function (e) {
    if (e.login || !here()) return;
    if (/للمراجعة بس/.test(e.message)) { IDS.role = ''; return enterStaff(); }
    if (old && !e.told) return note(e.message + ' دي آخر بيانات اتحفظت.');
    note('');
    show(h('div', { cls: 'pad' }, h('div', { cls: 'card warn' }, e.message), h('button', { cls: 'btn', on: function () { load(action, data, draw); } }, 'جرّب تاني'),
      /مش شغال/.test(e.message) && auth.k ? h('button', { cls: 'btn', on: function () { dropKey(auth.k); enter(); } }, 'امسح اللينك القديم من الموبايل ده') : null));
  });
}
function note(text, go) {
  var n = document.getElementById('note'); if (n) n.remove();
  if (text) document.body.append(h(go ? 'button' : 'div', { id: 'note', role: 'status', on: go || function () {} }, text));
}
/* زرار بيتقفل لحد ما السيرفر يرد، عشان الدوسة المزدوجة */
function action(text, cls, fn, err) {
  var b = h('button', { cls: 'btn ' + cls, type: 'button', on: function () {
    var p = fn(); if (!p) return;
    b.disabled = true; b.textContent = 'ثواني...'; if (err) err.textContent = '';
    p.catch(function (e) { if (err) err.textContent = e.message; else alert(e.message); })
      .then(function () { b.disabled = false; b.textContent = text; });
  } }, text);
  return b;
}
function errBox() { return h('div', { cls: 'err', 'aria-live': 'polite' }); }
function field(text, input) { return h('label', {}, text, input); }
function select(opts, val) { var s = h('select', {}, opts.map(function (o) { var v = [].concat(o); return h('option', { value: v[0] }, v[1] || v[0]); })); if (val != null) s.value = val; return s; }
function nav(items, cur) {
  var n = document.getElementById('nav'); n.hidden = !items;
  if (items) n.firstElementChild.replaceChildren.apply(n.firstElementChild, items.map(function (i) { return h('button', { 'aria-current': i[0] === cur ? 'page' : null, on: i[1], 'data-n': i[0] }, i[0]); }));
  STAFF = items === BRD; deep(!!items && cur !== 'حسابي' && cur !== 'الرئيسية');
  if (STAFF) { badges(); if (Date.now() - PENDAT > 10000) checkPending(); }
}
/* الأرقام الحمرا: بتتحدث كل دقيقة طول ما الصفحة قدامك، وبتقف لما تقفلها */
var STAFF = false, PEND = null, PENDAT = 0;
function badges() {
  document.querySelectorAll('#nav button').forEach(function (b) {
    var n = PEND ? (PEND[b.dataset.n] || 0) + (b.dataset.n === 'الرئيسية' ? PEND['المراجعة'] : 0) : 0, old = b.querySelector('.badge'); if (old) old.remove();
    if (n) b.append(h('span', { cls: 'badge', 'aria-label': n + ' مستنية' }, n > 99 ? '99+' : n));
  });
}
function checkPending() {
  if (!STAFF || document.hidden) return;
  PENDAT = Date.now();
  call('pending').then(function (p) {
    var was = PEND, all = p['الطلبات'] + p['المراجعة'] + p['الرئيسية']; PEND = p; if (navigator.setAppBadge) navigator.setAppBadge(all).catch(function () {}); if (!STAFF) return; badges();
    if (!was) return;
    if (p['الطلبات'] > was['الطلبات']) toast('وصل طلب دخول جديد', reqPage);
    else if (p['المراجعة'] > was['المراجعة']) toast('ساكن بلّغ عن غلطة', revPage);
    else if (p['الرئيسية'] > was['الرئيسية']) toast('فيه عهدة مستنية تأكيدك', boardHome);
  }, function () {});
}
function toast(text, go, good) {
  var t = h('button', { cls: 'toast', style: good ? 'background:var(--ok)' : null, role: 'alert', on: function () { t.remove(); go(); } }, text + '. دوس عشان تشوف');
  document.body.append(t); setTimeout(function () { t.remove(); }, 15000);
}
setInterval(function () { checkPending(); }, 60000);
document.addEventListener('visibilitychange', function () { if (Date.now() - PENDAT > 10000) checkPending(); });

/* ===== مين فاتح؟ المفاتيح بتتحفظ على الموبايل ده بس ===== */
var IDS = { ks: [], s: '', wait: [] };
function clean(o) { o.wait = Array.isArray(o.wait) ? o.wait : []; return o; }
function digits(v) { return String(v).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }); }
function newKey() { return Array.from(crypto.getRandomValues(new Uint8Array(32)), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
function saveIds() { try { localStorage.setItem('ids', JSON.stringify(IDS)); } catch (e) {} carry(); }
function useKey(k) { auth = { k: k, s: '' }; REVIEWER = false; IDS.last = k; saveIds(); }
function useBoard() { auth = { k: '', s: IDS.s }; REVIEWER = false; IDS.last = 'board'; saveIds(); }
function remember(s) { IDS.s = s; useBoard(); }
function forget() { keepClear(); IDS.role = ''; IDS.s = ''; auth = { k: '', s: '' }; PEND = null; if (navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {}); saveIds(); }
function logout() { call('logout').catch(function () {}); forget(); REVIEWER = false; IDS.ks.length ? enter() : loginPage(); }
function askOut() {
  nav(null); deep(true);
  show(h('div', { cls: 'pad' }, h('h1', {}, 'تخرج من الإدارة؟'), h('div', { cls: 'card' }, 'مش محتاج تخرج كل مرة. اقفل الأبلكيشن عادي وهتلاقيه فاتح زي ما هو. لو خرجت، هتحتاج تسجل دخول من الأول.'),
    h('button', { cls: 'btn main', on: enter }, 'لا، خليني داخل'), h('button', { cls: 'btn bad', on: logout }, 'أيوه، اخرج')));
}
/* لو دخلت أو فتحت لينك في المتصفح، الأبلكيشن المفتوح ياخد الجديد لوحده أول ما ترجعله */
function sync() {
  if (document.hidden || !READY) return;
  try { var o = JSON.parse(localStorage.getItem('ids')); if (!o || !Array.isArray(o.ks)) return;
    var id = function (x) { return x.s + x.ks.concat(x.wait).map(function (y) { return y.k; }).join(); }; clean(o);
    if (id(o) !== id(IDS)) { IDS = o; REVIEWER = false; auth = { k: '', s: '' }; enter(); } } catch (e) {}
}
var READY = false;
document.addEventListener('visibilitychange', sync); window.addEventListener('focus', sync); window.addEventListener('storage', sync);
function dropKey(k) { keepClear(); IDS.ks = IDS.ks.filter(function (x) { return x.k !== k; }); auth.k = ''; saveIds(); }
function enter() {
  if (IDS.wait.length) checkWait();
  if (IDS.s && (IDS.last === 'board' || !IDS.ks.length)) { useBoard(); return enterStaff(); }
  if (IDS.ks.length) { useKey(IDS.ks.some(function (x) { return x.k === IDS.last; }) ? IDS.last : IDS.ks[0].k); return myPage(); }
  if (IDS.wait.length) return waitPage();
  if (!INSTALLED && !IDS.skip) return installPage('حسابات ' + START.building, joinPage);
  joinPage();
}
/* زراير ثابتة فوق: الإدارة وكل شقة. بتظهر بس للي عنده أكتر من مكان، أو اللي في المجلس */
function switcher() {
  if (!IDS.s && IDS.ks.length + IDS.wait.length < 2) return null;
  function tab(text, on, go) { return h('button', { 'aria-current': on ? 'page' : null, on: go }, text); }
  var o = IDS.ks.map(function (x) { return tab(x.label || 'شقتي', auth.k === x.k, function () { useKey(x.k); myPage(); }); });
  if (IDS.s) o.unshift(tab('إدارة العمارة', !auth.k, function () { useBoard(); enterStaff(); }));
  IDS.wait.forEach(function (x) { o.push(tab(uName(x.unit) + ' (مستنية)', false, waitPage)); });
  if (!IDS.ks.length && !IDS.wait.length) o.push(tab('ضيف شقتي', false, addFlat));
  return h('div', { cls: 'switch' }, h('div', {}, o));
}
/* عضو المجلس بيربط شقته من هنا على طول: يكتب الرقم، يدوس على اسمه، وخلاص */
function addFlat() {
  if (REVIEWER) return flatPage(h('div', {}, 'افتح رسالة لينك شقتك على واتساب، انسخها، والصقها هنا. هتعملها مرة واحدة بس.'), pasteBox(true));
  load('manage', {}, function (d) {
    var u = h('input', { inputmode: 'numeric', autocomplete: 'off', placeholder: 'مثلاً 504' }), box = h('div', { cls: 'stack' }), err = errBox();
    function take(r) { var k = /[#?&]k=([a-f0-9]{64})/.exec(r.url); open_('k=' + k[1]); }
    function draw() {
      var w = u.value.trim().toUpperCase().replace(/[٠-٩]/g, function (x) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(x); }), x = d.units.filter(function (y) { return y.unit === w; })[0]; err.textContent = '';
      if (!x) return box.replaceChildren(h('div', { cls: 'muted' }, w.length > 2 ? 'مفيش شقة بالرقم ده.' : ''));
      var n = h('input', { maxlength: 60 }), p = h('input', { inputmode: 'tel', dir: 'ltr', placeholder: '01xxxxxxxxx' }), k = select(['مالك', 'مستأجر']);
      var fresh = h('div', { cls: 'stack', hidden: x.people.length > 0 }, field('اسمك', n), field('رقم الموبايل', p), field('إنت', k), action('اربط شقتي', 'main', function () { return call('newResident', { unit: x.unit, name: n.value, phone: p.value, kind: k.value }).then(take); }, err));
      box.replaceChildren.apply(box, [x.people.length ? h('strong', {}, 'مين فيهم إنت؟') : null].concat(x.people.map(function (y) {
        return action(y.name + ' (' + y.kind + ')', '', function () { return call('renewLink', { id: y.id }).then(take); }, err);
      }), [x.people.length ? h('button', { cls: 'flat', on: function (e) { e.currentTarget.hidden = true; fresh.hidden = false; } }, 'أنا مش مكتوب هنا') : null, fresh]).filter(Boolean));
    }
    u.addEventListener('input', draw);
    flatPage(field('رقم شقتك', u), box, err); u.focus();
  });
}
function flatPage() {
  nav(REVIEWER ? REVN : BRD); deep(true);
  show(h('div', { cls: 'pad' }, h('div', { cls: 'row' }, h('h1', {}, 'ضيف شقتي'), h('button', { cls: 'btn', style: 'width:auto', on: enter }, 'رجوع')), [].slice.call(arguments)));
}
/* زرار الرجوع بتاع الموبايل: من أي شاشة للرئيسية، ومن الرئيسية يقفل */
var DEEP = false;
function deep(on) { if (on && !DEEP) { DEEP = true; history.pushState({ d: 1 }, ''); } }
window.addEventListener('popstate', function () { if (!DEEP) return; DEEP = false; auth.k ? myPage() : auth.s ? (REVIEWER ? sheetPage() : boardHome()) : enter(); });

/* ===== التثبيت ===== */
var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
var INSTALLED = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, PROMPT = null;
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); PROMPT = e; document.dispatchEvent(new Event('canInstall')); });
/* الآيفون بيدي الأيقونة مساحة تخزين لوحدها، فلازم المفتاح يفضل في العنوان وقت الإضافة. غير كده بنشيله من العنوان. */
function carry() {
  var q = IDS.ks.map(function (x) { return 'k=' + x.k; }); IDS.wait.forEach(function (x) { q.push('w=' + x.k + '.' + x.unit); }); if (IDS.s) q.push('s=' + IDS.s);
  history.replaceState(history.state, '', location.pathname + (IOS && !INSTALLED && q.length ? '#' + q.join('&') : ''));
}
function icon(d) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  Object.entries({ width: 40, height: 40, viewBox: '0 0 24 24', fill: 'none', stroke: '#0F4C4F', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'aria-hidden': 'true' }).forEach(function (a) { s.setAttribute(a[0], a[1]); }); p.setAttribute('d', d); s.append(p); return s; }
function installPage(title, next) {
  nav(null);
  var box = h('div', { cls: 'card stack', style: 'padding:20px;font-size:17px' });
  function step(d, n, text) { return h('div', { cls: 'step' }, icon(d), h('div', {}, h('strong', {}, n + ': '), text)); }
  function draw() {
    if (IOS) return box.replaceChildren(step('M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2', 'أول خطوة', 'دوس زرار المشاركة في Safari. لو مش ظاهر، دوس النقط التلاتة الأول.'), step('M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM12 8v8M8 12h8', 'تاني خطوة', 'اختار «إضافة إلى الشاشة الرئيسية».'));
    if (!PROMPT) return box.replaceChildren(step('M12 5v.01M12 12v.01M12 19v.01', 'أول خطوة', 'دوس النقط التلاتة فوق في كروم.'), step('M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM12 8v8M8 12h8', 'تاني خطوة', 'اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت».'));
    box.replaceChildren(h('div', {}, 'دوس الزرار، وبعدها دوس «تثبيت» في الرسالة اللي هتظهر.'), h('button', { cls: 'btn main', style: 'min-height:56px;font-size:18px', on: function () {
      var p = PROMPT; PROMPT = null; p.prompt(); p.userChoice.then(function (c) { if (c.outcome === 'accepted') box.replaceChildren(h('strong', { cls: 'ok', style: 'font-size:19px' }, 'بيتثبت...'), h('div', {}, 'ثواني وهتلاقي الأيقونة على موبايلك. افتحه منها على طول.')); else draw(); });
    } }, 'ثبّت الأبلكيشن'));
  }
  document.addEventListener('canInstall', function () { if (box.isConnected) draw(); });
  draw();
  show(h('div', { cls: 'pad' }, h('div', { cls: 'hero' }, h('img', { src: 'icon-192.png', alt: '' }), h('h1', { style: 'font-size:26px' }, title), h('div', { cls: 'muted', style: 'font-size:17px' }, 'ثبّت الأبلكيشن مرة واحدة، وبعدها افتحه من الأيقونة على طول.')), box,
    h('button', { cls: 'flat', on: function () { IDS.skip = true; saveIds(); next(); } }, 'كمّل من غير تثبيت')));
}
function installLink(title, next) { return INSTALLED ? null : h('button', { cls: 'flat', on: function () { installPage(title, next); } }, 'ثبّت الأبلكيشن على موبايلك'); }
/* لو اللينك اتفتح في متصفح تاني، يتلزق هنا بدل ما يضيع */
function pasteBox(open) {
  var err = errBox(), i = h('input', { dir: 'ltr', autocomplete: 'off', placeholder: 'https://...' });
  var f = h('div', { cls: 'stack', hidden: !open }, field('الصق اللينك اللي جالك على واتساب', i), err, h('button', { cls: 'btn main', on: function () {
    var x = i.value.match(/[#?&]((?:k|s|invite)=[a-f0-9]{64}[^\s]*)/); if (!x) { err.textContent = 'ده مش لينك وحدة. انسخ الرسالة كلها والصقها.'; return; } open_(x[1]);
  } }, 'افتح')); 
  return h('div', {}, open ? null : h('button', { cls: 'btn', on: function (e) { e.currentTarget.hidden = true; f.hidden = false; i.focus(); } }, 'معايا لينك قبل كده'), f);
}

/* ===== الساكن ===== */
var RES = [['حسابي', myPage], ['العمارة', function () { yearPage(); }], ['مين دفع', whoPage]];
function resNav(cur) { nav(auth.k ? (REVIEWER ? RES.concat([REVN[0]]) : RES) : REVIEWER ? REVN : BRD, auth.k || REVIEWER ? cur : null); }

/* المراجعة بابين، وكل واحد يختار اللي يعرف فيه */
function reviewDoors(todo) {
  function left(n) { return n ? 'فاضل ' + n : '✓ خلصت'; }
  return h('div', { cls: 'stack' }, todo.acc ? pickBtn('مراجعة الحسابات', 'مين دفع ولحد إمتى. ' + left(todo.acc.left), function () { goReview('acc'); }) : null,
    todo.data ? pickBtn('مراجعة الشقق', 'مقفولة ولا ساكنة، واسم صاحبها. ' + left(todo.data.left), function () { goReview('data'); }) : null);
}
function goReview(part) {
  TODO.at = 0; if (!IDS.s || (IDS.role && !auth.k)) return sheetPage(part);
  useBoard(); if (IDS.role) { REVIEWER = isRev(IDS.role); return sheetPage(part); }
  call('me').then(function (m) { IDS.role = m.role; REVIEWER = isRev(m.role); saveIds(); sheetPage(part); }, function () { sheetPage(part); });
}
/* كارت للمجلس بس فوق شقته. لو السؤال فشل، الشاشة بتكمّل عادي من غيره */
var TODO = { todo: null, at: 0 };
function todoCard(a) {
  var box = h('div', { hidden: true }); if (!IDS.s || !a.reviewMode) return null;
  function draw() { var x = TODO.todo; box.hidden = !x || !((x.acc && x.acc.left) || (x.data && x.data.left)); if (!box.hidden) box.replaceChildren(h('div', { cls: 'card warn stack' }, h('strong', { style: 'font-size:18px' }, 'ساعدنا نراجع بيانات 2026'), h('div', {}, 'ابدأ باللي تعرف فيه. كل رد بيتحفظ لوحده، وتقدر تكمّل بعدين.'), reviewDoors(x))); }
  function ask(action) { return fetch(APP_API, { method: 'POST', body: JSON.stringify({ action: action, auth: { k: '', s: IDS.s }, data: {} }) }).then(function (r) { return r.json(); }); }
  draw();
  if (Date.now() - TODO.at > 30000) { TODO.at = Date.now();
    ask('home').then(function (r) { if (r.ok) return r.data.me.owner ? null : r.data.todo; return ask('todo26').then(function (q) { return !q.ok ? null : ask('me').then(function (m) { return m.ok && m.data.role === DATAROLE ? { data: { left: q.data.left } } : { acc: { left: q.data.left } }; }); }); })
      .then(function (x) { TODO.todo = x || null; if (CARD && CARD !== box) CARD.replaceWith(box); CARD = box; draw(); }).catch(function () { TODO.at = 0; }); }
  return (CARD = box);
}
var CARD = null;
function myPage() {
  resNav('حسابي');
  load('myUnit', { ks: IDS.s ? [] : IDS.ks.map(function (x) { return x.k; }) }, function (a) {
    if (a.board && !IDS.s) call('claimBoard', { ks: IDS.ks.map(function (x) { return x.k; }) }).then(function (r) { IDS.s = r.s; IDS.last = auth.k; saveIds(); if (auth.k) myPage(); toast('بقيت في إدارة العمارة', function () { useBoard(); enterStaff(); }, true); }, function () {});
    IDS.ks.forEach(function (x) { if (x.k === auth.k) x.label = a.label; }); saveIds();
    if (!INSTALLED && !IDS.skip && !IDS.asked) { IDS.asked = true; saveIds(); return installPage('أهلاً ب' + a.label, myPage); }
    REVIEWER = !!a.reviewer; resNav('حسابي');
    var head;
    if (a.free) head = h('div', {}, h('div', { cls: 'big', style: 'font-size:28px' }, 'مفيش عليك صيانة'));
    else if (a.review) head = h('div', {}, h('small', {}, 'المطلوب منك'), h('div', { cls: 'big', style: 'font-size:28px' }, 'تحت المراجعة'), h('small', {}, 'فيه حاجة محتاجة توضيح في بيانات وحدتك.'));
    else head = h('div', {}, h('small', {}, 'مسدد حتى' + (a.reviewMode ? ' (مبدئي لحد ما تراجع)' : '')),
      h('div', { cls: 'big' }, a.until ? mName(a.until) : 'مش محدد'), h('div', { style: 'font-size:17px;font-weight:500' }, standing(a)));
    var body = h('div', { cls: 'pad' }), todo = todoCard(a); if (todo) body.append(todo);
    if (a.reviewMode && a.y26) body.append(h('div', { cls: 'card warn' }, 'إحنا بننقل حسابات 2026 من الشيت القديم. راجع بياناتك تحت، وقولنا تمام ولا فيه غلطة.'));
    if (!a.review && !a.free) body.append(h('section', {}, h('h2', {}, 'التفاصيل'), h('div', { cls: 'card list' }, a.parts.filter(function (p) { return p.rate || p.due; }).map(function (p) {
      return h('div', { cls: 'row' }, h('div', {}, 'صيانة ' + p.fund, h('div', { cls: 'muted' }, money(p.rate) + ' في الشهر' + (p.fund === 'عمارة' && a.old && p.left < 0 ? '، ومتأخر قديم ' + money(a.old) : ''))),
        h('div', { style: 'text-align:left' }, h('div', { cls: 'num ' + (p.due > 0 ? 'due' : 'ok') }, p.until ? mName(p.until) : 'مش محدد'), p.due > 0 ? h('div', { cls: 'muted' }, 'عليك ' + money(p.due)) : p.left > 0 ? h('div', { cls: 'muted' }, 'وفاضل ليك ' + money(p.left)) : null));
    }))));
    if (!a.review && !a.free && a.due > 0 && splitBox(a)) body.append(h('section', {}, h('h2', {}, 'المطلوب من إيه؟'), h('div', { cls: 'card' }, splitBox(a))));
    if (a.due > 0 && a.instapay) body.append(h('div', { cls: 'card' }, h('strong', {}, 'تدفع إزاي؟'), h('div', {}, 'كاش لأي حد من المجلس، أو إنستاباي على ', h('b', { dir: 'ltr' }, a.instapay))));
    body.append(receiptsList(a.receipts, a.label, myPage));
    if (a.y26) body.append(year26(a.y26)); body.append(reviewBox(a)); if (!IDS.s) body.append(h('button', { cls: 'btn', on: function () { joinPage(true); } }, 'ضيف شقة تانية')); var inst = installLink('ثبّت الأبلكيشن', myPage); if (inst) body.append(inst);
    show(switcher() || '', h('div', { cls: 'top' }, h('h1', {}, a.label), head), body);
  });
}
/* ===== مسدد حتى، والإيصالات ===== */
function gap(a, b) { return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)); }
function monthsWord(n) { return n === 1 ? 'شهر' : n === 2 ? 'شهرين' : n <= 10 ? n + ' شهور' : n + ' شهر'; }
function standing(a) {
  if (a.due > 0) { var n = a.until ? gap(a.until, a.now) : 0; return 'عليك ' + (n > 0 ? monthsWord(n) + ': ' : '') + money(a.due) + ' جنيه'; }
  var up = a.until ? gap(a.now, a.until) : 0; return up > 0 ? 'دافع ' + monthsWord(up) + ' مقدم' : 'مفيش عليك حاجة';
}
function covers(p) {
  var s = []; if (p.old) s.push('متأخر قديم'); if (p.from) s.push(p.from === p.to ? mName(p.from) : 'من ' + mName(p.from) + ' إلى ' + mName(p.to)); if (p.some) s.push('جزء من ' + mName(p.some));
  return s.join('، و');
}
function receiptRows(x, label) {
  var o = [['الوحدة', label]]; x.parts.forEach(function (p) { o.push([p.fund, money(p.amount) + ' جنيه']); var c = covers(p); if (c) o.push(['عن ' + p.fund, c]); });
  o.push(['الطريقة', x.method], ['استلمها', x.holder], ['تاريخ الدفع', dates(x.date)]); if (x.at) o.push(['اتسجلت', dates(x.at)]);
  if (x.cancelled) o.push(['الحالة', 'ملغي']); else if (x.until) o.push(['بعدها مسدد حتى', mName(x.until)]);
  return o;
}
function receiptText(x, label) { return 'إيصال رقم ' + x.no + ' من ' + building() + '\nالمبلغ: ' + money(x.total) + ' جنيه\n' + receiptRows(x, label).map(function (r) { return r[0] + ': ' + r[1]; }).join('\n') + '\n\nالإيصال موجود كمان عندك في الأبلكيشن.'; }
function building() { return 'حسابات ' + START.building; }
function receiptsList(list, label, back, people) {
  return h('section', {}, h('h2', {}, 'الدفعات والإيصالات'), list.length ? h('div', { cls: 'card', style: 'padding:0 16px' }, list.map(function (x) {
    return h('button', { cls: 'item', on: function () { receiptPage(x, label, back, people); } }, h('div', {}, h('strong', {}, money(x.total) + ' جنيه'), h('div', { cls: 'muted' }, dates(x.date) + '، استلمها ' + x.holder)), h('span', { cls: x.cancelled ? 'due' : 'link' }, x.cancelled ? 'ملغي' : 'الإيصال'));
  })) : null, h('div', { cls: 'muted', style: 'margin-top:8px' }, (list.length ? '' : 'لسه مفيش دفعات على الأبلكيشن. ') + 'اللي اتدفع قبل كده منقول من الكشف القديم، ومالوش إيصالات هنا.'));
}
function sendButtons(x, label, people) {
  return h('div', { cls: 'stack' }, (people || []).map(function (p) { return h('a', { cls: 'btn', href: 'https://wa.me/' + p.phone + '?text=' + encodeURIComponent(receiptText(x, label)), target: '_blank', rel: 'noopener' }, 'ابعته لـ' + p.name + ' على واتساب'); }));
}
function receiptPage(x, label, back, people) {
  deep(true); var err = errBox();
  show(h('div', { cls: 'pad' }, h('div', { cls: 'row' }, h('h1', {}, 'إيصال رقم ' + x.no), h('button', { cls: 'btn', style: 'width:auto', on: back }, 'رجوع')),
    x.cancelled ? h('div', { cls: 'card warn' }, 'الإيصال ده ملغي. ' + x.cancelled) : null,
    h('div', { cls: 'card list' }, h('div', { cls: 'big', style: 'text-align:center;font-size:32px' }, money(x.total) + ' جنيه'), receiptRows(x, label).map(function (r) { return h('div', { cls: 'row' }, h('span', { cls: 'muted' }, r[0]), h('strong', { style: 'text-align:left' }, r[1])); })), err,
    action('احفظه صورة أو ابعته', 'main', function () { return receiptImage(x, label); }, err), sendButtons(x, label, people)));
}
/* الصورة بتترسم على الموبايل نفسه، ومفيش حاجة بتتبعت لأي سيرفر */
function receiptImage(x, label) {
  var rows = receiptRows(x, label), W = 900, H = 400 + rows.length * 74, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
  function txt(s, px, y, size, weight, color, align) { g.font = weight + ' ' + size + "px 'IBM Plex Sans Arabic', sans-serif"; g.fillStyle = color; g.textAlign = align; g.direction = 'rtl'; g.fillText(s, px, y, 560); }
  return (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = x.cancelled ? '#8F4300' : '#0F4C4F'; g.fillRect(0, 0, W, 230);
    txt(building(), W / 2, 62, 34, '500', '#fff', 'center'); txt((x.cancelled ? 'ملغي - ' : '') + 'إيصال رقم ' + x.no, W / 2, 118, 40, '700', '#fff', 'center'); txt(money(x.total) + ' جنيه', W / 2, 192, 58, '700', '#fff', 'center');
    rows.forEach(function (r, i) { var y = 300 + i * 74; txt(r[0], W - 60, y, 30, '400', '#526669', 'right'); txt(r[1], 60, y, 32, '700', '#16292B', 'left'); g.fillStyle = '#DCE6E6'; g.fillRect(60, y + 24, W - 120, 2); });
    txt('للتأكد: رقم الإيصال جوه الأبلكيشن', W / 2, H - 40, 26, '400', '#526669', 'center');
    return new Promise(function (ok, no) { c.toBlob(function (b) { b ? ok(b) : no(new Error('الصورة ما اتعملتش. جرّب تاني.')); }, 'image/png'); });
  }).then(function (b) {
    var name = 'receipt-' + x.no + '.png', f = new File([b], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f] }).catch(function (e) { if (e.name !== 'AbortError') save(); });
    save();
    function save() { var u = URL.createObjectURL(b), l = h('a', { href: u, download: name }); document.body.append(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
  });
}
/* نفس حسبة السيرفر، للعرض قبل التسجيل بس */
function untilAfter(a, am) {
  if (a.review || a.free) return '';
  var o = a.parts.filter(function (p) { return p.rate && p.until; }).map(function (p) {
    var left = p.left + (am[p.fund] || 0), u = p.until; if (left < 0) return u;
    for (var i = 0; i < p.plan.length && (!p.plan[i][1] || left >= p.plan[i][1]); i++) { left -= p.plan[i][1]; u = p.plan[i][0]; } return u;
  });
  return o.sort()[0] || '';
}
function months12(name, range, amount) {
  var r = range ? range.split('-').map(Number) : null;
  return h('div', { style: 'margin-top:12px' }, h('div', { cls: 'row' }, h('strong', {}, name), h('span', { cls: 'num' }, money(amount) + ' جنيه')),
    h('div', { cls: 'grid12', style: 'margin-top:6px' }, MONTHS.map(function (m, i) {
      var paid = r && i + 1 >= r[0] && i + 1 <= r[1];
      return h('div', { cls: 'cell' + (paid ? ' paid' : '') }, m, h('br'), paid ? 'مدفوع' : 'مش مسجل');
    })));
}
/* منتظمة ولا لأ. للمجلس بس */
function histTag(x) { return x ? h('span', { cls: 'tag ' + (x.label === 'منتظمة' ? 'good' : /^(بتدفع ساعات|منتظمة ومتأخرة)$/.test(x.label) ? 'mid' : 'low') }, x.label) : null; }
function histBox(x, title) { return x ? h('div', {}, h('div', { cls: 'row' }, title ? h('span', {}, title) : null, histTag(x)), x.note ? h('div', { cls: 'muted' }, x.note) : null) : null; }
function year26(y) {
  var s = h('section', {}, h('h2', {}, 'تفاصيل 2026 من الشيت القديم')), r = y.row, c = h('div', { cls: 'card' });
  if (!r || (!r.text && !r.bld && !r.elev)) c.append(h('div', {}, 'مفيش دفعات مسجلة لوحدتك في كشف 2026 الأساسي. لو دفعت، قولنا.'));
  else {
    c.append(h('div', { cls: 'muted' }, 'المكتوب: ' + r.text));
    if (r.bld) c.append(months12('صيانة العمارة', r.bm, r.bld));
    if (r.elev) c.append(months12('صيانة الأسانسير', r.em, r.elev));
    if (r.inst) c.append(h('div', { cls: 'row', style: 'margin-top:12px' }, h('strong', {}, 'قسط أسانسير'), h('span', { cls: 'num' }, money(r.inst) + ' جنيه')));
    if (r.note) c.append(h('div', { cls: 'muted', style: 'margin-top:10px' }, 'ملاحظة: ' + r.note));
  }
  s.append(c);
  if (y.meter) { var full = y.meter.paid >= y.meter.total; s.append(h('div', { cls: 'card', style: 'margin-top:10px' }, h('div', { cls: 'row' }, h('div', {}, h('strong', {}, 'اشتراك عداد الخدمات'), h('div', { cls: 'muted' }, 'دفعت ' + money(y.meter.paid) + ' من ' + money(y.meter.total))), full ? h('strong', { cls: 'ok' }, '✓ مدفوع كله') : null))); }
  if (y.side.length) s.append(h('div', { cls: 'card list', style: 'margin-top:10px' }, h('div', { cls: 'row' }, h('span', { cls: 'muted' }, 'اتذكرت كمان في كشوف تانية. المبالغ دي ممكن تكون نفس اللي فوق، مش زيادة عليها.')),
    y.side.map(function (x) { return h('div', { cls: 'row' }, h('div', {}, x.src, x.text ? h('div', { cls: 'muted' }, x.text) : null), h('span', { cls: 'num' }, money(x.amount))); })));
  return s;
}
function reviewBox(a) {
  var s = h('section', {}, h('h2', {}, 'البيانات دي صح؟')), err = errBox();
  var t = h('textarea', { maxlength: 600, placeholder: 'مثلاً: دفعت شهر مايو كاش لـ...' });
  var form = h('div', { cls: 'stack', hidden: true, style: 'margin-top:12px' }, field('إيه الغلط؟ اكتب الشهر والمبلغ ودفعت لمين لو فاكر', t),
    action('ابعت الملاحظة', 'main', function () { return call('review', { result: 'غلطة', text: t.value }).then(myPage); }, err));
  s.append(h('div', { cls: 'two' }, action('بياناتي تمام', 'main', function () { return call('review', { result: 'تمام' }).then(myPage); }, err),
    h('button', { cls: 'btn bad', type: 'button', on: function () { form.hidden = false; t.focus(); } }, 'فيه غلطة')), form, err);
  if (a.reviews.length) s.append(h('div', { cls: 'card list' }, a.reviews.map(function (r) {
    return h('div', { cls: 'row' }, h('div', {}, r.result === 'تمام' ? 'أكدت إن بياناتك تمام' : r.text, h('div', { cls: 'muted' }, r.reply ? 'رد المجلس: ' + r.reply : r.at)),
      h('span', { cls: 'num ' + (r.status === 'جديد' ? 'due' : 'ok') }, r.status === 'جديد' ? 'بنراجعها' : 'تمام'));
  })));
  return s;
}
/* المطلوب مقسوم: كل سنة لوحدها */
function splitBox(a) { return !a.split || !a.split.length ? null : h('div', {}, a.split.map(function (x) { return h('div', {}, x.name + ': ', h('b', { cls: x.past ? 'due num' : 'num' }, money(x.amount))); })); }
function yearPage(year) {
  resNav('العمارة');
  load('year', { year: year }, function (d) {
    var sum = function (k) { return d.funds.reduce(function (a, f) { return a + f[k]; }, 0); }, left = sum('left');
    var body = h('div', { cls: 'pad' }, h('h1', {}, 'حسابات ' + START.building + ' في ' + d.year));
    if (d.years.length > 1) { body.append(h('div', { cls: 'years' }, d.years.slice().reverse().map(function (y) { return h('button', { cls: 'btn' + (y === d.year ? ' main' : ''), 'aria-current': y === d.year ? 'true' : 'false', on: function () { yearPage(y); } }, y); }))); }
    if (d.open && d.year > d.open && !d.funds.length) return show(body, h('div', { cls: 'pad' }, h('div', { cls: 'card' }, 'لسه مفيش حاجة متسجلة في ' + d.year + '. شغالين على ' + d.open + ' لحد ما تتقفل.')));
    if (d.draft) body.append(h('div', { cls: 'card warn' }, 'أرقام مبدئية من شيت المجلس، ولسه بتتراجع.'));
    body.append(h('div', { cls: 'two' }, h('div', { cls: 'card' }, h('div', { cls: 'muted' }, 'اتلم'), h('div', { cls: 'ok', style: 'font-size:26px' }, money(sum('got')))), h('div', { cls: 'card' }, h('div', { cls: 'muted' }, 'اتصرف'), h('div', { cls: 'due', style: 'font-size:26px' }, money(sum('spent'))))),
      h('div', { cls: 'card list' }, sum('prev') ? row('رصيد من السنة اللي قبلها', money(sum('prev'))) : null, h('div', { cls: 'row' }, h('strong', {}, left < 0 ? 'اتصرف زيادة عن اللي اتلم' : 'الباقي'), h('strong', { cls: left < 0 ? 'due' : 'ok' }, money(Math.abs(left))))));
    if (d.cats.length) { var max = d.cats[0].total, all = sum('spent');
      body.append(h('section', {}, h('h2', {}, 'الفلوس راحت فين؟'), h('div', { cls: 'card stack' }, d.cats.map(function (c) {
        return h('div', {}, row(c.name + ' (' + Math.round(c.total / all * 100) + '%)', money(c.total)), h('div', { cls: 'bar' }, h('i', { style: 'width:' + Math.max(1, Math.round(c.total / max * 100)) + '%' })));
      })))); }
    body.append(h('section', {}, h('h2', {}, 'كل صندوق لوحده'), h('div', { cls: 'stack' }, d.funds.map(function (f) {
      return h('div', { cls: 'card list' }, h('div', { cls: 'row' }, h('strong', {}, f.name)), f.prev ? row('رصيد قديم', money(f.prev)) : null, row('اتلم', money(f.got), 'ok'), row('اتصرف', money(f.spent), 'due'), row(f.left < 0 ? 'العجز' : 'الباقي', money(Math.abs(f.left)), f.left < 0 ? 'due' : 'ok'));
    }))));
    var top = Math.max.apply(null, d.months.map(function (m) { return m.spent; })) || 1;
    body.append(h('section', {}, h('h2', {}, 'اتصرف كام كل شهر؟'), h('div', { cls: 'card stack' }, d.months.filter(function (m) { return m.spent; }).map(function (m) {
      return h('button', { style: 'border:0;background:none;padding:4px 0;text-align:right;width:100%;cursor:pointer', on: function () { buildingPage(m.month); } }, h('div', { cls: 'row' }, h('span', { style: 'text-decoration:underline' }, mName(m.month)), h('span', { cls: 'num' }, money(m.spent))), h('div', { cls: 'bar' }, h('i', { style: 'width:' + Math.round(m.spent / top * 100) + '%' })));
    })), h('div', { cls: 'muted', style: 'margin-top:8px' }, 'دوس على أي شهر تشوف كل مصروف بتاريخه.')));
    show(body);
  });
}
function buildingPage(month) {
  resNav('العمارة');
  load('building', { month: month }, function (d) {
    var pick = select(d.months.map(function (m) { return [m, mName(m)]; }), d.month);
    pick.setAttribute('aria-label', 'الشهر'); pick.addEventListener('change', function () { buildingPage(pick.value); });
    var max = d.cats.length ? d.cats[0].amount : 1, body = h('div', { cls: 'pad' }, h('button', { cls: 'btn', on: function () { yearPage(d.month.slice(0, 4)); } }, 'رجوع للسنة كلها'), h('h1', {}, 'حسابات ' + START.building), pick, !auth.k && !REVIEWER ? h('button', { cls: 'btn main', on: function () { spendPage(function () { buildingPage(d.month); }, d.month); } }, 'ضيف مصروف') : null);
    if (d.balances) body.append(h('div', { cls: 'card', style: 'background:var(--deep);color:#fff' }, 'رصيد الصندوق دلوقتي', h('div', { cls: 'big' }, money(d.balances.total) + ' جنيه'),
      d.balances.funds.filter(function (f) { return f.amount; }).map(function (f) { return row(f.name, money(f.amount)); })));
    else body.append(h('div', { cls: 'card muted' }, 'رصيد الصندوق هيظهر بعد ما المجلس يسجل رصيد البداية.'));
    body.append(h('div', { cls: 'card list' }, d.archive && !d.collected ? null : row('اتحصّل في الشهر', money(d.collected), 'ok'), row('اتصرف في الشهر', money(d.spent), 'due')));
    if (d.cats.length) body.append(h('section', {}, h('h2', {}, 'اتصرف في إيه؟'), h('div', { cls: 'card stack' }, d.cats.map(function (c) {
      return h('div', {}, row(c.name, money(c.amount)), h('div', { cls: 'bar' }, h('i', { style: 'width:' + Math.max(0, Math.round(c.amount / max * 100)) + '%' })));
    }))), h('section', {}, h('h2', {}, 'كل المصروفات'), h('div', { cls: 'card list' }, d.items.map(function (i) {
      return h('div', { cls: 'row' }, h('div', {}, i.text, h('div', { cls: 'muted' }, i.date + '، ' + i.fund)), h('span', { cls: 'num' }, money(i.amount)));
    }))));
    else body.append(h('div', { cls: 'card' }, 'مفيش مصروفات مسجلة في الشهر ده.'));
    show(body);
  });
}
function whoPage() {
  resNav('مين دفع');
  load('whoPaid', {}, function (d) {
    if (d.closed) return show(h('div', { cls: 'pad' }, h('h1', {}, 'مين دفع'), h('div', { cls: 'card' }, 'الشاشة دي هتفتح بعد ما السكان يراجعوا بيانات 2026، عشان محدش يظهر متأخر بالغلط.')));
    var c = { paid: 0, late: 0, review: 0, free: 0 }, floors = {};
    d.units.forEach(function (u) { c[u.state]++; (floors[u.floor] = floors[u.floor] || []).push(u); });
    var name = { paid: 'دافع', late: 'متأخر', review: 'تحت المراجعة', free: 'مش عليها صيانة' };
    function cell(u) { return h('div', { cls: 'cell' + (u.state === 'review' || u.state === 'free' ? '' : ' ' + u.state), title: name[u.state] }, u.unit); }
    show(h('div', { cls: 'pad' }, h('div', { cls: 'row' }, h('h1', {}, 'مين دفع'), h('span', { cls: 'muted' }, c.paid + ' من ' + d.units.length)),
      h('div', { cls: 'row' }, h('span', { cls: 'cell paid', style: 'flex:1' }, 'دافع ' + c.paid), h('span', { cls: 'cell late', style: 'flex:1' }, 'متأخر ' + c.late), h('span', { cls: 'cell', style: 'flex:1' }, 'مراجعة ' + c.review), h('span', { cls: 'cell', style: 'flex:1' }, 'معفية ' + c.free)),
      h('div', { cls: 'card', style: 'padding:12px' }, Object.keys(floors).sort(function (a, b) { return b - a; }).map(function (f) { return h('div', { cls: 'floor' }, floors[f].map(cell)); })),
      h('section', {}, h('h2', {}, 'المتأخرين'), h('div', { cls: 'card list' }, d.units.filter(function (u) { return u.state === 'late'; }).sort(function (a, b) { return b.months - a.months; }).map(function (u) { return row(uName(u.unit), 'متأخر ' + (u.months === 1 ? 'شهر' : u.months === 2 ? 'شهرين' : u.months + (u.months > 10 ? ' شهر' : ' شهور')), 'due'); })))));
  });
}

/* ===== أول مرة: يكتب شققه مرة واحدة، وبعدها الموبايل بيستنى الموافقة ويفتح لوحده ===== */
/* اللقب والاسم: الساكن بيختار اللقب، والمجلس يقدر يغيّره بعدين */
var TITLES = ['أستاذ', 'مدام', 'آنسة', 'دكتور', 'دكتورة', 'مهندس', 'مهندسة'], ALLTITLES = TITLES.concat(['أستاذة', 'المقدم', 'العقيد', 'العميد', 'اللواء', 'المستشار', 'الحاج', 'الحاجة', 'الشيخ']);
function splitName(s) { var w = (s || '').trim().split(/\s+/); return ALLTITLES.indexOf(w[0]) >= 0 && w.length > 1 ? [w[0], w.slice(1).join(' ')] : ['', w.join(' ')]; }
function nameFields(full, all) {
  var x = splitName(full), t = select([['', 'اختار']].concat((all ? ALLTITLES : TITLES).map(function (v) { return [v, v]; })), x[0]), n = h('input', { autocomplete: 'off', maxlength: 45, value: x[1], placeholder: 'بالعربي' });
  return { title: t, name: n, get: function () { var y = splitName(n.value); return ((t.value || y[0]) + ' ' + y[1]).trim(); },
    bad: function () { if (!t.value && !splitName(n.value)[0]) { t.focus(); return 'اختار اللقب.'; } if (/[a-z]/i.test(n.value)) { n.focus(); return 'اكتب الاسم بالعربي.'; } return ''; } };
}
function joinPage(more) {
  more = more === true; nav(more ? RES : null); if (more) deep(true);
  var err = errBox(), me = IDS.me || {}, rows = [], box = h('div', { cls: 'stack' });
  var nf = nameFields(me.name || ''), n = nf.name, p = h('input', { inputmode: 'tel', dir: 'ltr', autocomplete: 'tel', placeholder: '01xxxxxxxxx', value: me.phone || '' }), k = select([['مالك', 'مالك'], ['مستأجر', 'مستأجر']], me.kind || 'مالك');
  function addRow(focus) {
    var first = !rows.length, u = h('input', { inputmode: 'numeric', autocomplete: 'off', placeholder: 'مثلاً 504' }), t = select([['', 'شقة'], ['S', 'محل']]), one = { get: function () { return t.value + digits(u.value).trim(); } };
    var el = h('div', {}, h('div', { cls: 'two' }, field('النوع', t), field('الرقم', u)), first ? null : h('button', { cls: 'flat', on: function () { rows.splice(rows.indexOf(one), 1); el.remove(); } }, 'شيل دي'));
    rows.push(one); box.append(el); if (focus) u.focus();
  }
  addRow();
  show(h('div', { cls: 'pad' }, h('div', { cls: 'row' }, h('h1', {}, more ? 'ضيف شقة تانية' : 'شقتك رقم كام؟'), more ? h('button', { cls: 'btn', style: 'width:auto', on: enter }, 'رجوع') : null),
    h('div', { cls: 'muted', style: 'font-size:16px' }, more ? 'المجلس هيوافق، وهتظهر فوق جنب شقتك.' : 'اكتبها مرة واحدة بس. أول ما المجلس يوافق، حسابك هيفتح هنا لوحده.'),
    h('div', { cls: 'stack' }, box, h('button', { cls: 'btn', on: function () { if (rows.length < 8) addRow(true); } }, '+ عندي شقة تانية'), h('div', { cls: 'two' }, field('اللقب', nf.title), field('إنت', k)), field('الاسم (الأول والتاني)', n), field('رقم الموبايل', p), err,
      action('ابعت الطلب', 'main', function () {
        var units = rows.map(function (x) { return x.get(); }).filter(function (x) { return x && x !== 'S'; }), bad = units.filter(function (x) { return START.units.indexOf(x) < 0; })[0];
        var had = units.filter(function (x) { return IDS.wait.some(function (w) { return w.unit === x; }) || IDS.ks.some(function (y) { return y.label === uName(x); }); })[0];
        if (!units.length) { err.textContent = 'اكتب رقم الشقة.'; return; }
        if (bad) { err.textContent = uName(bad) + ' مش موجودة عندنا. راجع الرقم.'; return; }
        var nb = nf.bad(); if (nb) { err.textContent = nb; return; }
        if (splitName(n.value)[1].split(/\s+/).filter(function (w) { return w.length > 1; }).length < 2) { err.textContent = 'اكتب اسمك الأول والتاني على الأقل.'; n.focus(); return; }
        if (had) { err.textContent = uName(had) + ' مضافة عندك أصلاً.'; return; }
        var items = units.map(function (x) { return { unit: x, k: newKey() }; });
        return call('requestLink', { items: items, name: nf.get(), phone: p.value, kind: k.value }).then(function () {
          IDS.me = { name: nf.get(), phone: digits(p.value).trim(), kind: k.value }; IDS.wait = IDS.wait.concat(items); saveIds(); waitPage();
        });
      }, err)), more ? null : pasteBox(), !more && START.loginUrl ? h('a', { cls: 'muted', href: START.loginUrl }, 'دخول المجلس') : null));
}
function waitPage() {
  nav(IDS.ks.length && auth.k ? RES : null); if (IDS.ks.length || IDS.s) deep(true);
  var no = IDS.wait.filter(function (x) { return x.no; }), yes = IDS.wait.filter(function (x) { return !x.no; }), err = errBox();
  function names(l) { return l.map(function (x) { return uName(x.unit); }).join('، '); }
  show(h('div', { cls: 'pad', id: 'waiting' }, h('div', { cls: 'hero' }, h('img', { src: 'icon-192.png', alt: '' }), h('h1', {}, yes.length ? 'طلبك عند المجلس' : 'المجلس ما وافقش')),
    yes.length ? h('div', { cls: 'card', style: 'text-align:center;font-size:17px' }, h('strong', {}, names(yes)), h('div', {}, 'أول ما يوافقوا، هتفتح هنا لوحدها. مش محتاج تكتب حاجة تاني.')) : null,
    no.length ? h('div', { cls: 'card warn' }, 'ما اتوافقش على ' + names(no) + '. كلّم المجلس، أو راجع البيانات وابعت تاني.') : null,
    yes.length ? h('button', { cls: 'btn', on: function () { checkWait(true); } }, 'شوف الرد دلوقتي') : null, err,
    IDS.ks.length || IDS.s ? h('button', { cls: 'btn', on: function () { dropNo(); enter(); } }, 'رجوع') : null,
    action(yes.length ? 'غلطت في البيانات؟ الغي وابعت تاني' : 'ابعت طلب جديد', yes.length ? 'bad' : 'main', function () {
      return call('cancelRequest', { ks: IDS.wait.map(function (x) { return x.k; }) }).then(function () { IDS.wait = []; saveIds(); joinPage(IDS.ks.length > 0); });
    }, err)));
}
function dropNo() { IDS.wait = IDS.wait.filter(function (x) { return !x.no; }); saveIds(); }
var ASKING = false;
function checkWait(say) {
  var list = IDS.wait.filter(function (x) { return !x.no; }); if (!list.length || ASKING) return; ASKING = true;
  call('requestState', { ks: list.map(function (x) { return x.k; }) }).then(function (st) {
    ASKING = false; var opened = [], changed = false;
    list.forEach(function (x, i) {
      if (st[i] === 'open') { opened.push(x); IDS.wait = IDS.wait.filter(function (y) { return y.k !== x.k; }); IDS.ks.push({ k: x.k, label: uName(x.unit) }); changed = true; }
      else if (st[i] !== 'wait') { x.no = true; changed = true; }
    });
    var here = document.getElementById('waiting');
    if (changed) { if (opened.length && here) IDS.last = opened[0].k; saveIds(); }
    if (opened.length && here) return enter();
    if (opened.length) return toast(opened.map(function (x) { return uName(x.unit); }).join(' و') + ' اتفتحت', function () { useKey(opened[0].k); myPage(); }, true);
    if (changed && here) waitPage(); else if (say === true && here) here.querySelector('.err').textContent = 'لسه ما ردوش. هيفتح لوحده أول ما يوافقوا.';
  }, function (e) { ASKING = false; var here = document.getElementById('waiting'); if (say === true && here) here.querySelector('.err').textContent = e.message; });
}
setInterval(function () { if (!document.hidden && IDS.wait.length) checkWait(); }, 20000);
document.addEventListener('visibilitychange', function () { if (!document.hidden && READY && IDS.wait.length) checkWait(); });

/* ===== المجلس ===== */
var BRD = [['الرئيسية', boardHome], ['الطلبات', reqPage], ['الشقق', managePage], ['المتأخرين', latePage]];
var REVN = [['كشف 2026', function () { sheetPage(); }], ['العمارة', function () { yearPage(); }]];
function isRev(r) { return r === 'مراجع' || r === DATAROLE; }
function enterStaff() {
  // الدور محفوظ، فبنفتح على طول من غير ما نستنى سؤال زيادة. السيرفر هو اللي بيقرر الصلاحية في كل الأحوال
  if (IDS.role) { REVIEWER = isRev(IDS.role); REVIEWER ? sheetPage() : boardHome();
    if (REVIEWER) call('me').then(function (m) { if (m.role !== IDS.role && !auth.k) { IDS.role = m.role; saveIds(); enterStaff(); } }, function () {}); return; }
  load('me', {}, function (m) { IDS.role = m.role; saveIds(); REVIEWER = isRev(m.role); REVIEWER ? sheetPage() : boardHome(); });
}
function sheetPage(part) {
  if (!auth.k) document.querySelectorAll('.toast').forEach(function (x) { x.remove(); });
  if (auth.k) resNav('كشف 2026'); else nav(REVIEWER ? REVN : BRD, REVIEWER ? 'كشف 2026' : null);
  load('sheet26', {}, function (d) {
    var LATER = 'مأجل', box = h('div', { cls: 'stack' }), prog = h('span', { cls: 'muted' }), mode = '', tabs = h('div', { cls: 'chips wrap' }), opened = '', sure = false;
    var DATA = d.role === DATAROLE; if (DATA || !part) part = DATA ? 'data' : 'acc';
    var title = h('h1', {}, ''), other = h('button', { cls: 'btn', on: function () { part = part === 'data' ? 'acc' : 'data'; mode = ''; opened = ''; sure = false; draw(); window.scrollTo(0, 0); } }, '');
    var places = d.rows.filter(function (r) { return r.data && !r.later; }), acc = d.rows.filter(function (r) { return !r.data && !r.later; });
    var asks = acc.filter(function (r) { return r.ask; }), plain = acc.filter(function (r) { return !r.ask; });
    function todo(list) { return list.filter(function (r) { return !r.mark; }); }
    function later() { return acc.filter(function (r) { return r.mark === LATER; }); }
    function dataLeft() { return noState().length + places.filter(function (r) { return !r.mark || r.mark === LATER; }).length; }
    function noState() { return d.groups.filter(function (g) { return !g.state; }); }
    function myCash() { return d.cash.filter(function (c) { return c.name === d.me; })[0]; }
    function name(u) { return /^(S?\d)/.test(u) ? uName(u) : u; }
    function draw() {
      var D = part === 'data', all = D ? places.length + d.groups.length : acc.length, left = D ? dataLeft() : todo(acc).length + later().length;
      prog.textContent = 'اتراجع ' + (all - left) + ' من ' + all;
      if (!mode) mode = part === 'data' ? 'miss' : todo(asks).length ? 'ask' : todo(plain).length ? 'plain' : 'end';
      title.textContent = D ? 'مراجعة الشقق' : 'مراجعة الحسابات'; tabs.hidden = D && !DATA; other.hidden = DATA; other.textContent = D ? 'روح لمراجعة الحسابات' : 'روح لمراجعة الشقق';
      if (DATA) tabs.replaceChildren(tab('miss', 'بيانات الشقق (' + dataLeft() + ')'), tab('view', 'الحسابات'));
      else tabs.replaceChildren(tab('ask', 'أسئلة (' + todo(asks).length + ')'), tab('plain', 'واضح (' + todo(plain).length + ')'), tab('end', 'الآخر (' + (later().length + (myCash() ? 0 : 1)) + ')'));
      box.replaceChildren.apply(box, { ask: askList, view: viewList, miss: missList, plain: plainList, end: endList }[mode]());
    }
    function tab(m, text) { return h('button', { 'aria-current': mode === m ? 'true' : null, on: function () { mode = m; opened = ''; sure = false; draw(); } }, text); }
    function info(text) { return h('div', { cls: 'muted' }, text); }
    function askList() {
      var open = todo(asks), done = asks.filter(function (r) { return r.mark && r.mark !== LATER && !r.auto; }), auto = asks.filter(function (r) { return r.mark && r.auto; });
      return [open.length ? null : info('خلصت الأسئلة. اللي أجّلته في «الآخر».')].concat(open.map(card), done.length ? h('h2', {}, 'رديت عليها') : null, done.map(card), auto.length ? h('h2', {}, 'اتجاوبت من الكشوف القديمة (' + auto.length + ')') : null, auto.length ? info('مش مطلوب منك فيها حاجة. لو واحدة غلط غيّرها.') : null, auto.map(card)).filter(Boolean);
    }
    function missList() {
      return [info(noState().length ? 'شقق مش مكتوبة في كشف 2026. دوس على حالة كل واحدة.' : 'شقق مفيش ليها دفع في كشف 2026. ما نكتبش «مقفولة» غير لو متأكدين.')].concat(d.groups.map(function (g) {
        var err = errBox(), note = h('input', { maxlength: 200, value: g.draft != null ? g.draft : g.note }); note.addEventListener('input', function () { g.draft = note.value; });
        return h('div', { cls: 'card stack' }, h('div', {}, h('strong', { style: 'font-size:18px' }, g.units.length > 1 ? 'شقق ' + g.units.join('، ') : uName(g.units[0])), g.units.length > 1 ? info(g.units.length + ' شقق باسم مالك واحد') : null),
          g.hist.map(function (x, i) { return histBox(x, g.units.length > 1 ? uName(g.units[i]) : 'الدفع'); }), g.auto ? info('لسه مش متأكدين ساكنة ولا مقفولة. لو عارف دوس على الصح.') : null,
          field('اسم المالك أو ملاحظة (اختياري)', note),
          h('div', { cls: 'two' }, ['مقفولة', 'ساكنة وما بتدفعش', 'الرقم ده مش موجود', 'مش عارف'].map(function (s) { return action(s, g.state === s ? 'main' : '', function () { return call('state26', { units: g.units, state: s, note: note.value }).then(function () { g.state = s; g.note = note.value; g.draft = null; draw(); }); }, err); })), err);
      }), places.length ? h('h2', {}, 'محلات مش معروف رقمها') : null, places.map(card)).filter(Boolean);
    }
    function viewList() {
      return [info('للاطلاع بس. لو شايف غلط، قول للمسؤول عن الحسابات على الجروب.'), h('div', { cls: 'card' }, acc.map(function (r) { return h('div', { cls: 'item', style: 'cursor:default' }, h('div', {}, h('strong', {}, name(r.unit)), info([until(r), r.bld ? 'عمارة ' + money(r.bld) : '', r.elev ? 'أسانسير ' + money(r.elev) : ''].filter(Boolean).join('، '))), badge(r)); }))];
    }
    function until(r) {
      function one(range) { var x = range.split('-'); return (x[0] === '1' ? '' : 'من ' + MONTHS[x[0] - 1] + ' ') + 'لحد ' + MONTHS[x[1] - 1]; }
      if (r.bm && r.em && r.bm !== r.em) return 'عمارة ' + one(r.bm) + '، أسانسير ' + one(r.em);
      return r.bm || r.em ? one(r.bm || r.em) : r.bld || r.elev ? '' : 'مفيش دفع';
    }
    function plainList() {
      var open = todo(plain), err = errBox();
      return [info('دوس على الشقة لو فيها غلط، أو عايز تأجلها.'), h('div', { cls: 'card' }, plain.map(function (r) {
        if (opened === r.unit) return h('div', { style: 'padding:6px 0' }, card(r));
        return h('button', { cls: 'item', on: function () { opened = r.unit; draw(); } }, h('div', {}, h('strong', {}, name(r.unit)), info([until(r), r.bld ? 'عمارة ' + money(r.bld) : '', r.elev ? 'أسانسير ' + money(r.elev) : ''].filter(Boolean).join('، '))), badge(r));
      })), open.length ? sure ? h('div', { cls: 'card warn stack' }, 'هتأكد إن الـ' + open.length + ' الباقيين مظبوطين. المتأجل واللي فيه غلط مش منهم.',
        h('div', { cls: 'two' }, action('أيوه، مظبوطين', 'main', function () { return call('rest26', { units: open.map(function (r) { return r.unit; }) }).then(function (done) { open.forEach(function (r) { if (done.indexOf(r.unit) >= 0) r.mark = 'مظبوط'; }); sure = false; opened = ''; mode = ''; draw(); window.scrollTo(0, 0); }); }, err), h('button', { cls: 'btn', on: function () { sure = false; draw(); } }, 'استنى')), err)
        : h('button', { cls: 'btn main', on: function () { sure = true; draw(); } }, 'الباقي كله مظبوط (' + open.length + ')') : null].filter(Boolean);
    }
    function badge(r) { return r.mark === LATER ? h('span', { cls: 'tag' }, 'متأجلة') : r.mark ? h('span', { cls: r.mark === 'غلط' ? 'due num' : 'ok num' }, r.mark === 'غلط' ? 'فيه غلط' : 'مظبوط') : null; }
    function endList() {
      var c = myCash() || {}, err = errBox(), b = amountInput(), e = amountInput(), list = later(), box2;
      b.value = c.name ? c.bld : ''; e.value = c.name ? c.elev : '';
      box2 = h('div', { cls: 'card stack' }, h('strong', { style: 'font-size:18px' }, 'معاك كام دلوقتي؟'), info('الفلوس الموجودة معاك فعلاً. لو مفيش اكتب 0.'), h('div', { cls: 'two' }, field('عمارة', b), field('أسانسير', e)),
        action(c.name ? 'عدّل' : 'احفظ', 'main', function () { return call('cash26', { bld: b.value, elev: e.value }).then(sheetPageEnd); }, err), err,
        d.cash.filter(function (x) { return x.name !== d.me; }).map(function (x) { return row(x.name, 'عمارة ' + money(x.bld) + '، أسانسير ' + money(x.elev)); }));
      return [box2, h('h2', {}, 'متأجلة (' + list.length + ')'), list.length ? null : info('مفيش حاجة متأجلة.')].concat(list.map(card), list.length ? info('المتأجل يفضل «تحت المراجعة» وما بنطالبش الشقة بفلوس لحد ما ترد.') : null,
        h('h2', {}, 'حساب الكشف'), d.funds.map(function (f) { return h('div', { cls: 'card list' }, h('div', { cls: 'row' }, h('strong', {}, 'صيانة ' + f.name)), row('رصيد من 2025', money(f.prev)), row('اتلم في 2026', money(f.got), 'ok'), row('اتصرف في 2026', money(f.spent), 'due'), h('div', { cls: 'row' }, h('strong', {}, f.left < 0 ? 'العجز' : 'المفروض يبقى فاضل'), h('strong', { cls: f.left < 0 ? 'due' : 'ok' }, money(Math.abs(f.left))))); }),
        h('div', { cls: 'card' }, row('أقساط أسانسير اتلمت', money(d.inst))), h('button', { cls: 'btn', on: function () { buildingPage('2026-01'); } }, 'شوف المصروفات شهر بشهر'), auth.k || REVIEWER ? null : h('button', { cls: 'btn', on: unitsPage }, 'تعديل بيانات الوحدات')).filter(Boolean);
    }
    function sheetPageEnd() { return call('sheet26', {}).then(function (x) { d.cash = x.cash; draw(); }); }
    function months(label, amount, range) { var x = range ? range.split('-') : null; return amount ? row(label + (x ? '، ' + MONTHS[x[0] - 1] + (x[0] === x[1] ? '' : ' لـ' + MONTHS[x[1] - 1]) : ''), money(amount)) : null; }
    function card(r) {
      var err = errBox(), say = h('input', { maxlength: 400, value: r.draft != null ? r.draft : r.say }), open = !r.mark || r.mark === LATER;
      say.addEventListener('input', function () { r.draft = say.value; });
      var form = h('div', { cls: 'stack', hidden: !open || !(r.ask || r.bad) }, field(r.ask ? 'الإجابة' : 'إيه الصح؟', say));
      function send(mark) { return function () { return call('mark26', { unit: r.unit, mark: mark, say: mark === 'مظبوط' && !r.ask ? '' : say.value }).then(function () { r.mark = mark; r.say = mark === 'مظبوط' && !r.ask ? '' : say.value; r.draft = null; r.bad = false; opened = ''; draw(); }); }; }
      var c = h('div', { cls: mode === 'plain' ? 'stack' : 'card stack' }, h('div', { cls: 'row' }, h('strong', { style: 'font-size:18px' }, name(r.unit)), badge(r)),
        info(r.text ? 'المكتوب: ' + r.text : 'مفيش حاجة مكتوبة'), h('div', {}, months('عمارة', r.bld, r.bm), months('أسانسير', r.elev, r.em), r.inst ? row('قسط أسانسير', money(r.inst)) : null, r.lift ? null : info('مش مشتركة في الأسانسير')), histBox(r.hist, 'الدفع'),
        r.note ? info('ملاحظتك: ' + r.note) : null, r.ask ? h('div', { cls: 'card warn' }, r.ask) : null, !open && r.say ? h('div', { cls: r.auto ? 'ok' : '' }, r.say) : null, form, err);
      if (!open) { c.append(h('button', { cls: 'btn', on: function () { r.mark = ''; draw(); } }, 'غيّر رأيي')); return c; }
      if (r.ask) c.append(action('ابعت الإجابة', 'main', send('مظبوط'), err));
      else c.append(h('div', { cls: 'two' }, action('مظبوط', r.bad ? '' : 'main', send('مظبوط'), err), r.bad ? action('ابعت الغلط', 'bad', send('غلط'), err) : h('button', { cls: 'btn bad', on: function () { r.bad = true; draw(); } }, 'فيه غلط')));
      if (r.mark !== LATER) c.append(action('أجّلها للآخر', 'flat', send(LATER), err));
      return c;
    }
    draw();
    show((!auth.k && REVIEWER && switcher()) || '', h('div', { cls: 'pad' }, h('div', { cls: 'row' }, title, prog), tabs, box, other, auth.k || !REVIEWER ? null : h('button', { cls: 'btn', on: askOut }, 'خروج')));
  });
}
function loginPage() {
  nav(null);
  show(h('div', { cls: 'pad' }, h('h1', {}, 'دخول المجلس'), START.loginUrl ? h('a', { cls: 'btn main', href: START.loginUrl }, 'ادخل بحساب جوجل') : h('div', { cls: 'card' }, 'لينك الدخول لسه مش مكتوب في الإعدادات.'), IDS.ks.length ? h('button', { cls: 'btn', on: enter }, 'افتح شقتي') : null));
}
function localToday() { var t = new Date(); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }
function boardHome() {
  nav(BRD, 'الرئيسية');
  load('home', {}, function (d, kept) {
    HOME = d; if (kept) d.today = localToday();
    var i = d.stages.indexOf(d.stage), stageErr = errBox();
    var phase = h('div', { cls: 'card stack' }, h('div', { cls: 'row' }, h('strong', {}, 'المرحلة: ' + d.stage), h('span', { cls: 'muted' }, 'اتراجع ' + d.checked + ' من ' + d.units.length)), h('div', { cls: 'bar' }, h('i', { style: 'width:' + Math.round(d.checked / d.units.length * 100) + '%' })),
      d.todo ? h('strong', {}, 'مراجعة بيانات 2026') : null, d.todo ? reviewDoors(d.todo) : h('button', { cls: 'btn main', on: function () { sheetPage(); } }, 'راجع بيانات 2026'),
      d.me.role === 'مسؤول' && i < 2 ? h('button', { cls: 'btn', on: function () {
        formPage(i === 0 ? 'افتح للسكان' : 'خلّص المراجعة', h('div', { cls: 'card warn' }, i === 0 ? 'السكان هيراجعوا بيانات شققهم. اتراجع لحد دلوقتي ' + d.checked + ' من ' + d.units.length + '.' : '«مين دفع» هتظهر لكل اللي معاه لينك.'), stageErr,
          action('أيوه، كمّل', 'main', function () { return call('setStage', { stage: d.stages[i + 1] }).then(boardHome); }, stageErr));
      } }, i === 0 ? 'افتح للسكان' : 'خلّص المراجعة') : null, i === 0 ? h('div', { cls: 'muted' }, 'محدش يشوف حاجة غير اللي توافق على طلبه.') : null);
    var body = h('div', { cls: 'pad' }, d.reviews ? h('button', { cls: 'btn bad', on: revPage }, 'غلطات بلّغ عنها السكان (' + d.reviews + ')') : null, d.stage === d.stages[2] ? null : phase, h('div', { cls: 'stack' }, h('button', { cls: 'btn main', on: function () { payPage(); } }, 'استلمت فلوس'),
      h('div', { cls: 'two' }, h('button', { cls: 'btn', on: spendPage }, 'صرفت فلوس'), h('button', { cls: 'btn', on: givePage }, 'سلّمت عهدة'))));
    d.handovers.forEach(function (x) {
      var mine = x.to === d.me.name, err = errBox();
      function ans(act) { return function () { return call('answerGive', { id: x.id, act: act }).then(boardHome); }; }
      body.append(h('div', { cls: 'card warn stack' }, mine ? x.from + ' بيسلّمك ' + money(x.amount) + ' جنيه. الفلوس مش هتتنقل على عهدتك غير لما تأكد.' : 'مستنيين ' + x.to + ' يأكد استلام ' + money(x.amount) + ' جنيه.',
        mine ? h('div', { cls: 'two' }, action('أكد إني استلمتها', 'main', ans('مؤكد'), err), action('ما استلمتش', 'bad', ans('مرفوض'), err)) : action('إلغي التسليم', 'bad', ans('ملغي'), err), err));
    });
    body.append(h('section', {}, h('h2', {}, 'الفلوس مع مين؟'), h('div', { cls: 'card list' }, d.members.map(function (m) { return row(m.name + (m.name === d.me.name ? ' (إنت)' : ''), money(m.amount), m.amount < 0 ? 'due' : ''); }), h('div', { cls: 'row' }, h('strong', {}, 'الإجمالي'), h('strong', {}, money(d.total))))));
    body.append(h('div', { cls: 'card list' }, row('طلبات دخول مستنية', d.requests), row('غلطات لسه ما اتحلتش', d.reviews), row('وحدات أكدت بيانات 2026', d.confirmed + ' من ' + d.units.length)));
    body.append(h('button', { cls: 'btn', on: function () { yearPage(); } }, 'شوف حسابات العمارة'), h('button', { cls: 'btn', on: revPage }, 'ملاحظات السكان')); if (d.me.owner) body.append(h('button', { cls: 'btn', on: logPage }, 'سجل الحركات (ليك إنت بس)')); var inst = installLink('ثبّت الأبلكيشن', boardHome); if (inst) body.append(inst);
    if (d.last.length) body.append(h('section', {}, h('h2', {}, 'آخر الحركات'), h('div', { cls: 'card list' }, d.last.map(function (r) {
      return h('div', { cls: 'row' }, h('div', {}, (r.cancels ? 'إلغاء ' : '') + r.type + (r.unit ? ' ' + uName(r.unit) : ''), h('div', { cls: 'muted' }, 'إيصال ' + r.receipt + '، ' + r.date + '، ' + r.holder + (r.note ? '، ' + r.note : ''))),
        h('div', { style: 'text-align:left' }, h('div', { cls: 'num' }, money(r.amount)), r.cancelled ? h('span', { cls: 'muted' }, 'اتلغى') : r.canCancel ? h('button', { style: 'border:0;background:none;color:var(--due);padding:8px 0;text-decoration:underline', on: function () { cancelPage(r); } }, 'إلغاء') : null));
    }))));
    show(switcher() || '', h('div', { cls: 'top dark' }, h('div', { cls: 'row' }, h('h1', {}, 'أهلاً ' + d.me.name), h('button', { style: 'border:0;background:none;color:#fff;padding:10px 0;text-decoration:underline', on: askOut }, 'خروج')),
      h('small', {}, d.mine < 0 ? 'ليك عند الصندوق' : 'العهدة اللي معاك'), h('div', { cls: 'big' }, money(Math.abs(d.mine)) + ' جنيه')), body);
  });
}
function formPage(title) { nav(BRD); var kids = [].slice.call(arguments, 1); show(h('div', { cls: 'pad' }, h('div', { cls: 'row' }, h('h1', {}, title), h('button', { cls: 'btn', style: 'width:auto', on: boardHome }, 'رجوع')), h('div', { cls: 'stack' }, kids))); }
function amountInput(v) { return h('input', { inputmode: 'numeric', autocomplete: 'off', value: v || '' }); }
function lastPay(a) { var gone = a.payments.map(function (p) { return p.cancels; }), p = a.payments.filter(function (x) { return !x.cancels && gone.indexOf(x.receipt) < 0; })[0];
  if (!p) return null; var sum = a.payments.filter(function (x) { return x.receipt === p.receipt; }).reduce(function (s, x) { return s + x.amount; }, 0);
  return h('div', { cls: 'muted' }, 'آخر دفعة: ' + money(sum) + ' جنيه يوم ' + dates(p.date) + '، إيصال ' + p.receipt); }
function payPage(unit) {
  var err = errBox(), req = newReq(), box = h('div', { cls: 'stack' });
  var u = select([['', 'اختار الوحدة']].concat(HOME.units.map(function (x) { return [x, uName(x)]; })), unit || '');
  function pick() {
    if (!u.value) return box.replaceChildren();
    var want = u.value; box.replaceChildren(h('p', {}, 'بيحمّل...'));
    call('unitInfo', { unit: want }).then(function (a) {
      if (u.value !== want) return;
      var inputs = {}, total = h('strong', {}, ''), after = h('div', { cls: 'muted' }), date = h('input', { type: 'date', max: HOME.today, value: HOME.today }), way = select(['كاش', 'إنستاباي']);
      function sum() { var t = 0, am = {}; HOME.funds.forEach(function (f) { am[f] = Number(digits(inputs[f].value).replace(/[,٬\s]/g, '')) || 0; t += am[f]; }); total.textContent = money(t) + ' جنيه'; var u = t ? untilAfter(a, am) : ''; after.textContent = u ? 'بعد الدفعة دي مسدد حتى ' + mName(u) : ''; }
      var rated = a.free ? [] : a.parts.filter(function (p) { return p.rate; }), many = select([['', 'اكتب المبلغ بنفسك']].concat([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) { return [n, n === 1 ? 'شهر واحد' : n === 2 ? 'شهرين' : n + (n < 11 ? ' شهور' : ' شهر')]; })), '');
      many.addEventListener('change', function () { var n = Number(many.value); if (!n) return; rated.forEach(function (p) {
        var t = a.review || !p.until ? n * p.rate : Math.max(0, p.plan.slice(0, n).reduce(function (s, x) { return s + x[1]; }, 0) - p.left); inputs[p.fund].value = t; }); sum(); });
      var fields = HOME.funds.map(function (f) {
        var p = a.parts.filter(function (x) { return x.fund === f; })[0], i = amountInput(!a.review && p && p.due > 0 ? p.due : '');
        inputs[f] = i; i.addEventListener('input', function () { many.value = ''; sum(); }); return field(f, i);
      });
      sum();
      box.replaceChildren(h('div', { cls: 'card' + (a.review ? ' warn' : '') }, a.review ? 'حساب الوحدة دي تحت المراجعة. سجّل اللي استلمته، والمتأخرات تتظبط بعدين.' : (a.until ? 'مسددة حتى ' + mName(a.until) + '. ' : '') + (a.due > 0 ? 'عليها ' + money(a.due) + ' جنيه' : 'مفيش عليها حاجة'), lastPay(a)),
        rated.length ? field('هيدفع كام شهر؟', many) : null, h('div', { cls: 'two' }, fields), h('div', { cls: 'two' }, field('دفع إزاي؟', way), field('التاريخ', date)),
        h('div', { cls: 'card row' }, h('div', {}, 'استلمها: ' + HOME.me.name + ' (إنت)', after), total), err,
        action('سجّل الدفعة', 'main', function () {
          var am = {}; HOME.funds.forEach(function (f) { am[f] = inputs[f].value.trim(); });
          return send(false); function send(sure) { return call('pay', { req: req, unit: want, amounts: am, method: way.value, date: date.value, sure: sure }).then(function (r) {
            formPage('الدفعة اتسجلت', h('div', { cls: 'card list' }, row('رقم الإيصال', r.receipt), row('الوحدة', uName(want)), row('المبلغ', money(r.total) + ' جنيه', 'ok'), r.doc && r.doc.until ? row('مسددة حتى', mName(r.doc.until), 'ok') : null),
              r.people.length ? h('div', { cls: 'muted' }, 'الإيصال ظهر عند الساكن في الأبلكيشن. لو حابب تبعته كمان:') : h('div', { cls: 'card' }, 'محدش من الشقة دي على الأبلكيشن لسه. تقدر تحفظ الإيصال صورة وتبعته.'),
              sendButtons(r.doc, uName(want), r.people), h('button', { cls: 'btn', on: function () { receiptPage(r.doc, uName(want), boardHome, r.people); } }, 'شوف الإيصال'),
              h('button', { cls: 'btn', on: function () { payPage(); } }, 'سجّل دفعة تانية'));
          }, function (e) { if (!e.ask) throw e; askCard(err, e.ask, 'دي دفعة جديدة، سجّلها', function () { return send(true); }); }); }
        }, err));
    }, function (e) { box.replaceChildren(h('div', { cls: 'err' }, e.message)); });
  }
  u.addEventListener('change', pick);
  formPage('استلمت فلوس', field('الوحدة', u), box); pick();
}
/* سؤال قبل التكرار: الفورم بيفضل مكانه بأرقامه، وهو يختار */
function dates(s) { return String(s).replace(/(\d{4})-(\d\d)-(\d\d)/g, function (x, y, m, d) { return Number(d) + ' ' + mName(y + '-' + m); }); }
function askCard(err, lines, yes, go) {
  var form = [].slice.call(document.getElementById('app').children), e2 = errBox();
  function back() { var app = document.getElementById('app'); app.replaceChildren.apply(app, form); err.textContent = ''; window.scrollTo(0, 0); }
  show(h('div', { cls: 'pad' }, h('h1', {}, 'استنى، متأكد؟'), h('div', { cls: 'card warn stack' }, lines.map(function (x) { return h('div', {}, dates(x)); })), e2,
    action(yes, 'main', go, e2), h('button', { cls: 'btn', on: back }, 'لأ، ارجع')));
}
function spendPage(back, month) {
  if (typeof back !== 'function') back = boardHome;
  if (!HOME) return call('home').then(function (d) { HOME = d; spendPage(back, month); }, function (e) { toast(e.message); });
  var err = errBox(), req = newReq(), a = amountInput(), n = h('input', { maxlength: 200, placeholder: 'مثلاً: 4 لمبات للمدخل' }), c = select(HOME.cats), f = select(HOME.funds.slice(0, 2).concat(['نص ونص'], HOME.funds.slice(2))), d = h('input', { type: 'date', max: HOME.today, value: month && month < HOME.today.slice(0, 7) ? month + '-' + new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate() : HOME.today });
  formPage('صرفت فلوس', field('المبلغ', a), field('اتصرف على إيه؟', n), h('div', { cls: 'two' }, field('البند', c), field('من صندوق', f)), field('التاريخ', d), h('div', { cls: 'muted' }, '«نص ونص» بتقسم المبلغ على العمارة والأسانسير، زي شحن العداد.'), err,
    action('سجّل المصروف', 'main', function () {
      var x = { req: req, amount: a.value, note: n.value, cat: c.value, fund: f.value, date: d.value };
      return call('spend', x).then(back, function (e) { if (!e.ask) throw e; askCard(err, e.ask, 'ده مصروف جديد، سجّله', function () { x.sure = true; return call('spend', x).then(back); }); });
    }, err));
}
function givePage() {
  var err = errBox(), a = amountInput(), to = select(HOME.members.filter(function (m) { return m.name !== HOME.me.name; }).map(function (m) { return m.name; }));
  formPage('سلّمت عهدة', field('سلّمتها لمين؟', to), field('المبلغ', a), h('div', { cls: 'muted' }, 'هتفضل على عهدتك لحد ما يأكد إنه استلمها.'), err,
    action('سجّل التسليم', 'main', function () { return call('give', { to: to.value, amount: a.value }).then(boardHome); }, err));
}
function cancelPage(r) {
  var err = errBox(), req = newReq(), w = h('input', { maxlength: 200 });
  formPage('إلغاء إيصال ' + r.receipt, h('div', { cls: 'card' }, r.type + (r.unit ? ' ' + uName(r.unit) : '') + ' بمبلغ ' + money(r.amount) + ' جنيه. الإيصال هيفضل موجود، وهتتسجل حركة عكسه.'), field('السبب', w), err,
    action('إلغي الإيصال', 'bad', function () { return call('cancel', { req: req, receipt: r.receipt, why: w.value }).then(boardHome); }, err));
}
function logPage() {
  nav(BRD); deep(true);
  load('activity', {}, function (d) {
    var q = h('input', { autocomplete: 'off', placeholder: 'رقم شقة، اسم، أو رقم إيصال' }), k = select([['', 'كل حاجة'], ['فلوس', 'الفلوس'], ['دخول', 'دخول السكان'], ['مراجعة', 'المراجعة'], ['تعديل', 'التعديلات']]), list = h('div', { cls: 'card list' }), more = h('div', { cls: 'muted' }), max = 40;
    var next = h('button', { cls: 'btn', on: function () { max += 40; draw(); } }, 'هات أكتر');
    function draw() {
      var w = digits(q.value).trim().toLowerCase(), hit = d.items.filter(function (x) { return (!k.value || x.kind === k.value) && (!w || ((x.unit ? uName(x.unit) + ' ' : '') + x.who + ' ' + x.text).toLowerCase().indexOf(w) >= 0); });
      list.replaceChildren.apply(list, hit.length ? hit.slice(0, max).map(function (x) { return h('div', { cls: 'row', style: 'display:block' }, h('div', {}, x.unit ? h('strong', {}, uName(x.unit) + ': ') : null, dates(x.text)), h('div', { cls: 'muted' }, x.who + '، ' + dates(x.at))); }) : [h('p', {}, 'مفيش حاجة هنا.')]);
      next.hidden = hit.length <= max; more.textContent = d.total > d.items.length ? 'بيظهر آخر ' + d.items.length + ' حركة. الباقي في الشيت.' : '';
    }
    q.addEventListener('input', function () { max = 40; draw(); }); k.addEventListener('change', function () { max = 40; draw(); }); draw();
    show(h('div', { cls: 'pad' }, h('div', { cls: 'row' }, h('h1', {}, 'سجل الحركات'), h('button', { cls: 'btn', style: 'width:auto', on: boardHome }, 'رجوع')), field('دوّر', q), field('النوع', k), list, next, more));
  });
}
function openedPage(r, name, phone, units) {
  subPage('تمت الموافقة', reqPage, h('div', { cls: 'card stack' }, h('strong', { cls: 'ok', style: 'font-size:18px' }, '✓ ' + units.map(uName).join(' و') + ' اتفتحت لـ' + name), h('div', {}, 'أول ما يفتح الأبلكيشن هيلاقي حسابه. مش لازم تعمل حاجة تانية.')),
    h('button', { cls: 'btn main', on: reqPage }, 'خلاص'),
    h('div', { cls: 'muted', style: 'margin-top:8px' }, 'عايز تبلّغه؟ ده اختياري.'),
    h('div', { cls: 'two' }, h('a', { cls: 'btn', href: r.wa, target: '_blank', rel: 'noopener' }, 'واتساب'), h('a', { cls: 'btn', href: 'tel:+' + phone, target: '_blank' }, 'اتصل بيه')));
  nav(BRD, 'الطلبات');
}
function linkReady(r, name, back) {
  PENDAT = 0;
  var go = back || reqPage;
  subPage('اللينك جاهز', go, h('div', { cls: 'card' }, 'ابعته دلوقتي لـ' + name + '. مش هيظهر تاني، ولو ضاع تقدر تعمل غيره.'),
    h('a', { cls: 'btn main', href: r.wa, target: '_blank', rel: 'noopener' }, 'ابعت اللينك على واتساب'));
  if (!back) nav(BRD, 'الطلبات');
}
function reqPage() {
  nav(BRD, 'الطلبات');
  load('requests', {}, function (d) {
    var body = h('div', { cls: 'pad' }, h('h1', {}, 'طلبات الدخول'));
    if (!d.waiting.length) body.append(h('div', { cls: 'card' }, 'مفيش طلبات مستنية.'));
    var groups = {}, order = [];
    d.waiting.forEach(function (r) { if (!groups[r.group]) { groups[r.group] = []; order.push(r.group); } groups[r.group].push(r); });
    if (PEND) { PEND['الطلبات'] = order.length; badges(); }
    order.forEach(function (g) {
      var list = groups[g], r = list[0], many = list.length > 1, err = errBox(), own = list.every(function (x) { return x.own; });
      var ticks = list.map(function (x) { var c = h('input', { type: 'checkbox' }); c.checked = true; return { id: x.id, box: c, el: h('label', { cls: 'check' }, c, uName(x.unit)) }; });
      function send(more) { return function () {
        var ids = ticks.filter(function (x) { return !many || x.box.checked; }).map(function (x) { return x.id; }); if (!ids.length) { err.textContent = 'اختار شقة واحدة على الأقل.'; return; }
        return call('answerRequest', Object.assign({ ids: ids, approve: true }, more)).then(function (x) { PENDAT = 0; if (more.approve === false) return reqPage(); if (x.opened) return openedPage(x, r.name, r.phone, list.filter(function (y) { return ids.indexOf(y.id) >= 0; }).map(function (y) { return y.unit; })); linkReady(x, r.name); });
      }; }
      var has = list.filter(function (x) { return x.has.length; });
      body.append(h('div', { cls: 'card stack' }, h('div', { cls: 'row' }, h('strong', { style: 'font-size:18px' }, r.name), h('span', { cls: 'muted' }, r.kind)), h('div', { cls: 'row' }, h('a', { href: 'tel:+' + r.phone, dir: 'ltr', target: '_blank' }, '+' + r.phone), h('span', { cls: 'muted' }, r.at)),
        many ? h('div', {}, ticks.map(function (x) { return x.el; })) : h('strong', {}, uName(r.unit)),
        has.length ? h('div', { cls: 'card warn' }, has.map(function (x) { return uName(x.unit) + ' عليها: ' + x.has.join('، ') + '. '; }), 'لو ده ساكن جديد بدله، دوس «ساكن جديد». لو من نفس البيت، دوس «موافقة».') : h('div', { cls: 'muted' }, 'اتأكد إن الاسم والرقم بتوع الساكن قبل ما توافق.'),
        h('div', { cls: 'two' }, action(many ? 'وافق على المختار' : 'موافقة', 'main', send({}), err), action('رفض', 'bad', send({ approve: false }), err)),
        has.length ? action('ساكن جديد، واقفل القديم', '', send({ replace: true }), err) : null,
        HOME && HOME.me.role === 'مسؤول' ? action('موافقة، ويراجع كشف 2026 كمان', '', send({ reviewer: true }), err) : null,
        own ? action('مش متأكد؟ ابعتله اللينك على واتساب', '', send({ viaWa: true }), err) : null, err));
    });
    show(body);
  });
}

/* ===== إدارة الشقق ===== */
var MANAGE = null, FIND = '', ONLY = '';
function managePage() {
  nav(BRD, 'الشقق');
  load('manage', {}, function (d) {
    MANAGE = d;
    var q = h('input', { value: FIND, autocomplete: 'off', placeholder: 'مثلاً 504' }), list = h('div', { cls: 'card', style: 'padding:0 16px' }), more = h('div', { cls: 'muted' });
    var all = d.units.map(function (u) { var inUse = u.people.length, kind = u.state === 'late' ? 'late' : u.state === 'paid' && u.until > d.now ? 'ahead' : '';
      return { kind: kind, until: u.until, text: (uName(u.unit) + ' ' + u.people.map(function (p) { return p.name + ' ' + p.phone; }).join(' ')).toLowerCase(), make: function () {
        return h('button', { cls: 'item', on: function () { unitPage(u.unit); } }, h('div', {}, h('strong', { style: 'font-size:17px' }, uName(u.unit)), h('div', { cls: 'muted' }, inUse ? u.people.map(function (p) { return p.name + '، ' + p.kind; }).join(' + ') : 'محدش دخل لسه'), /^[3-9]\d\d$/.test(u.unit) && !u.lift ? h('div', { cls: 'muted' }, 'مش مشتركة في الأسانسير') : null, u.hist && u.hist.label !== 'منتظمة' ? histTag(u.hist) : null),
          h('div', { style: 'text-align:left;white-space:nowrap' }, h('div', { cls: kind === 'late' ? 'due' : kind === 'ahead' ? 'ok' : u.state === 'paid' ? '' : 'muted', style: 'font-weight:500' }, u.state === 'free' ? 'معفية' : u.state === 'review' ? 'تحت المراجعة' : u.until ? mName(u.until) : 'مش محدد'), u.due > 0 && u.state === 'late' ? h('div', { cls: 'muted' }, 'عليها ' + money(u.due)) : null)); } }; });
    var CH = [['', 'الكل'], ['late', 'متأخر'], ['ahead', 'مقدم']], chips = h('div', { cls: 'chips' }), max = 8, next = h('button', { cls: 'btn', on: function () { max += 30; draw(); } }, 'هات أكتر');
    CH.forEach(function (c) { var n = c[0] ? all.filter(function (x) { return x.kind === c[0]; }).length : all.length; chips.append(h('button', { 'data-c': c[0], on: function () { ONLY = c[0]; max = 8; draw(); } }, c[1] + ' (' + n + ')')); });
    function draw() {
      FIND = q.value; var w = digits(FIND).trim().toLowerCase();
      var hit = all.filter(function (x) { return x.text.indexOf(w) >= 0 && (!ONLY || x.kind === ONLY); });
      if (ONLY === 'late') hit.sort(function (a, b) { return a.until < b.until ? -1 : a.until > b.until ? 1 : 0; });
      chips.childNodes.forEach(function (b) { b.dataset.c === ONLY ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); });
      list.replaceChildren.apply(list, hit.length ? hit.slice(0, max).map(function (x) { return x.make(); }) : [h('p', {}, 'مفيش شقة هنا.')]);
      next.hidden = hit.length <= max; more.textContent = hit.length > max ? 'وفيه ' + (hit.length - max) + ' كمان' : '';
    }
    q.addEventListener('input', draw); draw();
    var boss = d.me.role === 'مسؤول';
    show(h('div', { cls: 'pad' }, h('div', { cls: 'row' }, h('h1', {}, 'إدارة الشقق'), h('span', { cls: 'muted' }, d.units.filter(function (u) { return u.people.length; }).length + ' شغالة من ' + d.units.length)), field('دوّر برقم الشقة أو الاسم', q), chips, h('div', { cls: 'stack' }, h('div', { cls: 'row muted' }, h('span', {}, 'الشقة'), h('span', {}, 'مسدد حتى')), list, more, next),
      h('section', {}, h('h2', {}, 'مين بيدير الأبلكيشن؟'), h('div', { cls: 'card', style: 'padding:0 16px' }, d.members.map(function (m) {
        var can = boss && !m.owner; return h(can ? 'button' : 'div', { cls: 'item', style: can ? '' : 'cursor:default', on: can ? function () { memberPage(m); } : function () {} }, h('span', {}, m.name + (m.name === d.me.name ? ' (إنت)' : '')), h('span', { cls: m.on ? '' : 'due' }, m.on ? m.role : 'اتشال'));
      }), boss ? h('button', { cls: 'item', style: 'justify-content:center;color:var(--deep);font-weight:700', on: function () { addMember(d); } }, 'ضيف حد للمجلس') : null))));
  });
}
function subPage(title, back) { nav(BRD, 'الشقق'); deep(true); show(h('div', { cls: 'pad' }, h('div', { cls: 'row' }, h('h1', {}, title), h('button', { cls: 'btn', style: 'width:auto', on: back }, 'رجوع')), h('div', { cls: 'stack' }, [].slice.call(arguments, 2)))); }
function pickBtn(title, sub, go) { return h('button', { cls: 'pick', on: go }, h('strong', {}, title), sub ? h('span', {}, sub) : null); }
function unitPage(unit) {
  nav(BRD, 'الشقق');
  load('unitPage', { unit: unit }, function (a) {
    var here = function () { unitPage(unit); }, p = a.people, rate = a.free ? 'معفية' : money((a.needs[0] || 0) + (a.needs[1] || 0)) + ' في الشهر';
    function who(title, go) { if (p.length === 1) return go(p[0]); subPage(title, here, h('div', {}, 'مين فيهم؟'), p.map(function (x) { return pickBtn(x.name, x.kind + '، ' + x.phone, function () { go(x); }); })); }
    subPage(a.label, managePage,
      h('div', { cls: 'card list' }, p.length ? p.map(function (x) { return h('div', { cls: 'row' }, h('div', {}, h('strong', {}, x.name), h('div', { cls: 'muted' }, x.kind)), h('a', { href: 'tel:+' + x.phone, dir: 'ltr' }, '+' + x.phone)); }) : h('div', { cls: 'row' }, 'محدش دخل لسه'),
        row('الصيانة', rate), /^[3-9]\d\d$/.test(a.unit) || a.lift ? row('الأسانسير', a.lift ? 'مشتركة' : 'مش مشتركة') : null, a.free || a.review ? null : row('مسددة حتى', a.until ? mName(a.until) : 'مش محدد', a.due > 0 ? 'due' : 'ok'), a.free ? null : row('عليها', a.review ? 'تحت المراجعة' : a.due > 0 ? money(a.due) + ' جنيه' : 'مفيش', a.due > 0 || a.review ? 'due' : 'ok'), !a.review && a.due > 0 && splitBox(a) ? h('div', { cls: 'row' }, splitBox(a)) : null),
      a.hist ? h('div', { cls: 'card' }, histBox(a.hist, 'الدفع (للمجلس بس)')) : null,
      h('h2', { style: 'margin:8px 0 0' }, 'إيه اللي حصل؟'),
      p.length ? pickBtn('الساكن اتغيّر', 'باع، أو مستأجر جديد', function () { residentPage(a, true, here); }) : null,
      p.length ? pickBtn('مش عارف يدخل', 'ابعتله لينك جديد، والقديم يقفل', function () { who('مش عارف يدخل', function (x) { renewPage(x, here); }); }) : null,
      p.length ? pickBtn('رقمه أو اسمه اتغيّر', null, function () { who('رقمه أو اسمه اتغيّر', function (x) { personPage(x, here); }); }) : null,
      pickBtn(p.length ? 'ضيف حد تاني على نفس الشقة' : 'ضيف الساكن', p.length ? 'زي الزوجة، أو المالك مع المستأجر' : 'واعمله لينك وابعته على واتساب', function () { residentPage(a, false, here); }),
      MANAGE && MANAGE.me.role === 'مسؤول' && p.some(function (x) { return !x.member; }) ? pickBtn('ضيفه للمجلس', 'يظهر عنده زرار إدارة العمارة', function () { var l = p.filter(function (x) { return !x.member; }); if (l.length === 1) return promotePage(l[0], here); subPage('ضيفه للمجلس', here, h('div', {}, 'مين فيهم؟'), l.map(function (x) { return pickBtn(x.name, x.kind + '، ' + x.phone, function () { promotePage(x, here); }); })); }) : null,
      /^[3-9]\d\d$/.test(a.unit) || a.lift ? pickBtn(a.lift ? 'مش مشترك في الأسانسير' : 'اشترك في الأسانسير', a.lift ? 'نوقف صيانة الأسانسير عنه' : 'نحسب عليه صيانة الأسانسير من الشهر ده', function () { liftPage(a, here); }) : null,
      pickBtn('الصيانة اتغيرت أو اتعفى', null, function () { ratePage(a, here); }),
      pickBtn('«مسدد حتى» مش مظبوط', 'صلّح الشهر بعد ما تتأكد', function () { fixPage(unit, here); }), receiptsList(a.receipts, a.label, here, p));
  });
}
function residentPage(a, change, back) {
  var err = errBox(), n = h('input', { maxlength: 60 }), p = h('input', { inputmode: 'tel', dir: 'ltr', placeholder: '01xxxxxxxxx' }), k = select(['مالك', 'مستأجر'], 'مستأجر');
  var out = change ? a.people.map(function (x) { var c = h('input', { type: 'checkbox' }); c.checked = a.people.length === 1; return { id: x.id, box: c, el: h('label', { cls: 'check' }, c, x.name + ' (' + x.kind + ')') }; }) : [];
  subPage(change ? 'الساكن اتغيّر' : 'ضيف ساكن', back, h('div', { cls: 'muted' }, a.label),
    change ? h('div', { cls: 'card warn' }, a.review ? 'حساب الشقة تحت المراجعة. ' : a.due > 0 ? h('strong', {}, 'على الشقة ' + money(a.due) + ' جنيه. ') : 'مفيش حاجة على الشقة. ', 'الساكن الجديد هيشوف اللي على الشقة بس، مش دفعات اللي قبله ولا اسمه.') : null,
    change ? h('div', { cls: 'card' }, h('strong', {}, 'مين اللي مشي؟'), out.map(function (o) { return o.el; })) : null,
    field(change ? 'اسم الساكن الجديد' : 'الاسم', n), field('رقم الموبايل', p), field('هو', k), err,
    action(change ? 'غيّر الساكن واعمل اللينك' : 'ضيفه واعمل اللينك', 'main', function () {
      var gone = out.filter(function (o) { return o.box.checked; }).map(function (o) { return o.id; });
      if (change && !gone.length) { err.textContent = 'اختار مين اللي مشي.'; return; }
      return call('newResident', { unit: a.unit, name: n.value, phone: p.value, kind: k.value, leaving: gone, fresh: change }).then(function (r) { linkReady(r, n.value, back); });
    }, err));
}
function renewPage(x, back) {
  var err = errBox();
  subPage('لينك جديد لـ' + x.name, back, h('div', { cls: 'card' }, 'اللينك القديم هيقفل على طول، والجديد هيتبعت على ', h('b', { dir: 'ltr' }, '+' + x.phone), '. لو الرقم ده غلط، صلّحه الأول.'), err,
    action('اعمل لينك جديد', 'main', function () { return call('renewLink', { id: x.id }).then(function (r) { linkReady(r, x.name, back); }); }, err));
}
function personPage(x, back) {
  var err = errBox(), nf = nameFields(x.name, true), p = h('input', { inputmode: 'tel', dir: 'ltr', value: '+' + x.phone });
  subPage('بيانات ' + x.name, back, field('اللقب', nf.title), field('الاسم', nf.name), field('رقم الموبايل', p), err,
    action('احفظ', 'main', function () { var nb = nf.bad(); if (nb) { err.textContent = nb; return; } return call('editPerson', { id: x.id, name: nf.get(), phone: p.value }).then(back); }, err),
    pickBtn('مشي ومفيش حد مكانه', 'هنقفل اللينك بتاعه بس', function () { var e2 = errBox(); subPage('اقفل لينك ' + x.name, back, h('div', { cls: 'card warn' }, x.name + ' مش هيقدر يفتح الأبلكيشن. الحساب والمتأخرات هيفضلوا على الشقة.'), e2, action('اقفل اللينك', 'bad', function () { return call('renewLink', { id: x.id, stop: true }).then(back); }, e2)); }));
}
function liftPage(a, back) {
  var err = errBox();
  subPage(a.lift ? 'مش مشترك في الأسانسير' : 'اشترك في الأسانسير', back, h('div', { cls: 'card' }, a.label + (a.lift ? ' مش هتتحسب عليها صيانة أسانسير. اللي اتدفع قبل كده مش هيتغيّر.' : ' هتتحسب عليها صيانة الأسانسير من الشهر ده.')), err,
    action('احفظ', 'main', function () { return call('setLift', { unit: a.unit, on: !a.lift }).then(back); }, err));
}
function ratePage(a, back) {
  var err = errBox(), b = amountInput(String(a.needs[0] || 0)), e = amountInput(String(a.needs[1] || 0)), f = select([['', 'أيوه'], ['1', 'لا، معفية']], a.free ? '1' : ''), t = new Date(), m = t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2), nx = new Date(t.getFullYear(), t.getMonth() + 1, 1), m2 = nx.getFullYear() + '-' + ('0' + (nx.getMonth() + 1)).slice(-2);
  var from = select([[m2, mName(m2)], [m, mName(m)]]), rest = h('div', { cls: 'stack' }, h('div', { cls: 'two' }, field('العمارة في الشهر', b), field('الأسانسير في الشهر', e)), field('من شهر', from), h('div', { cls: 'muted' }, 'الشهور القديمة هتفضل بالسعر القديم. ولو زوّدت الصيانة واللي ساكن دافع مقدم، الزيادة هتبدأ بعد آخر شهر دفعه.'));
  function flip() { rest.hidden = !!f.value; } f.addEventListener('change', flip); flip();
  subPage('صيانة ' + a.label, back, field('عليها صيانة؟', f), rest, err,
    action('احفظ', 'main', function () { return call('setRates', { unit: a.unit, bld: b.value, elev: e.value, from: from.value, free: !!f.value }).then(function (x) {
      var l = Object.keys(x.starts || {}).filter(function (k) { return x.starts[k] > from.value; }); if (!l.length || f.value) return back();
      subPage('اتحفظت', back, h('div', { cls: 'card' }, l.map(function (k) { return h('div', {}, 'صيانة ' + k + ': دافع مقدم، فالسعر الجديد هيبدأ من ' + mName(x.starts[k]) + '.'); })));
    }); }, err));
}
var ROLES = [['عضو', 'عضو: يسجل فلوس ويدير الشقق'], ['مراجع', 'مراجع: يراجع كشف 2026 بس'], [DATAROLE, 'بيانات الشقق: المقفول والمفتوح والأسماء'], ['مسؤول', 'مسؤول: كل حاجة، ويضيف أعضاء']];
/* نختار من السكان اللي دخلوا الأبلكيشن: الاسم والموبايل عندنا أصلاً */
function plainName(s) { return s.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim().toLowerCase(); }
function addMember(d) {
  var seen = {}, all = [], here = function () { addMember(d); };
  d.units.forEach(function (u) { u.people.forEach(function (x) {
    if (d.members.some(function (m) { return m.on && (plainName(splitName(m.name)[1]) === plainName(splitName(x.name)[1]) || (m.phone && m.phone === x.phone) || (m.owner && plainName(splitName(x.name)[1]).indexOf(plainName(splitName(m.name)[1])) === 0)); })) return;
    var key = x.name + '|' + x.phone; if (seen[key]) return seen[key].units.push(u.unit); all.push(seen[key] = { x: x, units: [u.unit] });
  }); });
  var q = h('input', { autocomplete: 'off', placeholder: 'مثلاً 504' }), list = h('div', { cls: 'card', style: 'padding:0 16px' });
  function draw() {
    var w = plainName(digits(q.value)), hit = all.filter(function (p) { return !w || plainName(p.x.name).indexOf(w) >= 0 || p.units.some(function (u) { return u.toLowerCase().indexOf(w) === 0; }); });
    list.replaceChildren.apply(list, hit.length ? hit.map(function (p) { return h('button', { cls: 'item', on: function () { promotePage(p.x, here); } }, h('div', {}, h('strong', {}, p.x.name), h('div', { cls: 'muted' }, p.units.map(uName).join('، ')))); }) : [h('p', {}, all.length ? 'مش لاقيينه. لازم يكون دخل الأبلكيشن الأول.' : 'محدش من السكان دخل الأبلكيشن لسه.')]);
  }
  q.addEventListener('input', draw); draw();
  subPage('ضيف حد للمجلس', managePage, field('رقم الشقة أو الاسم', q), list, h('button', { cls: 'btn', on: function () { memberPage(null); } }, 'مش ساكن على الأبلكيشن؟ ابعتله دعوة'));
}
function promotePage(x, back) {
  var err = errBox(), r = select(ROLES, 'عضو');
  subPage('ضيف ' + x.name + ' للمجلس', back, field('يقدر يعمل إيه؟', r), h('div', { cls: 'card' }, 'مش محتاج دعوة ولا لينك. أول ما يفتح الأبلكيشن، هيلاقي زرار «إدارة العمارة» جنب شقته.'), err,
    action('ضيفه للمجلس', 'main', function () { return call('promote', { id: x.id, role: r.value }).then(managePage); }, err));
}
function memberPage(m) {
  var err = errBox(), nf = nameFields('', true), p = h('input', { inputmode: 'tel', dir: 'ltr', placeholder: '01xxxxxxxxx', value: m && m.phone ? '+' + m.phone : '' }), r = select(ROLES, m ? m.role : 'عضو');
  function save(on, quiet) { return function () { var nb = m ? '' : nf.bad(); if (nb) { err.textContent = nb; return; } return call('saveMember', { name: m ? m.name : nf.get(), phone: p.value, role: r.value, on: on, isNew: !m, quiet: quiet }).then(function (x) {
    if (!on || quiet) return managePage();
    subPage('الدعوة جاهزة', managePage, h('div', { cls: 'card' }, 'ابعتها دلوقتي لـ' + (m ? m.name : nf.get()) + '. بتشتغل مرة واحدة، ولمدة يومين.'), h('a', { cls: 'btn main', href: x.wa, target: '_blank', rel: 'noopener' }, 'ابعت الدعوة على واتساب'));
  }); }; }
  subPage(m ? m.name : 'ضيف حد جديد', managePage, m ? null : field('اللقب', nf.title), m ? null : field('الاسم', nf.name), field('رقم الموبايل', p), field('يقدر يعمل إيه؟', r), m ? h('div', { cls: 'muted' }, 'الاسم ثابت عشان الفلوس متسجلة بيه.') : null, err,
    m ? action('احفظ', 'main', save(true, true), err) : h('div', { cls: 'muted' }, 'لو ساكن معاه الأبلكيشن، ضيفه من صفحة شقته من غير دعوة.'),
    action(m ? 'اعمله دعوة جديدة' : 'ضيفه واعمل الدعوة', m ? '' : 'main', save(true), err), m && m.on ? action('شيله من المجلس', 'bad', save(false), err) : null);
}
function revPage() {
  nav(BRD, 'مراجعة');
  load('reviews', {}, function (d) {
    var body = h('div', { cls: 'pad' }, h('button', { cls: 'btn main', on: unitsPage }, 'راجع بيانات 2026'), h('h1', {}, 'غلطات السكان بلّغوا عنها'));
    if (!d.length) body.append(h('div', { cls: 'card' }, 'لسه مفيش ملاحظات.'));
    d.forEach(function (r) {
      var err = errBox(), t = h('input', { maxlength: 400, placeholder: 'مثلاً: راجعنا وصلّحنا شهر مايو' });
      body.append(h('div', { cls: 'card stack' }, h('div', { cls: 'row' }, h('strong', {}, uName(r.unit)), h('span', { cls: 'muted' }, r.at)), h('div', {}, r.text),
        r.status !== 'جديد' ? h('div', { cls: 'ok' }, 'اتحلت: ' + r.reply) : [h('button', { cls: 'btn', on: function () { fixPage(r.unit); } }, 'شوف الحساب وصلّحه'), field('ردك على الساكن', t), err,
          action('اتحلت', 'main', function () { return call('answerReview', { id: r.id, reply: t.value }).then(function () { PENDAT = 0; revPage(); }); }, err)]));
    });
    show(body);
  });
}
function monthOpts() { var o = [['', 'مش محدد']]; for (var y = new Date().getFullYear() + 3; y >= 2023; y--) for (var m = 12; m >= 1; m--) { var v = y + '-' + ('0' + m).slice(-2); o.push([v, mName(v)]); } return o; }
function unitsPage() {
  nav(BRD, 'مراجعة');
  load('units26', {}, function (list) {
    list = list.filter(function (u) { return /^[1-9]\d\d$/.test(u.unit); });
    var left = list.filter(function (u) { return !u.by; }), done = list.filter(function (u) { return u.by; });
    function item(u) { return h('div', { cls: 'row' }, h('div', {}, uName(u.unit), h('div', { cls: 'muted' }, u.by ? 'راجعها ' + u.by + (u.state === 'معفية' ? '، مش عليها صيانة' : '') : u.note ? 'ملاحظة: ' + u.note : u.state === 'واضح' ? 'البيانات واضحة، محتاجة تأكيد' : 'محتاجة توضيح')), h('button', { cls: 'btn', style: 'width:auto', on: function () { fixPage(u.unit); } }, u.by ? 'عدّل' : 'راجع')); }
    show(h('div', { cls: 'pad' }, h('div', { cls: 'row' }, h('h1', {}, 'مراجعة 2026'), h('span', { cls: 'muted' }, 'باقي ' + left.length + ' من ' + list.length)),
      left.length ? h('div', { cls: 'card list' }, left.map(item)) : h('div', { cls: 'card ok' }, 'كل الوحدات اتراجعت.'),
      done.length ? h('section', {}, h('h2', {}, 'خلصت'), h('div', { cls: 'card list' }, done.map(item))) : null));
  });
}
function fixPage(unit, back) {
  back = back || unitsPage;
  nav(BRD, 'مراجعة');
  load('unitInfo', { unit: unit }, function (a) {
    var err = errBox(), r = a.y26.row || { bld: 0, elev: 0, inst: 0, bm: '', em: '' };
    var from = MONTHS.map(function (m, i) { return [String(i + 1), m]; });
    function fund(name, amount, range, to) {
      var f = { amount: amountInput(amount), from: select(from, range ? range.split('-')[0] : '1'), to: select(monthOpts(), to || (range ? '2026-' + ('0' + range.split('-')[1]).slice(-2) : '')) };
      f.box = h('div', { cls: 'card stack' }, h('strong', {}, name), field('المدفوع في 2026', f.amount), h('div', { cls: 'two' }, field('من شهر (2026)', f.from), field('مدفوع لحد', f.to)));
      f.data = function () { return { amount: f.amount.value, from: f.from.value, to: f.to.value }; };
      return f;
    }
    var b = fund('صيانة العمارة', r.bld, r.bm, a.paidTo[0]), e = fund('صيانة الأسانسير', r.elev, r.em, a.paidTo[1]);
    var showElev = a.needs[1] || r.elev, inst = amountInput(r.inst), old = amountInput(a.old), note = h('input', { maxlength: 300, value: a.note || '' }), LB = ['منتظمة', 'بتدفع ساعات', 'وقفت عن الدفع', 'ما بتدفعش'], was = a.hist ? a.hist.base === 'منتظمة ومتأخرة' ? 'منتظمة' : a.hist.base : '', lab = select([['', 'مش محدد']].concat(LB.map(function (x) { return [x, x]; })), was), charge = select([['1', 'أيوه'], ['', 'لا، معفية']], a.free ? '' : '1');
    function save(done) { return function () { var x = { unit: unit, charge: !!charge.value, bld: b.data(), elev: showElev ? e.data() : {}, inst: inst.value, old: old.value, note: note.value, label: lab.value === was ? '' : lab.value, done: done }; return call('saveUnit', x).then(back, function (e) { if (!e.ask) throw e; askCard(err, e.ask, 'أيوه متأكد، احفظ', function () { x.sure = true; return call('saveUnit', x).then(back); }); }); }; }
    show(h('div', { cls: 'pad' }, h('div', { cls: 'row' }, h('h1', {}, a.label), h('button', { cls: 'btn', style: 'width:auto', on: back }, 'رجوع')),
      a.by ? h('div', { cls: 'card ok' }, 'راجعها ' + a.by) : null, a.hist ? h('div', { cls: 'card' }, histBox(a.hist, 'الدفع (للمجلس بس)')) : null, year26(a.y26), a.receipts.length ? receiptsList(a.receipts, a.label, function () { fixPage(unit, back); }) : null, a.receipts.length ? h('div', { cls: 'card warn' }, '«مدفوع لحد» هنا يعني قبل دفعات الأبلكيشن. الدفعات اللي فوق بتتحسب عليه لوحدها.') : null,
      h('h2', {}, 'صلّح لو فيه حاجة غلط'), field('عليها صيانة؟', charge), b.box, showElev ? e.box : null,
      h('div', { cls: 'two' }, field('قسط أسانسير 2026', inst), field('متأخر قديم بالجنيه', old)), field('الدفع (للمجلس بس)', lab), field('ملاحظة للمجلس بس', note), err,
      action('راجعتها وتمام', 'main', save(true), err), action('احفظ، لسه فيها سؤال', '', save(false), err)));
  });
}
function latePage() {
  nav(BRD, 'المتأخرين');
  load('late', {}, function (d) {
    var late = d.units.filter(function (u) { return u.state === 'late'; }).sort(function (a, b) { return b.due - a.due; }), rev = d.units.filter(function (u) { return u.state === 'review'; });
    show(h('div', { cls: 'pad' }, h('h1', {}, 'المتأخرين'), d.reviewMode ? h('div', { cls: 'card warn' }, 'لسه في وضع المراجعة. الأرقام دي مبدئية، والأحسن ما تبعتش تذكير قبل ما الساكن يراجع بياناته.') : null,
      h('div', { cls: 'card list' }, late.map(function (u) { return h('div', { cls: 'row' }, h('div', {}, h('strong', {}, uName(u.unit)), h('div', { cls: 'due', style: 'font-weight:700' }, 'المطلوب ' + money(u.due) + ' جنيه'), u.split && u.split.length > 1 || u.split && u.split[0] && !u.split[0].past ? splitBox(u) : null, u.until ? h('div', { cls: 'muted' }, 'مسددة حتى ' + mName(u.until)) : null), u.wa ? h('a', { cls: 'btn', style: 'width:auto', href: u.wa, target: '_blank', rel: 'noopener' }, 'ذكّره') : h('span', { cls: 'muted' }, 'مفيش رقم')); })),
      h('section', {}, h('h2', {}, 'تحت المراجعة (' + rev.length + ')'), h('div', { cls: 'card list' }, rev.map(function (u) { return h('div', { cls: 'row' }, h('span', {}, uName(u.unit)), h('button', { cls: 'btn', style: 'width:auto', on: function () { fixPage(u.unit); } }, 'حدد')); })))));
  });
}

/* ===== البداية ===== */
function open_(hash) {
  var got = hash.split('&').map(function (x) { return x.split('='); }), get = function (n) { return got.filter(function (x) { return x[0] === n; }).map(function (x) { return decodeURIComponent(x[1] || ''); }); }, hex = /^[a-f0-9]{64}$/;
  get('k').filter(function (k) { return hex.test(k); }).forEach(function (k) { if (!IDS.ks.some(function (x) { return x.k === k; })) IDS.ks.push({ k: k }); IDS.last = k; });
  get('w').forEach(function (w) { var m = /^([a-f0-9]{64})\.(S?\d{1,4})$/.exec(w); if (m && !IDS.ks.concat(IDS.wait).some(function (x) { return x.k === m[1]; })) IDS.wait.push({ k: m[1], unit: m[2] }); });
  get('s').filter(function (s) { return hex.test(s); }).forEach(function (s) { IDS.s = IDS.s || s; });
  saveIds();
  var t = get('ticket')[0], v = get('invite')[0];
  function fail(e) { loginPage(); document.getElementById('app').firstElementChild.append(h('div', { cls: 'card warn' }, e.message)); }
  function staff(r) { remember(r.s); INSTALLED || IDS.asked ? enterStaff() : (IDS.asked = true, saveIds(), installPage('أهلاً بيك في الإدارة', enterStaff)); }
  if (t) return call('login', { ticket: t }).then(staff, fail);
  if (v) { nav(null); var err = errBox(); return show(h('div', { cls: 'pad' }, h('div', { cls: 'hero' }, h('img', { src: 'icon-192.png', alt: '' }), h('h1', {}, 'دعوة لإدارة ' + START.building)), h('div', { cls: 'card' }, 'الدعوة بتشتغل على موبايل واحد. افتحها من موبايلك إنت.'), err, action('ادخل', 'main', function () { return call('acceptInvite', { code: v }).then(staff); }, err))); }
  enter();
}
function keepStart(s) { START = s; try { localStorage.setItem('start', JSON.stringify(s)); } catch (e) {} }
(function begin() {
  try { var o = JSON.parse(localStorage.getItem('ids')); if (o && Array.isArray(o.ks)) IDS = clean(o); } catch (e) {}
  var hash = location.hash.slice(1); if (/(ticket|invite)=/.test(hash)) carry();
  show(h('div', { cls: 'pad' }, h('p', {}, 'بيفتح...')));
  var kept = null; try { kept = JSON.parse(localStorage.getItem('start')); } catch (e) {}
  if (kept && kept.units) { START = kept; READY = true; var was = hash; hash = ''; open_(was); return call('start').then(keepStart, function () {}); }
  call('start').then(function (s) { START = s; keepStart(s); READY = true; open_(hash); hash = ''; }, function (e) { show(h('div', { cls: 'pad' }, h('div', { cls: 'card warn' }, e.message), h('button', { cls: 'btn', on: function () { begin(); } }, 'جرّب تاني'))); });
})();
window.addEventListener('hashchange', function () { if (location.hash.length > 5) open_(location.hash.slice(1)); });
/* شريط «فيه تحديث جديد»: بيظهر لو نزل جديد بعد ما الصفحة دي اتفتحت. بيستنى الواحد يدوس، عشان اللي بيكتبه ما يضيعش */
function updateBar() { if (!document.querySelector('.upd')) document.body.prepend(h('div', { cls: 'upd', role: 'status' }, h('b', {}, 'فيه تحديث جديد'), h('button', { cls: 'btn main', on: function () { location.reload(); } }, 'حدّث'))); }
if ('serviceWorker' in navigator) {
  var sw = navigator.serviceWorker, asked = 0;
  var ask = function () { if (document.hidden || Date.now() - asked < 3e5) return; asked = Date.now(); sw.ready.then(function (r) { if (r.active) r.active.postMessage('check'); }).catch(function () {}); };
  sw.addEventListener('message', function (e) { if (e.data && e.data.stamp > performance.timeOrigin) updateBar(); });
  sw.startMessages();
  sw.register('sw.js').then(function () { setTimeout(ask, 2000); }).catch(function () {});
  document.addEventListener('visibilitychange', ask);
}
