/* ===== 成績チェック（PC版2）：共通（ログイン・上の帯・条件の帯・表・右の詳しい画面） ===== */
const $ = (id) => document.getElementById(id);
// append に null・false を渡しても何も足さない（条件つきの部品を書きやすくするため）
for (const f of ['append', 'replaceChildren']) { const o = Element.prototype[f]; Element.prototype[f] = function (...k) { return o.apply(this, k.filter((x) => x != null && x !== false)); }; }
// 要素を作る：h('div', { class: 'x', text: '…', onclick: fn, title: '…', style: '…' }, 子…)
function h(tag, a, ...kids) {
  const e = tag === 'svg' || tag === 'circle' || tag === 'path' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  if (a) for (const k of Object.keys(a)) {
    const v = a[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.setAttribute('class', v);
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
}
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const jget = (k, d) => { try { const v = JSON.parse(store.get(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
const uniq = (a) => [...new Set(a)].sort((x, y) => String(x).localeCompare(String(y), 'ja'));
const nsp = (s) => String(s || '').replace(/[\s　]/g, '');
const pct = (a, n) => (n ? Math.round((a / n) * 100) : null);
const call = (name, ...args) => new Promise((ok, ng) => {
  if (!(window.google && google.script && google.script.run)) return ng(new Error('Apps Script 上で開いてください'));
  google.script.run.withSuccessHandler(ok).withFailureHandler((e) => ng(new Error(e && e.message ? e.message : String(e))))[name](...args);
});
const toast = (m) => { const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2600); };

// 教室名：同じ教室で指導している P と S は1つの教室（◯◯SP）として見せる（過去最高・内申点。スマホ版と同じ）
const GROUP = { わさだDesakiP: 'わさだDesakiSP', わさだDesakiS: 'わさだDesakiSP', 滝尾P: '滝尾SP', 滝尾S: '滝尾SP', 明野アクロスP: '明野アクロスSP', 明野アクロスS: '明野アクロスSP' };
const grp = (r) => GROUP[r] || r;
// ほかの画面の教室名（滝尾SP・滝尾P など）を、この画面の教室名に当てる。SP は S と P の両方
const cutRoom = (x) => { const m = String(x || '').replace(/＋/g, '+').match(/^(.*?)(SP|P\+|P|S|教室)?$/); return [m[1], m[2] === '教室' ? '' : (m[2] || '')]; };
const sameRoom = (a, b) => { const x = cutRoom(a), y = cutRoom(b); if (x[0] !== y[0]) return false; if (!x[1] || !y[1] || x[1] === y[1]) return true; return (x[1] === 'SP' && /^(S|P)$/.test(y[1])) || (y[1] === 'SP' && /^(S|P)$/.test(x[1])); };
const GORDER = { 中3: 0, 中2: 1, 中1: 2 };
const GRADES = ['中3', '中2', '中1'];

const S = {
  session: null, tab: null, data: {}, busy: {}, err: {}, at: {},
  shared: null,   // 3画面で共通の教室の選択（null＝全教室。配列＝選んだ教室）
  none: false,    // 「全教室」のチェックを外して、何も選んでいない
  favT: {},       // 前に選んだ教室 → 時刻
  grades: {}, q: {}, limit: 150, last: Date.now(),
};
const TABS = {};   // 各画面（kako・kamoku・naishin）が自分を登録する

/* ---------- 教室の選択（3画面で共通・ログインした人ごとにこのブラウザに保存） ---------- */
const FAV_DAYS = 30;
const roomKey = () => 'pc2.rooms|' + (S.session ? S.session.id : '');
const favKey = () => 'pc2.favrooms|' + (S.session ? S.session.id : '');
const favList = () => {
  const from = Date.now() - FAV_DAYS * 864e5;
  Object.keys(S.favT).forEach((r) => { if (!(S.favT[r] >= from)) delete S.favT[r]; });
  return Object.keys(S.favT).sort((a, b) => S.favT[b] - S.favT[a]);
};
// この画面の教室一覧のうち、選んでいる教室（[]＝全教室）。何も選んでいないときは null
function picksFor(rooms) {
  if (S.none) return null;
  if (!S.shared || !S.shared.length) return [];
  const p = rooms.filter((r) => S.shared.some((w) => sameRoom(w, r)));
  return p.length === rooms.length ? [] : p;
}
function setPicks(p, rooms) {
  S.none = p === null;
  S.shared = p && p.length && p.length < rooms.length ? p.slice() : null;
  store.set(roomKey(), JSON.stringify(S.shared));
  if (S.shared) { const now = Date.now(); S.shared.forEach((r, i) => { S.favT[r] = now - i; }); favList(); store.set(favKey(), JSON.stringify(S.favT)); }
  S.limit = 150;
  render();
}
const roomLabel = (list) => (list.length <= 2 ? list.join('・') : list[0] + ' ほか' + (list.length - 1) + '教室');
const ICON_ROOM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/></svg>';
function roomPicker(rooms, allText) {
  const box = h('div', { class: 'rooms' });
  if (rooms.length < 2) { box.append(h('span', { class: 'rtag', text: rooms[0] || allText })); return box; }
  const picks = picksFor(rooms);
  const btn = h('button', { type: 'button', class: 'rooms-btn' });
  btn.innerHTML = ICON_ROOM;
  btn.append(h('span', { class: 'rooms-txt', text: picks === null ? '教室を選んでいません' : !picks.length ? allText : picks.join('・') }));
  if (picks && picks.length > 1) btn.append(h('span', { class: 'rooms-n', text: picks.length }));
  btn.title = picks && picks.length ? picks.join('・') : allText;
  const pop = h('div', { class: 'rooms-pop', hidden: true });
  const draw = () => {
    const now = picksFor(rooms);
    const list = h('div', { class: 'rooms-list' });
    const all = h('input', { type: 'checkbox' }); all.checked = now !== null && !now.length;
    all.onchange = () => setPicks(all.checked ? [] : null, rooms);
    list.append(h('label', { class: 'all' + (all.checked ? ' on' : '') }, all, allText));
    const fav = favList(), top = [];
    fav.forEach((f) => rooms.forEach((r) => { if (sameRoom(f, r) && !top.includes(r)) top.push(r); }));
    const order = top.length && top.length < rooms.length ? top.concat(rooms.filter((r) => !top.includes(r))) : rooms;
    order.forEach((r, i) => {
      if (top.length && top.length < rooms.length && i === 0) list.append(h('div', { class: 'rooms-sec', text: '前に選んだ教室' }));
      if (top.length && top.length < rooms.length && i === top.length) list.append(h('div', { class: 'rooms-sec', text: 'そのほかの教室' }));
      const c = h('input', { type: 'checkbox' }); c.checked = now !== null && (!now.length || now.includes(r));
      c.onchange = () => {
        const cur = now === null ? [] : now.length ? now : rooms.slice();
        const p = c.checked ? cur.concat(r) : cur.filter((x) => x !== r);
        setPicks(p.length ? (p.length === rooms.length ? [] : p) : null, rooms);
      };
      list.append(h('label', { class: c.checked ? 'on' : '' }, c, r));
    });
    pop.replaceChildren(h('div', { class: 'rooms-head', text: '教室を選ぶ（いくつでも。3つの画面で共通）' }), list);
  };
  btn.onclick = (e) => { e.stopPropagation(); const open = pop.hidden; closePops(); if (open) { draw(); pop.hidden = false; box.classList.add('open'); } };
  pop.onclick = (e) => e.stopPropagation();
  box.append(btn, pop);
  return box;
}
const closePops = () => document.querySelectorAll('.rooms.open').forEach((b) => { b.classList.remove('open'); b.querySelector('.rooms-pop').hidden = true; });
document.addEventListener('click', closePops);

/* ---------- 学年ボタン：押した学年に切り替え。Shift＋クリックで範囲、Ctrl（Macは⌘）＋クリックで1つずつ足す・外す ---------- */
function gradeSeg(tab) {
  const seg = h('div', { class: 'seg' });
  let anchor = null;
  GRADES.forEach((g, i) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(S.grades[tab].includes(g)), text: g });
    b.addEventListener('mousedown', (e) => { if (e.shiftKey) e.preventDefault(); });
    b.addEventListener('contextmenu', (e) => { if (e.ctrlKey) { e.preventDefault(); b.dispatchEvent(new MouseEvent('click', { ctrlKey: true, bubbles: true })); } });
    b.addEventListener('click', (e) => {
      let now = S.grades[tab].slice();
      anchor = S.anchor && S.anchor[tab];
      if (e.shiftKey && anchor && anchor !== g) { const a = GRADES.indexOf(anchor); now = GRADES.slice(Math.min(a, i), Math.max(a, i) + 1); }
      else if (e.ctrlKey || e.metaKey) { if (now.includes(g)) { if (now.length > 1) now = now.filter((x) => x !== g); } else now = now.concat(g); (S.anchor = S.anchor || {})[tab] = g; }
      else { now = [g]; (S.anchor = S.anchor || {})[tab] = g; }
      S.grades[tab] = GRADES.filter((x) => now.includes(x));
      store.set('pc2.grades.' + tab, JSON.stringify(S.grades[tab]));
      S.limit = 150;
      render();
    });
    seg.append(b);
  });
  const hint = h('span', { class: 'ghint' });
  hint.innerHTML = '<b>複数選択</b>は <kbd>Ctrl</kbd> / <kbd>⌘</kbd> ＋クリック';
  return h('div', { class: 'fgroup' }, h('span', { class: 'flabel', text: '学年' }), seg, hint);
}
// ボタンの並び（1つだけ選ぶ）
function segOne(items, cur, onPick, cls) {
  const seg = h('div', { class: 'seg' + (cls ? ' ' + cls : '') });
  items.forEach(([v, t]) => seg.append(h('button', { type: 'button', 'aria-pressed': String(v === cur), text: t, onclick: () => onPick(v) })));
  return seg;
}
function searchBox(tab) {
  const box = h('div', { class: 'search' });
  box.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const inp = h('input', { type: 'search', placeholder: '名前で探す' });
  inp.value = S.q[tab] || '';
  inp.addEventListener('input', () => { S.q[tab] = inp.value.trim(); S.limit = 150; renderView(); });
  box.append(inp);
  return box;
}
const matchQ = (tab, name) => { const q = nsp(S.q[tab]); return !q || nsp(name).includes(q); };

/* ---------- 画面の組み立て ---------- */
function render() {
  if (!S.session) return;
  document.querySelectorAll('nav.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === S.tab)));
  renderFilters();
  renderView();
}
function renderFilters() {
  const T = TABS[S.tab], f = $('filters');
  f.replaceChildren();
  const ready = !!S.data[S.tab];
  if (ready) {
    const rooms = T.rooms();
    f.append(h('div', { class: 'fgroup' }, h('span', { class: 'flabel', text: '教室' }), roomPicker(rooms, T.allText())));
    f.append(gradeSeg(S.tab));
    (T.controls ? T.controls() : []).forEach((c) => f.append(c));
    f.append(searchBox(S.tab));
  }
  const reload = h('button', { type: 'button', class: 'ibtn', title: 'スプレッドシートを読み直す', onclick: () => load(S.tab, true) });
  reload.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>読み直す';
  f.append(h('div', { class: 'fright' }, S.at[S.tab] ? h('span', { class: 'at', text: S.at[S.tab] + ' に読み込み' }) : null, reload, h('button', { type: 'button', class: 'ibtn', text: '？ 見方', onclick: () => showHelp(T.help()) })));
}
function renderView() {
  const v = $('view');
  if (!S.session) return;
  const tab = S.tab;
  if (S.err[tab]) { v.replaceChildren(h('div', { class: 'err', text: '読み込めませんでした：' + S.err[tab] })); return; }
  if (!S.data[tab]) { v.replaceChildren(h('div', { class: 'loading' }, h('i'), 'スプレッドシートを読み込んでいます…')); return; }
  const y = window.scrollY;
  v.replaceChildren(...TABS[tab].view());
  window.scrollTo(0, y);
}
async function load(tab, refresh) {
  if (!S.session) return;
  if (S.busy[tab] && !refresh) return;
  if (refresh) { S.data[tab] = null; }
  S.err[tab] = null; S.busy[tab] = true;
  if (tab === S.tab) render();
  try {
    const d = await call(TABS[tab].server, S.session.token);
    if (!S.session) return;
    TABS[tab].init(d);
    S.data[tab] = true;
    const n = new Date();
    S.at[tab] = (n.getMonth() + 1) + '/' + n.getDate() + ' ' + n.getHours() + ':' + String(n.getMinutes()).padStart(2, '0');
  } catch (e) {
    const t = String(e.message || e).replace(/^Error:\s*/, '');
    if (/ログインし直して|期限が切れ/.test(t)) { S.busy[tab] = false; logout(t); return; }
    S.err[tab] = t;
  }
  S.busy[tab] = false;
  if (tab === S.tab) render();
}
function openTab(tab) {
  closeDrawer();
  S.tab = tab; store.set('pc2.tab', tab); S.limit = 150;
  window.scrollTo(0, 0);
  if (!S.data[tab]) load(tab);
  render();
}
document.querySelectorAll('nav.tabs button').forEach((b) => b.addEventListener('click', () => openTab(b.dataset.tab)));

/* ---------- 表（見出しを押すと並べ替え） ---------- */
// cols：[{ k, label, cls, sort: (行) => 値 }]。st：{ k, dir }（dir 1＝小さい順）。既定の並びは k=null
function sortHead(cols, st, onChange) {
  const tr = h('tr');
  cols.forEach((c) => {
    const th = h('th', { class: (c.cls || '') + (c.sort ? ' sortable' : ''), title: c.sort ? '押すと並べ替え（もう一度押すと逆順、3回目で元の並び）' : null }, c.label);
    if (c.sort) {
      if (st.k === c.k) th.append(h('span', { class: 'arr', text: st.dir > 0 ? '▲' : '▼' }));
      th.onclick = () => { if (st.k !== c.k) { st.k = c.k; st.dir = c.first || -1; } else if (st.dir === (c.first || -1)) st.dir = -st.dir; else st.k = null; renderView(); };
    }
    tr.append(th);
  });
  return h('thead', null, tr);
}
function sortRows(rows, cols, st) {
  const c = cols.find((x) => x.k === st.k && x.sort);
  if (!c) return rows;
  const val = (r) => { const v = c.sort(r); return v == null || v === '' ? null : v; };
  return rows.slice().sort((a, b) => {
    const x = val(a), y = val(b);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return (typeof x === 'string' ? x.localeCompare(y, 'ja') : x - y) * st.dir;
  });
}
function moreBtn(n) {
  if (n <= S.limit) return '';
  return h('button', { type: 'button', class: 'more', text: 'さらに表示（残り ' + (n - S.limit) + '人）', onclick: () => { S.limit += 300; renderView(); } });
}
// 輪のグラフ（割合）
function ring(p, color, size) {
  size = size || 86;
  const r = 36, c = 2 * Math.PI * r;
  const svg = h('svg', { viewBox: '0 0 86 86', width: size, height: size, class: 'ring' });
  svg.append(h('circle', { cx: 43, cy: 43, r, fill: 'none', stroke: '#eef2f8', 'stroke-width': 10 }));
  if (p != null && p > 0) svg.append(h('circle', { cx: 43, cy: 43, r, fill: 'none', stroke: color, 'stroke-width': 10, 'stroke-linecap': 'round', 'stroke-dasharray': (c * Math.min(p, 1)).toFixed(1) + ' ' + c.toFixed(1), transform: 'rotate(-90 43 43)' }));
  const t = h('text', null); // SVG の text は名前空間が要る
  const tx = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  tx.setAttribute('x', 43); tx.setAttribute('y', 49); tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('font-size', 19); tx.setAttribute('font-weight', 900); tx.setAttribute('fill', '#123572');
  tx.textContent = p == null ? '－' : Math.round(p * 100) + '%';
  svg.append(tx);
  return svg;
}
// 横棒（items：[{ label, value(0〜1), text, sub, on, onclick, title }]）
function hbars(items, avg) {
  const box = h('div', { class: 'hbars' });
  items.forEach((it) => {
    const fill = h('div', { class: 'fill', style: 'width:' + Math.max(0, Math.min(1, it.value || 0)) * 100 + '%' + (it.color ? ';background:' + it.color : '') });
    const track = h('div', { class: 'track' }, fill, avg != null ? h('div', { class: 'avgline', style: 'left:' + avg * 100 + '%', title: '全体 ' + Math.round(avg * 100) + '%' }) : null);
    box.append(h('div', { class: 'row', title: it.title || null, onclick: it.onclick || null, style: it.onclick ? null : 'cursor:default' },
      h('div', { class: 'lab' + (it.on ? ' on' : ''), text: it.label }), track, h('div', { class: 'val' }, it.text, it.sub ? h('small', { text: it.sub }) : null)));
  });
  return box;
}

// 3画面で共通の「上の段」：左に輪のグラフと主な数字、右に押せる数字（押すと下の表がその生徒に）
// o = { title, sub, p, color, lines: [[ラベル, 数, 単位]], tilesTitle, tiles: [{ label, n, cls, on, onclick, title }] }
function kpiRow(o) {
  const left = h('div', { class: 'card' }, h('h3', null, o.title), o.sub ? h('div', { class: 'ksub', text: o.sub }) : null,
    h('div', { class: 'kpi', style: 'margin-top:10px' }, ring(o.p, o.color || '#17824a', 104),
      h('div', { class: 'kv' }, ...o.lines.map(([l, v, u]) => h('div', { class: 'kline' }, h('span', { class: 'kt', text: l }), h('span', { class: 'kb' }, v == null ? '－' : String(v), u ? h('small', { text: u }) : null))))));
  const tiles = h('div', { class: 'tiles' }, ...o.tiles.map((t) => h('button', { type: 'button', class: 'tile ' + (t.cls || '') + (t.on ? ' on' : ''), title: t.title || null, onclick: t.onclick }, h('i', { text: t.label }), h('b', null, String(t.n), h('small', { text: t.unit || '人' })))));
  const right = h('div', { class: 'card' }, h('h3', null, o.tilesTitle || '生徒を見る', h('small', { text: '押すと、下の表がその生徒に変わります' })), h('div', { style: 'margin-top:10px' }, tiles));
  return h('div', { class: 'grid g-kpi2' }, left, right);
}
// 3画面で共通の「真ん中の段」：図を2つ横に
const pair = (a, b) => h('div', { class: 'grid g-2' }, a, b);

// 横棒を左右2列に分けて並べる（教室が多いとき）
function hbars2(items, avg) {
  const half = Math.ceil(items.length / 2);
  if (items.length < 8) return h('div', { style: 'margin-top:10px' }, hbars(items, avg));
  return h('div', { class: 'grid g-2', style: 'margin:10px 0 0;column-gap:40px' }, hbars(items.slice(0, half), avg), hbars(items.slice(half), avg));
}

/* ---------- 右から出る詳しい画面（↑↓・前／次で生徒を送れる） ---------- */
const D = { list: [], i: -1, draw: null };
function openDrawer(list, i, draw) {
  D.list = list; D.i = i; D.draw = draw;
  $('shade').hidden = false; $('drawer').hidden = false;
  drawDrawer();
}
function drawDrawer() {
  const dr = $('drawer');
  const item = D.list[D.i];
  if (!item) { closeDrawer(); return; }
  const body = h('div', { class: 'dbody' });
  const head = h('div', { class: 'dhead' });
  const title = D.draw(item, body, head);
  const nav = h('div', { class: 'dnav' },
    h('button', { type: 'button', class: 'ibtn', text: '‹ 前', title: '前の生徒（↑キー）', disabled: D.i <= 0 ? true : null, onclick: () => step(-1) }),
    h('button', { type: 'button', class: 'ibtn', text: '次 ›', title: '次の生徒（↓キー）', disabled: D.i >= D.list.length - 1 ? true : null, onclick: () => step(1) }));
  head.append(nav, h('span', { class: 'at', text: (D.i + 1) + ' / ' + D.list.length }), h('button', { type: 'button', class: 'x', text: '×', title: '閉じる（Esc）', onclick: closeDrawer }));
  dr.replaceChildren(head, body);
  document.querySelectorAll('table.t tbody tr.sel').forEach((r) => r.classList.remove('sel'));
  return title;
}
const step = (d) => { const j = D.i + d; if (j >= 0 && j < D.list.length) { D.i = j; drawDrawer(); } };
function closeDrawer() { $('shade').hidden = true; $('drawer').hidden = true; D.list = []; if (D.onClose) { const f = D.onClose; D.onClose = null; f(); } }
$('shade').onclick = closeDrawer;
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!$('help').hidden) $('help').hidden = true; else if (!$('drawer').hidden) closeDrawer(); closePops(); return; }
  if ($('drawer').hidden || /INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
  if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
});

