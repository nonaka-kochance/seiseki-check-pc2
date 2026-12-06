/* ===== 内申点チェック（大分・宮崎・福岡）。計算はPC版（スマホ版＋中1）と同じ ===== */
(() => {
  const SUBJ = ['国', '社', '数', '理', '英', '体', '音', '美', '家'];
  const RULES = {
    大分: { a: [1, 2], b: [2, 4], step: 20 },
    宮崎: { a: [1, 1], b: [1, 1], step: 10 },
    福岡: { a: null, b: [1, 1], step: 5, only3: true, word: '評定合計', goalWord: '目安',
      note: '福岡は、学力検査（300点）と足さずに、それぞれで順位をつけます。両方が合格圏ならＡ群です。' },
  };
  const rule = (p) => RULES[p] || RULES.大分;
  const gw = () => rule(st.pref).goalWord || '基準点';
  const fullOf = (w) => (w ? 25 * w[0] + 20 * w[1] : 0);
  const FA = (p) => fullOf(rule(p).a), FB = (p) => fullOf(rule(p).b);
  const MAXOF = (p) => FA(p) * 2 + FB(p);
  const how = (w) => (w[0] === w[1] ? '9教科の合計' + (w[0] > 1 ? '×' + w[0] : '') : '5教科の合計' + (w[0] > 1 ? '×' + w[0] : '') + '＋実技4教科の合計' + (w[1] > 1 ? '×' + w[1] : ''));
  const howShort = (w) => (w[0] === w[1] ? '9教科' + (w[0] > 1 ? '×' + w[0] : '') : '5教科' + (w[0] > 1 ? '×' + w[0] : '') + '＋実技' + (w[1] > 1 ? '×' + w[1] : ''));

  /* ---------- 計算（PC版と同じ） ---------- */
  const full = (a) => !!a && a.length === 9 && a.every((x) => x != null);
  const any = (a) => !!a && a.some((x) => x != null);
  const s5 = (a) => a.slice(0, 5).reduce((p, x) => p + x, 0);
  const s4 = (a) => a.slice(5).reduce((p, x) => p + x, 0);
  const pW = (a, w) => (!w ? 0 : full(a) ? s5(a) * w[0] + s4(a) * w[1] : null);
  const pA = (a, p) => pW(a, rule(p).a);
  const pB = (a, p) => pW(a, rule(p).b);
  const merge = (newer, older) => newer.map((x, i) => (x != null ? x : older[i]));
  const calc = (s) => {
    const P = s.pref;
    const r = { p1: pA(s.t1, P), p2: null, p3: null, total: null, max: null, sim2: false, sim3: false, src2: '', src3: '', miss: [] };
    if (s.grade === '中3') {
      r.p2 = pA(s.t2, P);
      const only3 = !!rule(P).only3;
      if (r.p1 == null) r.miss.push('中1学年末');
      if (r.p2 == null) r.miss.push('中2学年末');
      if (r.miss.length) { r.cat = 'more12'; return r; }
      if (full(s.t32)) { r.p3 = pB(s.t32, P); r.cat = 'kakutei'; r.src3 = '中3 2学期'; }
      else {
        const m = merge(s.t32, s.t31);
        r.sim3 = true;
        if (full(m)) { r.p3 = pB(m, P); r.cat = 'kari'; r.src3 = any(s.t32) ? '中3 2学期（ない教科は1学期）' : '中3 1学期'; r.base3 = m; }
        else { r.cat = 'more3'; r.base3 = m.map((x, i) => (x != null ? x : s.t2[i] != null ? s.t2[i] : 3)); r.src3 = '中3の通知表がないので、中2学年末の評定（ないときは3）を入れています'; }
      }
      r.max = r.p1 + r.p2 + FB(P);
      if (r.p3 != null) r.total = r.p1 + r.p2 + r.p3;
      r.only3 = only3;
      return r;
    }
    if (s.grade === '中1') {
      let now = null, src = '';
      if (full(s.t1)) { now = s.t1; src = '中1学年末'; r.p1fix = true; }
      else if (any(s.t12) || any(s.t11)) { now = merge(merge(s.t1, s.t12), s.t11); src = any(s.t12) ? '中1 2学期' : '中1 1学期'; }
      if (!full(now)) { r.p1 = null; r.miss.push('中1の通知表'); r.cat = 'none1'; return r; }
      r.cat = 'mikomi1';
      r.base1 = now; r.sim1 = !r.p1fix; r.base2 = now; r.base3 = now; r.sim2 = true; r.sim3 = true; r.p1kari = !r.p1fix;
      r.src2 = src + 'のまま'; r.src3 = src + 'のまま';
      r.p1 = pA(now, P); r.p2 = pA(now, P); r.p3 = pB(now, P);
      r.total = r.p1 + r.p2 + r.p3;
      r.max = r.p1 + FA(P) + FB(P);
      if (rule(P).only3) { r.only3 = true; r.sim1 = false; r.sim2 = false; r.p1kari = false; }
      return r;
    }
    if (r.p1 == null) { r.miss.push('中1学年末'); r.cat = 'more1'; return r; }
    r.cat = 'mikomi';
    let now = null, src = '';
    if (full(s.t2)) { now = s.t2; src = '中2学年末'; r.p2fix = true; }
    else if (any(s.t22) || any(s.t21)) { now = merge(merge(s.t2, s.t22), s.t21); src = any(s.t22) ? '中2 2学期' : '中2 1学期'; }
    if (!full(now)) { now = merge(now || s.t1.map(() => null), s.t1); src = src ? src + '（ない教科は中1学年末）' : '中1学年末'; r.noNow = !any(s.t21) && !any(s.t22) && !any(s.t2); }
    r.base2 = now; r.base3 = now; r.sim2 = !r.p2fix; r.sim3 = true;
    r.src2 = r.p2fix ? '中2学年末' : src + 'のまま';
    r.src3 = src + 'のまま';
    r.p2 = pA(now, P); r.p3 = pB(now, P);
    r.total = r.p1 + r.p2 + r.p3;
    r.max = r.p1 + (r.p2fix ? r.p2 : FA(P)) + FB(P);
    if (rule(P).only3) { r.only3 = true; r.sim2 = false; }
    return r;
  };
  const simTotal = (x, m) => {
    const p2 = x.c.sim2 ? pA(m.v2, x.s.pref) : x.c.p2;
    const p3 = pB(m.v3, x.s.pref);
    const p1 = x.c.sim1 && m.v1 ? pA(m.v1, x.s.pref) : x.c.p1;
    return p1 == null || p2 == null || p3 == null ? null : p1 + p2 + p3;
  };

  /* ---------- 分類 ---------- */
  const CATS = {
    中3: [
      { k: 'kakutei', label: '確定', title: '内申点が確定した生徒', cls: 'ok' },
      { k: 'kari', label: '仮（中3 1学期）', title: '仮の生徒', note: '中3 2学期がまだなので、中3 1学期の評定を③として計算しています。', cls: 'kari' },
      { k: 'more3', label: '中3が入力漏れ', title: '中3が入力漏れの生徒', note: '①②はあるのに、中3の通知表が入っていません。', cls: 'warn' },
      { k: 'more12', label: '中1・中2が入力漏れ', title: '中1・中2が入力漏れの生徒', note: '中1学年末か中2学年末が入っていないため、合計を出していません。', cls: 'warn' },
    ],
    中2: [
      { k: 'mikomi', label: '今のままの見込み', title: '今のまま行ったときの見込み', note: '今の中2の評定のまま中2学年末と中3 2学期を迎えたときの合計です。', cls: 'kari' },
      { k: 'more1', label: '中1が入力漏れ', title: '中1学年末が入力漏れの生徒', note: '中1学年末が入っていないため、合計を出していません。', cls: 'warn' },
    ],
    中1: [
      { k: 'mikomi1', label: '今のままの見込み', title: '今のまま行ったときの見込み', note: '今の中1の評定のまま中1学年末・中2学年末・中3 2学期を迎えたときの合計です。', cls: 'kari' },
      { k: 'none1', label: '中1が入力漏れ', title: '中1の通知表が入力漏れの生徒', note: '中1の通知表（1学期・2学期・学年末）が入っていないため、合計を出していません。', cls: 'warn' },
    ],
  };
  const CHIP = { kakutei: ['ok', '確定'], kari: ['kari', '仮'], more3: ['warn', '中3入力漏れ'], more12: ['warn', '入力漏れ'], mikomi: ['kari', '見込み'], more1: ['warn', '入力漏れ'], mikomi1: ['kari', '見込み'], none1: ['warn', '入力漏れ'] };
  const chip = (c) => h('span', { class: 'chip ' + CHIP[c.cat][0], text: CHIP[c.cat][1] });
  const catOf = (k) => [...CATS.中3, ...CATS.中2, ...CATS.中1].find((c) => c.k === k);
  const st = { data: [], pref: '大分', prefs: [], list: 'every', band: null, wish: null, sort: 'high', tsort: { k: null, dir: -1 }, sim: {}, goal: {}, schoolsBy: {}, aliasBy: {}, roomsAll: [], noSheet: [] };
  const grades = () => S.grades.naishin;

  /* ---------- 志望校 ---------- */
  const schools = () => st.schoolsBy[st.pref] || [];
  const findSchool = (w) => {
    w = String(w || '').trim(); if (!w) return null;
    const al = st.aliasBy[st.pref] || {};
    const ns = (x) => String(x).replace(/[\s　]+/g, '');
    const list = schools();
    const whole = al[w] || al[ns(w)];
    if (whole) return list.find((x) => ns(x.name) === ns(whole)) || null;
    const exact = list.find((x) => ns(x.name) === ns(w));
    if (exact) return exact;
    const parts = w.split(/[\s　]+/);
    let base = al[parts[0]] || parts[0], course = parts.slice(1).join('');
    if (!course) {
      const bases = list.map((x) => ns(x.name.split(/[\s　]/)[0])).filter((b) => ns(w).startsWith(b) && ns(w) !== b).sort((a, b) => b.length - a.length);
      if (!bases.length) return null;
      base = bases[0]; course = ns(w).slice(base.length);
    }
    base = ns(base);
    const sub = (a, b) => { let i = 0; for (const ch of b) if (ch === a[i]) i++; return a.length >= 2 && i === a.length; };
    const same = list.filter((x) => ns(x.name.split(/[\s　]/)[0]) === base);
    const withCourse = same.find((x) => { const c = ns(x.name).slice(base.length); return c && course && (c.startsWith(course) || course.startsWith(c) || sub(course, c)); });
    return withCourse || same.find((x) => ns(x.name) === base) || null;
  };
  const defGoal = (s) => { const hit = findSchool(s.wish1) || findSchool(s.wish2); return hit ? { school: hit.name, target: String(hit.score) } : { school: '', target: '' }; };
  const wishKey = (s) => { const hh = findSchool(s.wish1); return hh ? { name: hh.name, score: hh.score } : { name: String(s.wish1 || '').trim(), score: null }; };
  const goalOf = (x) => { const k = x.s.id + x.s.grade; const m = st.sim[k]; if (m && m.target !== '') return { school: m.school, target: m.target }; return st.goal[k] || defGoal(x.s); };
  const shown = (x) => { const m = st.sim[x.s.id + x.s.grade]; return m ? simTotal(x, m) : x.c.total; };

  /* ---------- 絞り込み ---------- */
  const rooms = () => {
    const here = uniq(st.data.filter((x) => x.s.pref === st.pref).map((x) => grp(x.s.room)));
    return S.session.all ? here : st.roomsAll.filter((r) => here.includes(r) || !st.data.some((x) => grp(x.s.room) === r));
  };
  const base = () => { const p = picksFor(rooms()); if (p === null) return []; return st.data.filter((x) => x.s.pref === st.pref && grades().includes(x.s.grade) && (!p.length || p.includes(grp(x.s.room)))); };
  const scoredCats = () => grades().flatMap((g) => (g === '中3' ? ['kakutei', 'kari'] : g === '中1' ? ['mikomi1'] : ['mikomi']));
  const rowsOf = () => {
    let rows = base();
    if (st.band) rows = rows.filter((x) => st.band.cats.includes(x.c.cat) && x.c.total != null && x.c.total >= st.band.lo && x.c.total <= st.band.hi);
    else if (st.list !== 'every') rows = rows.filter((x) => x.c.cat === st.list);
    if (st.wish) rows = rows.filter((x) => wishKey(x.s).name === st.wish);
    const val = (x) => x.c.total ?? -1;
    const byName = (a, b) => String(a.s.name).localeCompare(String(b.s.name), 'ja');
    if (st.sort === 'wish') {
      const rank = (x) => { const k = wishKey(x.s); return k.score != null ? [0, -k.score, k.name] : k.name ? [1, 0, k.name] : [2, 0, '']; };
      return rows.sort((a, b) => { const ra = rank(a), rb = rank(b); return ra[0] - rb[0] || ra[1] - rb[1] || ra[2].localeCompare(rb[2], 'ja') || val(b) - val(a) || byName(a, b); });
    }
    return rows.sort((a, b) => (st.sort === 'low' ? val(a) - val(b) : val(b) - val(a)) || byName(a, b));
  };
  const pick = (o) => { Object.assign(st, { list: 'every', band: null, wish: null }, o); st.tsort = { k: null, dir: -1 }; S.limit = 150; renderView(); };

  /* ---------- 上：分類の人数・県の決まり ---------- */
  function topRow() {
    const rows = base(), R = rule(st.pref);
    const tiles = h('div', { class: 'tiles' });
    tiles.append(h('button', { type: 'button', class: 'tile' + (st.list === 'every' && !st.band && !st.wish ? ' on' : ''), onclick: () => pick({}) }, h('i', { text: '全員' }), h('b', null, String(rows.length), h('small', { text: '人' }))));
    grades().forEach((g) => CATS[g].filter((c) => !(R.only3 && (c.k === 'more12' || c.k === 'more1'))).forEach((c) => {
      const n = rows.filter((x) => x.c.cat === c.k).length;
      tiles.append(h('button', { type: 'button', class: 'tile ' + c.cls + (st.list === c.k && !st.band ? ' on' : ''), onclick: () => pick({ list: c.k }) }, h('i', { text: (grades().length > 1 ? g + ' ' : '') + c.label }), h('b', null, String(n), h('small', { text: '人' }))));
    }));
    const sc = rows.filter((x) => scoredCats().includes(x.c.cat) && x.c.total != null);
    const avg = sc.length ? Math.round(sc.reduce((p, x) => p + x.c.total, 0) / sc.length) : null;
    const reached = sc.filter((x) => { const g = goalOf(x); return g.target !== '' && x.c.total >= Number(g.target); }).length;
    const withGoal = sc.filter((x) => goalOf(x).target !== '').length;
    const left = h('div', { class: 'card' }, h('h3', null, '内申点の状況', h('small', { text: st.pref + '・' + (R.word ? R.word + ' ' : '') + MAXOF(st.pref) + '点満点' })), h('div', { style: 'margin-top:10px' }, tiles),
      grades().some((g) => st.noSheet.includes(g)) ? h('p', { class: 'miss', text: '選んだ学年のデータは、まだ読み込む設定になっていません。' }) : null);
    const right = h('div', { class: 'card kpi' },
      h('div', { class: 'kv' }, h('div', { class: 'kt', text: '平均（確定・仮・見込み）' }), h('div', { class: 'kb' }, avg == null ? '－' : String(avg), h('small', { text: '/ ' + MAXOF(st.pref) + '点' })),
        h('div', { class: 'kt', style: 'margin-top:10px', text: '第一志望の' + gw() + 'に届いている' }), h('div', { class: 'kb' }, withGoal ? String(reached) : '－', h('small', { text: withGoal ? '/ ' + withGoal + '人（' + pct(reached, withGoal) + '%）' : '' }))),
      ring(withGoal ? reached / withGoal : null, '#17824a', 96));
    return h('div', { class: 'grid g-3-2' }, left, right);
  }
  /* ---------- 中：点数の分布・志望校別 ---------- */
  function charts() {
    const rows = base(), cats = scoredCats();
    const scored = rows.filter((x) => cats.includes(x.c.cat) && x.c.total != null);
    const MAX = MAXOF(st.pref), step = rule(st.pref).step;
    const bands = [];
    for (let lo = 0; lo <= MAX; lo += step) { const lo2 = lo === 0 ? 0 : lo + 1; const hi = Math.min(lo + step, MAX); if (lo2 > hi) break; bands.push({ lo: lo2, hi, cats }); if (hi >= MAX) break; }
    const used = bands.map((b) => ({ ...b, n: scored.filter((x) => x.c.total >= b.lo && x.c.total <= b.hi).length }));
    const first = used.findIndex((b) => b.n), last = used.length - 1 - [...used].reverse().findIndex((b) => b.n);
    const c1 = h('div', { class: 'card' }, h('h3', null, '点数の分布', h('small', { text: (grades().length === 1 && grades()[0] === '中3' ? '確定と仮' : '確定・仮・今のままの見込み') + '　' + step + '点ごと。棒を押すとその点数の生徒' })));
    if (first < 0) c1.append(h('div', { class: 'empty', text: '該当する生徒はいません' }));
    else {
      const sl = used.slice(Math.max(0, first - 1), Math.min(used.length, last + 2));
      const top = Math.max(...sl.map((b) => b.n));
      const hist = h('div', { class: 'hist' }), xs = h('div', { class: 'hist-x' });
      sl.forEach((b) => {
        const on = st.band && st.band.lo === b.lo && st.band.hi === b.hi;
        const sch = schools().filter((s) => s.score >= b.lo && s.score <= b.hi).map((s) => s.name);
        const bt = h('button', { type: 'button', class: on ? 'on' : '', disabled: b.n ? null : true, title: b.lo + '〜' + b.hi + '点：' + b.n + '人' + (sch.length ? '\n' + gw() + 'がこの範囲の学校：' + sch.join('・') : ''), onclick: () => pick({ band: b }) },
          h('span', { class: 'c', style: 'bottom:calc(' + (b.n / top) * 100 + '% + 2px)', text: b.n || '' }), h('span', { class: 'bar', style: 'height:' + (b.n / top) * 100 + '%' }));
        hist.append(bt);
        xs.append(h('span', { text: b.lo + '〜', title: b.lo + '〜' + b.hi }));
      });
      c1.append(hist, xs);
    }
    // 志望校別：第一志望校の基準点の高い順。届いている人数（緑）とまだの人数（赤）
    const g = new Map();
    scored.forEach((x) => { const k = wishKey(x.s); if (k.score == null) return; if (!g.has(k.name)) g.set(k.name, { name: k.name, score: k.score, n: 0, ok: 0 }); const e = g.get(k.name); e.n++; if (x.c.total >= k.score) e.ok++; });
    const list = [...g.values()].sort((a, b) => b.score - a.score);
    const noGoal = scored.length - list.reduce((p, x) => p + x.n, 0);
    const wt = h('table', { class: 't wt' });
    wt.append(h('thead', null, h('tr', null, h('th', { text: '第一志望校' }), h('th', { class: 'r', text: gw() }), h('th', { class: 'r', text: '人数' }), h('th', { text: '届いている（緑）／まだ（赤）' }))));
    const tb = h('tbody');
    list.forEach((x) => tb.append(h('tr', { class: st.wish === x.name ? 'sel' : '', onclick: () => pick({ wish: x.name, sort: 'high' }) }, h('td', { class: 'nm', style: 'font-size:13px', text: x.name }), h('td', { class: 'r', text: x.score }), h('td', { class: 'r', text: x.n }),
      h('td', null, h('div', { style: 'display:flex;align-items:center;gap:8px' }, h('div', { class: 'pbar', style: 'flex:1' }, h('i', { class: 'a', style: 'width:' + (x.ok / x.n) * 100 + '%' }), h('i', { class: 'b', style: 'width:' + ((x.n - x.ok) / x.n) * 100 + '%' })), h('span', { class: 'rtag', text: x.ok + '/' + x.n }))))));
    wt.append(tb);
    const c2 = h('div', { class: 'card' }, h('h3', null, '志望校別', h('small', { text: '第一志望校の' + gw() + 'に、今の合計が届いているか。押すとその学校の生徒' })),
      list.length ? h('div', { class: 'tscroll', style: 'max-height:250px;overflow:auto;margin-top:8px' }, wt) : h('div', { class: 'empty', text: gw() + 'のある志望校が入っている生徒はいません' }),
      noGoal > 0 ? h('p', { class: 'mini', text: gw() + 'がない志望校・志望校なし：' + noGoal + '人' }) : null);
    return h('div', { class: 'grid g-2' }, c1, c2);
  }
  /* ---------- 教室別の比較（一部のログインだけ。この県・選んだ学年の、見られる教室すべて） ---------- */
  function compare() {
    if (!S.session.compare) return null;
    const cats = scoredCats();
    const rows = st.data.filter((x) => x.s.pref === st.pref && grades().includes(x.s.grade) && cats.includes(x.c.cat) && x.c.total != null);
    const rs = uniq(rows.map((x) => grp(x.s.room)));
    if (rs.length < 2) return null;
    const MAX = MAXOF(st.pref);
    const by = rs.map((rm) => {
      const l = rows.filter((x) => grp(x.s.room) === rm);
      const avg = l.reduce((p, x) => p + x.c.total, 0) / l.length;
      const wg = l.filter((x) => goalOf(x).target !== ''), ok = wg.filter((x) => x.c.total >= Number(goalOf(x).target)).length;
      return { rm, n: l.length, avg, wg: wg.length, ok };
    }).sort((a, b) => b.avg - a.avg);
    const allAvg = rows.reduce((p, x) => p + x.c.total, 0) / rows.length;
    const p = picksFor(rooms()) || [];
    return h('div', { class: 'card cmp', style: 'margin-bottom:16px' }, h('h3', null, '教室別の比較', h('small', { text: '平均点（確定・仮・見込み）・縦線は全体（' + Math.round(allAvg) + '点）、右は第一志望に届いている人数。上の教室の選択に関係なく全教室。この欄は一部のログインだけに出ます' })),
      hbars2(by.map((x) => ({ label: x.rm, value: x.avg / MAX, text: Math.round(x.avg) + '点', sub: x.n + '人・届いている ' + (x.wg ? x.ok + '/' + x.wg : '－'), on: p.includes(x.rm), onclick: () => setPicks([x.rm], rooms()) })), allAvg / MAX));
  }
  /* ---------- 表 ---------- */
  function totalCell(x) {
    const c = x.c, MAX = MAXOF(x.s.pref);
    if (c.total == null && c.cat !== 'more3') return h('span', { class: 'miss', text: c.miss.join('・') + ' が入っていません' });
    const g = goalOf(x), t = shown(x);
    const m = h('span', { class: 'meter', title: '濃い青＝今の合計、薄い青＝③が満点のとき（最大）' + (g.target !== '' ? '、赤い線＝' + (g.school || '目標') + ' ' + g.target : '') });
    if (c.max != null && c.cat !== 'kakutei') m.append(h('i', { class: 'max', style: 'width:' + (c.max / MAX) * 100 + '%' }));
    if (t != null) m.append(h('i', { style: 'width:' + (t / MAX) * 100 + '%' }));
    if (g.target !== '' && isFinite(Number(g.target))) m.append(h('u', { style: 'left:' + Math.min(100, (Number(g.target) / MAX) * 100) + '%' }));
    return h('div', { class: 'tot' }, h('b', { text: c.total == null ? '－' : c.total }), m, c.cat !== 'kakutei' && c.max != null ? h('small', { text: '最大' + c.max }) : null);
  }
  function parts(x) {
    const c = x.c, P = x.s.pref;
    const cell = (label, v, kari) => h('span', { class: (v == null ? 'none' : kari ? 'kari' : ''), title: label + (kari ? '（仮・見込み）' : '') }, v == null ? '－' : String(v));
    if (rule(P).only3) return h('div', { class: 'pt3' }, cell('③中3 2学期', c.p3, c.cat !== 'kakutei' && c.p3 != null));
    return h('div', { class: 'pt3' }, cell('①中1学年末', c.p1, !!c.p1kari), cell('②中2学年末', c.p2, x.s.grade !== '中3' && !c.p2fix), cell('③中3 2学期', c.p3, c.cat !== 'kakutei' && c.p3 != null));
  }
  function gapCell(x) {
    const g = goalOf(x), t = x.c.total;
    if (g.target === '' || t == null) return null;
    const d = Number(g.target) - t;
    return h('span', { class: 'gap ' + (d <= 0 ? 'ok' : 'ng'), text: d <= 0 ? '届いている +' + -d : 'あと ' + d });
  }
  function wishCell(s) {
    const one = (w) => { const hh = findSchool(w); return hh ? hh.name + ' ' + hh.score : w; };
    return h('div', { class: 'wish' }, s.wish1 ? h('div', null, h('i', { text: '① ' }), one(s.wish1)) : null, s.wish2 ? h('div', null, h('i', { text: '② ' }), one(s.wish2)) : null);
  }
  function table() {
    const L = st.band ? { title: st.band.lo + '〜' + st.band.hi + '点の生徒' } : st.list === 'every' ? { title: '全員' } : catOf(st.list);
    let rows = rowsOf().filter((x) => matchQ('naishin', x.s.name));
    const showRoom = rooms().length > 1;
    const only3 = rule(st.pref).only3;
    const cols = [{ k: 'g', label: '学年', sort: (x) => GORDER[x.s.grade], first: 1 }, { k: 'n', label: '名前', sort: (x) => x.s.name, first: 1 }];
    if (showRoom) cols.push({ k: 'r', label: '教室', sort: (x) => x.s.room, first: 1 });
    cols.push({ k: 'sc', label: '中学校', sort: (x) => x.s.school, first: 1 }, { k: 'c', label: '分類' }, { k: 't', label: (rule(st.pref).word || '内申点') + '（/' + MAXOF(st.pref) + '）', sort: (x) => x.c.total }, { k: 'p', label: only3 ? '③' : '①　②　③' }, { k: 'w', label: '志望校（' + gw() + '）' }, { k: 'd', label: '第一志望まで', sort: (x) => { const g = goalOf(x); return g.target === '' || x.c.total == null ? null : x.c.total - Number(g.target); } }, { k: 'sim', label: '試した合計', sort: (x) => (st.sim[x.s.id + x.s.grade] ? shown(x) : null) });
    const sorted = st.tsort.k ? sortRows(rows, cols, st.tsort) : rows;
    const tb = h('tbody');
    let prev = null;
    sorted.slice(0, S.limit).forEach((x, i) => {
      if (st.sort === 'wish' && !st.tsort.k) {
        const k = wishKey(x.s), label = k.name ? k.name + (k.score != null ? '（' + gw() + ' ' + k.score + '）' : '（' + gw() + 'なし）') : '第一志望校なし';
        if (label !== prev) { const n = sorted.filter((y) => wishKey(y.s).name === k.name).length; tb.append(h('tr', { class: 'grp' }, h('td', { colspan: cols.length }, label, h('small', { text: n + '人' })))); prev = label; }
      }
      const m = st.sim[x.s.id + x.s.grade];
      tb.append(h('tr', { onclick: () => openDrawer(sorted, i, drawer) },
        h('td', null, h('span', { class: 'gtag', text: x.s.grade })), h('td', { class: 'nm', text: x.s.name }),
        showRoom ? h('td', { class: 'rtag', text: x.s.room }) : null,
        h('td', { class: 'rtag', text: x.s.school }), h('td', null, chip(x.c)), h('td', null, totalCell(x)), h('td', null, parts(x)), h('td', null, wishCell(x.s)), h('td', null, gapCell(x)),
        h('td', null, m ? h('b', { style: 'color:#d92d24', text: simTotal(x, m) ?? '－' }) : null)));
    });
    const card = h('div', { class: 'card tablecard' });
    const filt = [st.wish ? '第一志望：' + st.wish : '', grades().join('・')].filter(Boolean).join('　');
    card.append(h('div', { class: 'thead' }, h('h2', { text: L.title }), h('span', { class: 'cnt', text: rows.length + '人' }),
      st.wish ? h('button', { type: 'button', class: 'ibtn', text: '× 志望校の絞り込みをやめる', onclick: () => pick({ list: st.list, band: st.band }) }) : null,
      h('span', { class: 'note', text: filt + '　' + (L.note || '') }),
      h('span', { class: 'legend' }, h('span', null, h('span', { class: 'meter', style: 'width:60px' }, h('i', { style: 'width:60%' }), h('u', { style: 'left:80%' })), '青＝合計・赤い線＝第一志望の' + gw()), h('span', null, h('span', { class: 'pt3' }, h('span', { class: 'kari', text: '62' })), '青い字＝仮・見込み'))));
    card.append(rows.length ? h('div', { class: 'tscroll' }, h('table', { class: 't' }, sortHead(cols, st.tsort), tb)) : h('div', { class: 'empty', text: '該当する生徒はいません' }), moreBtn(rows.length));
    return card;
  }

  /* ---------- 生徒1人：評定・目標・シミュレーション ---------- */
  const TERMROWS = [['t11', '中1 1学期'], ['t12', '中1 2学期'], ['t1', '中1学年末'], ['t21', '中2 1学期'], ['t22', '中2 2学期'], ['t2', '中2学年末'], ['t31', '中3 1学期'], ['t32', '中3 2学期']];
  const gradeTable = (s) => {
    const t = h('table', { class: 'gt' });
    t.append(h('tr', null, h('th', { class: 'l', text: '' }), ...SUBJ.map((x) => h('th', { text: x })), h('th', { text: '5教科' }), h('th', { text: '9教科' })));
    TERMROWS.forEach(([k, label]) => {
      if (s.grade === '中2' && (k === 't31' || k === 't32')) return;
      if (s.grade === '中1' ? !['t11', 't12', 't1'].includes(k) : (k === 't11' || k === 't12')) return;
      const a = s[k] || [];
      t.append(h('tr', null, h('th', { class: 'l', text: label }), ...SUBJ.map((_, i) => { const v = a[i]; return h('td', { class: v == null ? 'none' : 'g' + v, text: v == null ? '－' : v }); }),
        h('td', { text: full(a) ? s5(a) : '－' }), h('td', { text: full(a) ? s5(a) + s4(a) : '－' })));
    });
    return t;
  };
  function gauge(total, maxv, MAX, g) {
    const box = h('div', { class: 'gauge' }, h('div', { class: 'tr' }));
    if (maxv != null) box.append(h('div', { class: 'mx', style: 'width:' + (maxv / MAX) * 100 + '%', title: '最大 ' + maxv }));
    if (total != null) box.append(h('div', { class: 'now', style: 'width:' + (total / MAX) * 100 + '%' }));
    if (g && g.target !== '' && isFinite(Number(g.target))) box.append(h('div', { class: 'tg', style: 'left:' + Math.min(100, (Number(g.target) / MAX) * 100) + '%' }, h('span', { text: (g.school || '目標') + ' ' + g.target })));
    [0, Math.round(MAX / 2), MAX].forEach((v) => box.append(h('span', { class: 'ax', style: 'left:' + (v / MAX) * 100 + '%', text: v })));
    if (total != null) box.append(h('span', { class: 'ax', style: 'left:' + (total / MAX) * 100 + '%;color:#123572;font-weight:900', text: total }));
    return box;
  }
  function goalBox(m, onChange) {
    const row = h('div', { class: 'goalrow' });
    let sel = null;
    const tin = h('input', { type: 'number', min: 0, max: MAXOF(st.pref), placeholder: '例：200' });
    tin.value = m.target || '';
    if (schools().length) {
      sel = h('select');
      [['', '（選ばない）'], ...schools().map((x) => [x.name, x.name + '　' + x.score + '点'])].forEach(([v, t]) => { const o = h('option', { value: v, text: t }); sel.append(o); });
      sel.value = m.school || '';
      sel.onchange = () => { const hit = schools().find((x) => x.name === sel.value); m.school = hit ? hit.name : ''; if (hit) { m.target = String(hit.score); tin.value = m.target; } onChange(); };
      row.append(h('label', null, '志望校を選ぶ', sel));
    }
    tin.oninput = () => { m.target = tin.value.trim(); const hit = schools().find((x) => x.name === m.school); if (hit && String(hit.score) !== m.target) { m.school = ''; if (sel) sel.value = ''; } onChange(); };
    row.append(h('label', null, '目標点' + (schools().length ? '（自分で入れることもできます）' : ''), tin));
    return row;
  }
  const goalLine = (m, total) => {
    const d = Number(m.target) - total;
    const who = m.school ? m.school + '（' + m.target + '点）' : '目標（' + m.target + '点）';
    return h('p', { class: 'goalmsg ' + (d <= 0 ? 'ok' : 'ng'), text: d <= 0 ? '🎉 ' + who + 'に届いています（' + -d + '点の余裕）' : who + 'まで あと ' + d + '点' });
  };
  function drawer(x, body, head) {
    const s = x.s, c = x.c, P = s.pref, MAX = MAXOF(P), key = s.id + s.grade;
    head.append(h('span', { class: 'gtag', text: s.grade }), h('h2', { text: s.name }), chip(c));
    body.append(h('div', { class: 'dsub', text: [s.room, s.school, [s.wish1 && '第一志望 ' + s.wish1, s.wish2 && '第二志望 ' + s.wish2].filter(Boolean).join('　')].filter(Boolean).join('　') }));
    const top = h('div', { class: 'card' });
    const sumBox = h('div');
    top.append(sumBox);
    body.append(top);
    const sim = c.sim3 ? (st.sim[key] || { v1: (c.base1 || []).slice(), v2: (c.base2 || []).slice(), v3: c.base3.slice(), ...(st.goal[key] || defGoal(s)) }) : null;
    const gm = sim || st.goal[key] || (st.goal[key] = defGoal(s));
    const drawSum = () => {
      const t = sim ? simTotal(x, sim) : c.total;
      const p1 = sim && c.sim1 ? pA(sim.v1, P) : c.p1, p2 = sim && c.sim2 ? pA(sim.v2, P) : c.p2, p3 = sim ? pB(sim.v3, P) : c.p3;
      const big = (label, v, full2) => h('div', { class: 'big' }, h('i', { text: label }), h('b', { text: v == null ? '－' : v }), h('small', { text: '/' + full2 }));
      const bigs = h('div', { class: 'bigs' }, big(sim && st.sim[key] ? '試した合計' : (rule(P).word || '合計'), t, MAX));
      if (!rule(P).only3) bigs.append(big('① 中1学年末', p1, FA(P)), big('② 中2学年末', p2, FA(P)));
      bigs.append(big('③ 中3 2学期', p3, FB(P)));
      if (c.max != null && c.cat !== 'kakutei') bigs.append(h('div', { class: 'big' }, h('i', { text: '最大（③が満点）' }), h('b', { style: 'font-size:22px;color:#667085', text: c.max })));
      const kids = [bigs];
      if (c.total == null && c.cat !== 'more3') kids.push(h('p', { class: 'miss', text: c.miss.join('・') + ' が入っていません（合計を出していません）' }));
      else kids.push(gauge(t, c.cat === 'kakutei' ? null : c.max, MAX, gm));
      if (c.cat === 'kari') kids.push(h('p', { class: 'mini', text: '③は ' + c.src3 + ' の評定で計算した仮の点です。' }));
      if (c.cat === 'mikomi' || c.cat === 'mikomi1') kids.push(h('p', { class: 'mini', text: (c.only3 ? '③' : c.p1kari ? '①②③' : '②③') + 'は ' + c.src3 + 'で計算した見込みです。' }));
      if (c.cat === 'more3') kids.push(h('p', { class: 'mini', text: c.src3 + '。' }));
      if (gm.target !== '' && isFinite(Number(gm.target)) && t != null) {
        kids.push(goalLine(gm, t));
        if (sim) {
          const rest = Number(gm.target) - (c.sim1 ? 0 : c.p1) - (c.sim2 ? 0 : c.p2);
          const room = (c.sim1 ? FA(P) : 0) + (c.sim2 ? FA(P) : 0) + FB(P);
          kids.push(h('p', { class: 'mini', text: (c.sim1 ? '①②③' : c.sim2 ? '②③' : '③') + 'で必要な点：' + Math.max(rest, 0) + ' / ' + room + (rest > room ? '（満点でも届きません）' : '') }));
        }
      }
      sumBox.replaceChildren(...kids);
    };
    const onChange = (init) => { if (sim && init !== true) st.sim[key] = sim; drawSum(); };
    if (c.total != null || c.cat === 'more3') top.append(h('div', { style: 'margin-top:12px' }, goalBox(gm, () => onChange())));
    drawSum();
    if (sim) {
      // シミュレーション：9教科 × ①②③ の評定を 1〜5 のボタンで
      const terms = [];
      if (c.sim1) terms.push(['v1', '① 中1学年末', rule(P).a, c.base1]);
      if (c.sim2) terms.push(['v2', '② 中2学年末', rule(P).a, c.base2]);
      terms.push(['v3', '③ 中3 2学期', rule(P).b, c.base3]);
      const t = h('table', { class: 'sim' });
      t.append(h('tr', null, h('th', { class: 'l', text: '教科' }), ...terms.map(([, label, w]) => h('th', null, label, h('div', { style: 'font-weight:600', text: howShort(w) })))));
      const pts = h('tr', null, h('td', { class: 'l', text: '点数' }), ...terms.map(() => h('td', { style: 'font-weight:900;color:#123572' })));
      const drawPts = () => terms.forEach(([k, , w], j) => { pts.children[j + 1].textContent = (k === 'v3' ? pB(sim[k], P) : pA(sim[k], P)) ?? '－'; });
      SUBJ.forEach((sj, i) => {
        const tr = h('tr', { class: i === 5 ? 'gapr' : '' }, h('td', { class: 'l', text: sj }));
        terms.forEach(([k, , , b0]) => {
          const pk = h('div', { class: 'pk' });
          for (let v = 1; v <= 5; v++) {
            const b = h('button', { type: 'button', text: v, 'aria-pressed': String(sim[k][i] === v), class: b0 && b0[i] !== v ? 'chg' : '', title: b0 && b0[i] != null ? '最初は ' + b0[i] : '' });
            b.onclick = () => { sim[k][i] = v; pk.querySelectorAll('button').forEach((y, jj) => { y.setAttribute('aria-pressed', String(jj + 1 === v)); }); drawPts(); onChange(); };
            pk.append(b);
          }
          tr.append(h('td', null, pk));
        });
        t.append(tr);
      });
      t.append(pts);
      drawPts();
      body.append(h('div', { class: 'card' }, h('h3', null, 'シミュレーション', h('small', { text: '最初は ' + c.src3.replace(/のまま$/, '') + ' の評定。赤＝最初と変えた評定。入れた評定はログアウトすると消えます' })),
        h('div', { class: 'tscroll', style: 'margin-top:8px' }, t),
        h('div', { style: 'margin-top:10px' }, h('button', { type: 'button', class: 'reset', text: '最初の評定に戻す', onclick: () => { delete st.sim[key]; drawDrawer(); renderView(); } }))));
    }
    body.append(h('div', { class: 'card' }, h('h3', null, '通知表の評定', h('small', { text: '赤＝1・2、緑＝5' })), h('div', { class: 'tscroll', style: 'margin-top:8px' }, gradeTable(s))));
    D.onClose = () => renderView();
  }

  TABS.naishin = {
    server: 'pcNaishin', grades0: ['中3'],
    init(data) {
      const info = data.info || {};
      st.noSheet = data.noSheet || [];
      st.data = (data.students || []).map((s) => ({ s, c: calc(s) }));
      st.sim = {}; st.goal = {};
      st.schoolsBy = data.schools || {}; st.aliasBy = data.alias || {};
      st.prefs = Object.keys(RULES).filter((p) => st.data.some((x) => x.s.pref === p));
      const p0 = store.get('pc2.pref');
      st.pref = st.prefs.includes(p0) ? p0 : (st.prefs[0] || '大分');
      st.roomsAll = uniq((info.rooms || []).map(grp));
      { const s0 = store.get('pc2.nsort'); if (['high', 'low', 'wish'].includes(s0)) st.sort = s0; }
    },
    rooms, allText: () => (S.session.all ? '全教室' : '担当の教室すべて'),
    controls: () => {
      const out = [];
      if (st.prefs.length > 1) out.push(h('div', { class: 'fgroup' }, h('span', { class: 'flabel', text: '県' }), segOne(st.prefs.map((p) => [p, p]), st.pref, (p) => { st.pref = p; store.set('pc2.pref', p); Object.assign(st, { list: 'every', band: null, wish: null }); S.limit = 150; render(); }, 'subj')));
      const sel = h('select', { class: 'sel' });
      [['high', '内申点 高い順'], ['low', '内申点 低い順'], ['wish', '志望校別']].forEach(([v, t]) => sel.append(h('option', { value: v, text: t })));
      sel.value = st.sort;
      sel.onchange = () => { st.sort = sel.value; store.set('pc2.nsort', st.sort); st.tsort = { k: null, dir: -1 }; S.limit = 150; renderView(); };
      out.push(h('div', { class: 'fgroup' }, h('span', { class: 'flabel', text: '並べ方' }), sel));
      return out;
    },
    view: () => {
      const R = rule(st.pref);
      const note = h('div', { class: 'card', style: 'margin-bottom:16px;padding:10px 18px;display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center' },
        h('b', { style: 'color:#123572', text: st.pref + '　' + (R.word ? R.word + ' ' : '') + MAXOF(st.pref) + '点満点' }),
        ...[['① 中1学年末', R.a], ['② 中2学年末', R.a], ['③ 中3 2学期', R.b]].filter(([, w]) => w).map(([n, w]) => h('span', { class: 'rtag' }, h('b', { style: 'color:#1b2436', text: n }), '（' + fullOf(w) + '点）' + how(w))),
        R.note ? h('span', { class: 'rtag', text: R.note }) : null);
      return [note, topRow(), charts(), compare(), table()];
    },
    stop() { st.data = []; st.sim = {}; st.goal = {}; },
    help: () => [h('h2', { text: '内申点チェックの見方' }),
      h('h3', { text: '画面の使い方' }),
      ul('上の数字（確定・仮・入力漏れ・見込み）や、点数の分布の棒、志望校別の学校を押すと、下の表がその生徒に変わります。', '表の「内申点」の棒：濃い青が今の合計、薄い青が③が満点だったときの最大、赤い線が第一志望の' + gw() + 'です。', '生徒の行を押すと、右に評定の表とシミュレーションが出ます（↑↓キーで前後の生徒へ）。仮・入力漏れ（中3）・見込み（中1・中2）の生徒は、評定を入れて合計を試せます。入れた評定はログアウトすると消えます。'),
      h('h3', { text: '確定・仮・入力漏れ（スマホ版・PC版と同じ）' }),
      ul('確定：計算に使う通知表がすべてそろっています。', '仮：中3 2学期がそろっていないので、中3 1学期の評定（2学期が入っている教科は2学期）で③を計算しています。', '中3が入力漏れ：中3の通知表が入っていません。中1・中2が入力漏れ（大分・宮崎）：①か②が入っていません。合計は出しません。', '中2（今のままの見込み）：今の中2の評定（2学期、なければ1学期。ない教科は中1学年末）のまま中2学年末と中3 2学期を迎えたときの合計。中2学年末が入っていれば、②はその点で確定です。', '中1（今のままの見込み）：今の中1の評定（学年末、なければ2学期、なければ1学期）のまま、中1学年末・中2学年末・中3 2学期を迎えたときの合計。中1の通知表がそろわない生徒は「中1が入力漏れ」です。'),
      h('h3', { text: '対象' }),
      ul('大分・宮崎・福岡の中学校の中3生・中2生・中1生です（福岡の内申点は中3 2学期だけ。福岡の中1・中2は、今の評定のまま中3 2学期を迎えたときの見込みです）。中高一貫校の生徒は外しています。')],
  };
})();