/* ---------- 見方 ---------- */
function showHelp(nodes) {
  const box = h('div', { class: 'hbox' }, ...nodes, h('button', { type: 'button', class: 'close', text: 'とじる', onclick: () => { $('help').hidden = true; } }));
  $('help').replaceChildren(box); $('help').hidden = false;
}
$('help').addEventListener('click', (e) => { if (e.target === $('help')) $('help').hidden = true; });
const ul = (...items) => h('ul', null, ...items.map((x) => h('li', null, x)));

/* ---------- ログイン・ログアウト ---------- */
const idIn = $('gate-id'), pwIn = $('gate-pw'), okBtn = $('gate-ok'), msg = $('gate-msg');
function ask(m) { $('app').hidden = true; $('gate').hidden = false; msg.textContent = m || ''; okBtn.disabled = false; okBtn.textContent = 'ログイン'; idIn.focus(); }
async function login() {
  const id = idIn.value.trim(), pw = pwIn.value;
  if (!id || !pw) { msg.textContent = 'IDとパスワードを入力してください'; return; }
  okBtn.disabled = true; okBtn.textContent = '確認しています…'; msg.textContent = '';
  try {
    S.session = await call('pcLogin', id, pw);
    pwIn.value = '';
    S.last = Date.now();
    const sh = jget(roomKey(), null); S.shared = Array.isArray(sh) && sh.length ? sh.map(String) : null; S.none = false;
    const fv = jget(favKey(), {}); S.favT = fv && typeof fv === 'object' && !Array.isArray(fv) ? fv : {};
    Object.keys(TABS).forEach((t) => { const g = jget('pc2.grades.' + t, null); S.grades[t] = Array.isArray(g) && g.length && g.every((x) => GRADES.includes(x)) ? GRADES.filter((x) => g.includes(x)) : TABS[t].grades0.slice(); });
    $('who').textContent = S.session.id + '（' + (S.session.all ? '全教室' : S.session.rooms.join('・')) + '）';
    $('gate').hidden = true; $('app').hidden = false;
    const t0 = store.get('pc2.tab');
    openTab(TABS[t0] ? t0 : 'kako');
  } catch (e) {
    pwIn.value = '';
    ask(String(e.message || e).replace(/^Error:\s*/, ''));
  }
}
okBtn.onclick = login;
pwIn.onkeydown = (e) => { if (e.key === 'Enter') login(); };
idIn.onkeydown = (e) => { if (e.key === 'Enter') pwIn.focus(); };
function logout(m) {
  const tok = S.session && S.session.token;
  S.session = null; S.data = {}; S.err = {}; S.busy = {}; S.at = {}; S.q = {};
  Object.values(TABS).forEach((T) => T.stop && T.stop());
  closeDrawer(); $('help').hidden = true;
  $('view').replaceChildren(); $('filters').replaceChildren();
  if (tok) call('pcLogout', tok).catch(() => {});
  idIn.value = ''; pwIn.value = '';
  ask(m || '');
}
$('logout').onclick = () => logout('');
// 10分間まったく操作がなければ、自動でログアウトする
const IDLE_MS = 10 * 60 * 1000;
['pointerdown', 'keydown', 'wheel', 'input', 'scroll'].forEach((ev) => window.addEventListener(ev, () => { S.last = Date.now(); }, { passive: true, capture: true }));
const idle = () => { if (S.session && Date.now() - S.last >= IDLE_MS) logout('10分間操作がなかったため、ログアウトしました'); };
setInterval(idle, 15000);
document.addEventListener('visibilitychange', idle);
window.addEventListener('focus', idle);
