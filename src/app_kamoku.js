/* ===== 科目追加候補（計算はサーバーの Kamoku.gs。ここは並べ方と見せ方。決まりはスマホ版・PC版と同じ） ===== */
(() => {
  /*KCONFIG*/
  const SN = CONFIG.SUBJ_NAME;
  const MODES = [['数', '数学追加'], ['英', '英語追加'], ['理', '理科追加'], ['社', '社会追加'], ['国', '国語追加'], ['plus1', '科目+1']];
  const st = { rows: [], classRooms: [], sort: 'plus1', tsort: { k: null, dir: -1 } };
  const TEST_MONTH = { '1学期中間': '5〜6月', '1学期期末': '5〜7月', '1学期末': '5〜7月', '2学期中間': '8〜10月', '2学期期末': '11〜12月', '学年末': '2〜3月' };
  const testName = (l) => { const b = l.replace(/^中\d\s*/, ''); return TEST_MONTH[b] ? l + '（' + TEST_MONTH[b] + '）' : l; };
  const gLabel = (lg) => (lg ? lg.label.replace(/\s+/g, ' ') : '');

  // 追加できる科目：数学・英語＝週2回になっていない（未受講か週1）。理科・社会・国語＝数学か英語が週2回以上で、まだ受けていない
  const full = (r, m) => r.taken.includes(m) && !(r.koma[m] > 0 && r.koma[m] < CONFIG.MUST_KOMA);
  function eligible(r) {
    if (r.scoreOnly) return r.cands;   // クラス生・Passion+生：受講に関係なく全科目
    const okOther = full(r, '数') || full(r, '英');
    return r.cands.filter((c) => (CONFIG.MUST.includes(c.科目) ? !full(r, c.科目) : okOther && !r.taken.includes(c.科目)));
  }
  function idealOf(r, pick) {
    const keep = CONFIG.SUBJ.filter((s) => r.taken.includes(s)).map((s) => ({ s, k: r.koma[s] || 1, c: null }));
    const cur = keep.find((x) => x.s === pick.科目);
    if (cur) { cur.k = CONFIG.MUST_KOMA; cur.c = pick; return keep; }
    return keep.concat([{ s: pick.科目, k: pick.must ? CONFIG.MUST_KOMA : 1, c: pick, add: true }]);
  }
  const pickOf = (r, sort) => { const el = eligible(r); return sort === 'plus1' ? el.slice().sort((a, b) => b.score - a.score || CONFIG.SUBJ.indexOf(a.科目) - CONFIG.SUBJ.indexOf(b.科目))[0] : el.find((c) => c.科目 === sort); };

  const rooms = () => uniq(st.rows.flatMap((r) => r.rooms).concat(st.classRooms));
  const inPick = (r) => { const p = picksFor(rooms()); return p !== null && (!p.length || r.rooms.some((x) => p.includes(x))); };
  const pool = () => st.rows.filter((r) => !r.ikkan && S.grades.kamoku.includes(r.学年) && inPick(r));
  function ranked(sort) {
    const out = [];
    for (const r of pool()) {
      const pick = pickOf(r, sort);
      if (!pick) continue;
      out.push({ r, pick, ideal: r.scoreOnly ? [] : idealOf(r, pick), pt: pick.score });
    }
    return out.sort((a, b) => b.pt - a.pt || GORDER[a.r.学年] - GORDER[b.r.学年]);
  }

  /* ---- 上の段（3画面共通の形）：押せる数字＝並べ方（数学追加〜科目+1） ---- */
  function kpis() {
    const rows = pool(), norm = rows.filter((r) => !r.scoreOnly), so = rows.length - norm.length;
    const any = norm.filter((r) => eligible(r).length).length;
    const cnt = (s) => (s === 'plus1' ? any : norm.filter((r) => eligible(r).some((c) => c.科目 === s)).length);
    const ok2 = norm.filter((r) => !eligible(r).some((c) => c.科目 === '数' || c.科目 === '英')).length;
    return kpiRow({ title: '英語・数学が週2回以上そろっている', sub: '英数は週2回以上が基本。足りない生徒が一番の声かけ候補です（クラス生・Passion+生は数えない）', p: norm.length ? ok2 / norm.length : null,
      lines: [['英数そろっている', norm.length ? ok2 + ' / ' + norm.length : null, '人'], ['英数が足りない', norm.length - ok2, '人'], ['ほかに追加できる科目がある', any, '人']],
      tilesTitle: '並べ方を選ぶ',
      tiles: MODES.map(([v, t]) => ({ label: t, n: cnt(v), cls: v === 'plus1' ? 'kari' : '', on: st.sort === v, onclick: () => { st.sort = v; st.tsort = { k: null, dir: -1 }; S.limit = 150; renderView(); } })) });
  }
  /* ---- 上：学年×科目の候補の人数（選んだ教室の中だけ。押すと、その学年・その科目の一覧に） ---- */
  function heat() {
    const rows = pool().filter((r) => !r.scoreOnly);
    const gs = GRADES.filter((g) => S.grades.kamoku.includes(g));
    const subs = ['数', '英', '理', '社', '国'];
    const cnt = (list, s) => list.filter((r) => eligible(r).some((c) => c.科目 === s)).length;
    const cntAny = (list) => list.filter((r) => eligible(r).length).length;
    const lines = gs.map((g) => { const l = rows.filter((r) => r.学年 === g); return { g, n: l.length, c: subs.map((s) => cnt(l, s)), any: cntAny(l) }; });
    const tot = { c: subs.map((s) => cnt(rows, s)), any: cntAny(rows) };
    const max = Math.max(1, ...lines.flatMap((x) => x.c));
    const cell = (n, s, g, isTot) => {
      const a = isTot ? 0 : n / max;
      const on = st.sort === s && (isTot ? gs.length > 1 : gs.length === 1);
      return h('td', { class: (n ? '' : 'z') + (on ? ' on' : ''), style: isTot ? 'background:#f1f3f7' : 'background:rgba(31,98,199,' + (0.08 + a * 0.72).toFixed(2) + ');color:' + (a > 0.55 ? '#fff' : '#123572'), title: (isTot ? '合計' : g) + '：' + (s === 'plus1' ? '追加できる科目がある生徒' : SN[s] + 'を追加できる生徒') + ' ' + n + '人（押すと一覧に）',
        onclick: () => { st.sort = s; st.tsort = { k: null, dir: -1 }; S.limit = 150; if (!isTot && gs.length > 1) { S.grades.kamoku = [g]; store.set('pc2.grades.kamoku', JSON.stringify([g])); } render(); } },
        h('span', { style: 'font-size:17px', text: n || '0' }), h('small', { style: 'font-weight:600', text: '人' }));
    };
    const tb = h('table', { class: 'heat' });
    tb.append(h('tr', null, h('th', { class: 'rl', text: '' }), ...subs.map((s) => h('th', { text: SN[s] + '追加' })), h('th', { text: '1科目以上' })));
    lines.forEach((x) => tb.append(h('tr', null, h('td', { class: 'rl' }, h('span', { class: 'gtag', text: x.g }), h('small', { class: 'rtag', text: ' ' + x.n + '人中' })), ...x.c.map((n, i) => cell(n, subs[i], x.g)), cell(x.any, 'plus1', x.g))));
    if (lines.length > 1) tb.append(h('tr', { class: 'tot' }, h('td', { class: 'rl', text: '合計', style: 'font-weight:900' }), ...tot.c.map((n, i) => cell(n, subs[i], '', true)), cell(tot.any, 'plus1', '', true)));
    const so = pool().filter((r) => r.scoreOnly).length;
    return h('div', { class: 'card' }, h('h3', null, '科目を追加できる生徒', h('small', { text: '学年 × 科目の人数。色が濃いほど多い。押すとその一覧に' })),
      h('p', { class: 'sub', text: '数学・英語は週2回になっていない生徒、理科・社会・国語は数学か英語を週2回受けていて、その科目を受けていない生徒です。' + (so ? '　クラス生・Passion+生（' + so + '人）は数えていません。' : '') }),
      rows.length ? h('div', { class: 'tscroll' }, tb) : h('div', { class: 'empty', text: '候補はいません' }));
  }
  /* ---- 教室別の比較（一部のログインだけ。選んだ学年の、見られる教室すべて） ---- */
  function compare() {
    if (!S.session.compare) return null;
    const rows = st.rows.filter((r) => !r.ikkan && !r.scoreOnly && S.grades.kamoku.includes(r.学年));
    const rs = uniq(rows.flatMap((r) => r.rooms));
    if (rs.length < 2) return null;
    const subs = ['数', '英', '理', '社', '国'];
    const lines = rs.map((rm) => { const l = rows.filter((r) => r.rooms.includes(rm)); return { rm, n: l.length, c: subs.map((s) => l.filter((r) => eligible(r).some((c) => c.科目 === s)).length) }; });
    const max = Math.max(1, ...lines.flatMap((x) => x.c));
    const tb = h('table', { class: 'heat' });
    tb.append(h('tr', null, h('th', { class: 'rl', text: '教室' }), ...subs.map((s) => h('th', { text: SN[s] + '追加' }))));
    lines.forEach((x) => tb.append(h('tr', null, h('td', { class: 'rl' }, x.rm, h('small', { class: 'rtag', text: ' ' + x.n + '人中' })),
      ...x.c.map((n, i) => { const a = n / max; return h('td', { class: n ? '' : 'z', style: 'background:rgba(31,98,199,' + (0.08 + a * 0.72).toFixed(2) + ');color:' + (a > 0.55 ? '#fff' : '#123572'), title: x.rm + '：' + SN[subs[i]] + 'を追加できる生徒 ' + n + '人（押すとその教室・科目の一覧に）', onclick: () => { st.sort = subs[i]; st.tsort = { k: null, dir: -1 }; setPicks([x.rm], rooms()); } }, String(n)); }))));
    return h('div', { class: 'card cmp', style: 'margin-bottom:16px' }, h('h3', null, '教室別の比較', h('small', { text: '科目を追加できる生徒の人数（教室 × 科目）。上の教室の選択に関係なく全教室。この欄は一部のログインだけに出ます' })), h('div', { class: 'tscroll', style: 'margin-top:8px' }, tb));
  }
  /* ---- 右上：スコアの決め方（図） ---- */
  function scoreCard() {
    const parts = [['テストの点が低い', 40, '90点以上は0、40点以下で満点'], ['本人の5科目平均より低い', 20, '平均より高いと引く（最大−20）'], ['前回より下がった', 25, '20点下がると満点'], ['通知表が低い', 18, '5→0・4→5・3→10・2以下→18']];
    const g = h('div', { class: 'hbars', style: 'grid-template-columns:max-content minmax(80px,1fr) max-content' });
    parts.forEach(([t, n, sub]) => g.append(h('div', { class: 'row', style: 'cursor:default' }, h('div', { class: 'lab', text: t }), h('div', { class: 'track' }, h('div', { class: 'fill', style: 'width:' + (n / 40) * 100 + '%;background:#e26a5f' })), h('div', { class: 'val' }, '最大 ' + n, h('small', { text: sub })))));
    return h('div', { class: 'card' }, h('h3', null, 'スコアの決め方', h('small', { text: '4つの合計（大きいほど、その科目を足す必要が高い）' })), h('div', { style: 'margin-top:10px' }, g),
      h('p', { class: 'mini', text: '数学・英語を受けていない（週1回の）生徒は、点数に関係なく先に出します。生徒の行を押すと、科目ごとの内訳が見られます。' }));
  }
  /* ---- 表 ---- */
  function subjCell(r, s, pick, ideal) {
    const lt = r.latest, lg = r.latestG;
    const on = r.taken.includes(s);
    const t = r.scoreOnly ? pick && pick.科目 === s : ideal.some((x) => x.s === s && x.c);
    const v = lt ? lt.v[s] : null, g = lg ? lg.v[s] : null, d = v != null ? r.diff[s] : null;
    const bad = v != null && r.avg5 != null && r.avg5 - v >= 5;
    const gl = g != null && lg.avg9 != null && g < lg.avg9;
    return h('span', { class: 'sc' + (on ? ' on' : '') + (t ? ' t' : ''), title: SN[s] + (on ? '（週' + (r.koma[s] || '?') + '回 受講中）' : '') + (t ? '・提案で足す（増やす）科目' : '') },
      h('span', { class: 'v' + (v == null ? ' none' : bad ? ' bad' : ''), text: v == null ? 'ー' : v }),
      h('span', { class: 'd ' + (d == null ? '' : d <= -5 ? 'dn' : d >= 5 ? 'up' : 'same'), text: d == null ? '' : d === 0 ? '±0' : (d < 0 ? '▼' : '▲') + Math.abs(d) }),
      h('span', { class: 'g' }, '通知表 ', h('b', { class: gl ? 'low' : '', text: g == null ? 'ー' : g })));
  }
  function nowTo(x) {
    const r = x.r;
    const now = CONFIG.SUBJ.filter((s) => r.taken.includes(s)).map((s) => h('span', { class: 'cur', title: SN[s] + ' 週' + (r.koma[s] || '?') + '回 受講中', text: s + (r.koma[s] || '') }));
    if (r.scoreOnly) return h('div', null, ...(now.length ? now : [h('span', { class: 'cur none', text: '受講なし' })]), h('div', { class: 'sotag', text: (r.scoreOnly === 'クラス' ? 'クラス生' : 'Passion+生') + '・スコア順' }));
    return h('div', { style: 'white-space:nowrap' }, ...(now.length ? now : [h('span', { class: 'cur none', text: 'なし' })]), h('span', { class: 'arrow', text: '→' }),
      ...x.ideal.map((y) => (y.c ? h('span', { class: 'add', title: SN[y.s] + (y.add ? 'を追加して週' : 'を週') + y.k + '回に', text: y.s + y.k }) : h('span', { class: 'cur', title: SN[y.s] + '（そのまま）', text: y.s + y.k }))));
  }
  function table() {
    const list = ranked(st.sort).filter((x) => matchQ('kamoku', x.r.名前));
    const mode = (arr) => { const m = {}; let best = '', n = 0; arr.forEach((v) => { if (v && (m[v] = (m[v] || 0) + 1) > n) { n = m[v]; best = v; } }); return best; };
    const cT = mode(list.map((x) => (x.r.latest ? testName(x.r.latest.label) : ''))), cG = mode(list.map((x) => gLabel(x.r.latestG)));
    const showRoom = rooms().length > 1;
    const cols = [{ k: 'no', label: '#', cls: 'r' }, { k: 'g', label: '学年', sort: (x) => GORDER[x.r.学年], first: 1 }, { k: 'n', label: '名前・中学校', sort: (x) => x.r.名前, first: 1 }];
    if (showRoom) cols.push({ k: 'r', label: '教室', sort: (x) => x.r.rooms.join(), first: 1 });
    cols.push({ k: 'pt', label: st.sort === 'plus1' ? 'スコア（いちばん高い科目）' : SN[st.sort] + 'のスコア', sort: (x) => x.pt }, { k: 'p', label: 'いまの受講 → 提案（赤）' });
    CONFIG.SUBJ.forEach((s) => cols.push({ k: s, label: SN[s], cls: 'c', sort: (x) => (x.r.latest ? x.r.latest.v[s] : null), first: 1 }));
    cols.push({ k: 'w', label: 'ほかの生徒と違う時期' });
    const norm = sortRows(list.filter((x) => !x.r.scoreOnly), cols, st.tsort), so = sortRows(list.filter((x) => x.r.scoreOnly), cols, st.tsort);
    const all = norm.concat(so);
    const row = (x, i) => {
      const r = x.r, tl = r.latest ? testName(r.latest.label) : '記録なし', gl = gLabel(r.latestG) || '記録なし';
      return h('tr', { class: r.scoreOnly ? 'so' : '', onclick: () => openDrawer(all, all.indexOf(x), drawer) },
        h('td', { class: 'r rtag', text: i + 1 }), h('td', null, h('span', { class: 'gtag', text: r.学年 })),
        h('td', { class: 'nm' }, r.名前, r.中学校 ? h('small', { text: r.中学校 }) : null),
        showRoom ? h('td', { class: 'rtag', text: r.rooms.join('／') }) : null,
        h('td', null, h('div', { class: 'ptv' }, h('b', { text: x.pt }), h('span', { class: 'bar' }, h('i', { style: 'width:' + Math.min(100, x.pt) + '%' })), st.sort === 'plus1' ? h('span', { class: 'rtag', text: SN[x.pick.科目] }) : null)),
        h('td', null, nowTo(x)),
        ...CONFIG.SUBJ.map((s) => h('td', { class: 'c' }, subjCell(r, s, x.pick, x.ideal))),
        h('td', null, tl !== cT ? h('div', { class: 'when diff', text: 'テスト ' + tl }) : null, gl !== cG ? h('div', { class: 'when diff', text: '通知表 ' + gl }) : null));
    };
    const shown = norm.slice(0, S.limit), rest = Math.max(0, S.limit - norm.length);
    const tb = h('tbody', null, ...shown.map(row));
    if (so.length && rest > 0) {
      tb.append(h('tr', { class: 'grp' }, h('td', { colspan: cols.length }, 'クラス生・Passion+生（' + so.length + '人）', h('small', { text: '受講している・していないに関係なく、' + (st.sort === 'plus1' ? '5科目のうち一番高い科目の' : SN[st.sort] + 'の') + 'スコアが高い順。科目追加の候補ではありません。' }))));
      so.slice(0, rest).forEach((x, i) => tb.append(row(x, i)));
    }
    const card = h('div', { class: 'card tablecard' });
    card.append(h('div', { class: 'thead' }, h('h2', { text: st.sort === 'plus1' ? '科目+1の候補' : SN[st.sort] + 'を追加する候補' }), h('span', { class: 'cnt', text: norm.length + '人' + (so.length ? '＋クラス生など' + so.length + '人' : '') }),
      h('span', { class: 'note', text: (st.sort === 'plus1' ? '足せる科目のうちスコアが一番高い1科目で並べています。' : SN[st.sort] + 'を足せる生徒だけを、' + SN[st.sort] + 'のスコアの高い順に。') + '　テスト：' + (cT || '－') + '　通知表：' + (cG || '－') + '（違う生徒は右の列に）' }),
      h('span', { class: 'legend' }, h('span', null, h('i', { class: 'sw on' }), '受講中'), h('span', null, h('i', { class: 'sw t' }), '提案で足す・週2回に'), h('span', null, h('i', { class: 'sw bad' }), '赤い点＝本人の5科目平均より5点以上低い／通知表の赤＝9教科平均より下'), h('span', null, '▲▼＝前回のテストから'))));
    card.append(all.length ? h('div', { class: 'tscroll' }, h('table', { class: 't' }, sortHead(cols, st.tsort), tb)) : h('div', { class: 'empty', text: S.q.kamoku ? '「' + S.q.kamoku + '」の生徒は候補にいません' : '候補はいません' }), moreBtn(all.length));
    return card;
  }
  /* ---- 生徒1人：科目ごとのスコアの内訳 ---- */
  function drawer(x, body, head) {
    const r = x.r;
    head.append(h('span', { class: 'gtag', text: r.学年 }), h('h2', { text: r.名前 }), r.scoreOnly ? h('span', { class: 'chip none', text: r.scoreOnly === 'クラス' ? 'クラス生' : 'Passion+生' }) : null);
    body.append(h('div', { class: 'dsub', text: [r.rooms.join('／'), r.中学校, r.志望校 ? '志望 ' + r.志望校 : ''].filter(Boolean).join('　') }));
    body.append(h('div', { class: 'card' }, h('h3', null, r.scoreOnly ? 'いまの受講' : 'いまの受講 → 提案'), h('div', { style: 'margin-top:8px' }, nowTo(x))));
    const sc = h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:10px' }, ...CONFIG.SUBJ.map((s) => h('div', { style: 'text-align:center' }, h('div', { class: 'flabel', text: SN[s] }), subjCell(r, s, x.pick, x.ideal))));
    body.append(h('div', { class: 'card' }, h('h3', null, '最新の成績', h('small', { text: 'テスト ' + (r.latest ? testName(r.latest.label) : '記録なし') + '　通知表 ' + (gLabel(r.latestG) || '記録なし') + (r.avg5 != null ? '　5科目平均 ' + r.avg5.toFixed(1) + '点' : '') })), sc));
    const el = eligible(r);
    if (el.length) {
      const cs = el.slice().sort((a, b) => b.score - a.score);
      const f = (v) => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');
      const tb = h('table', { class: 'brk' });
      tb.append(h('tr', null, h('th', { text: '内訳' }), ...cs.map((c) => h('th', { class: c === x.pick ? 'pick' : '', text: SN[c.科目] + (c === x.pick ? '（いま並べている科目）' : '') + (c.upgrade ? '（週' + c.upgrade + '→2）' : '') }))));
      const line = (label, fn, cls) => tb.append(h('tr', { class: cls || '' }, h('td', { text: label }), ...cs.map((c) => { const v = fn(c); return h('td', { class: typeof v === 'number' && v < 0 ? 'neg' : '', text: v == null ? 'ー' : typeof v === 'number' ? f(v) : v }); })));
      line('テストの点（最大40）', (c) => c.parts.pTest);
      line('5科目平均との差（±20）', (c) => c.parts.pGap);
      line('前回から下がった（最大25）', (c) => c.parts.pDrop);
      line('通知表（最大18）', (c) => c.parts.pGrade);
      line('スコア', (c) => c.score, 'sum');
      line('もとの数字', (c) => [c.last ? 'テスト' + c.last.v + '点' : '', c.prev ? '前回' + c.prev.v + '点' : '', c.g ? '通知表' + c.g.v : ''].filter(Boolean).join('・') || 'ー');
      body.append(h('div', { class: 'card' }, h('h3', null, r.scoreOnly ? '科目ごとのスコア' : '足せる科目のスコア', h('small', { text: '緑の数字はスコアを下げた分（平均より高い）' })), h('div', { class: 'tscroll', style: 'margin-top:8px' }, tb)));
      const why = x.pick && x.pick.why || [];
      if (why.length) body.append(h('div', { class: 'card' }, h('h3', null, SN[x.pick.科目] + 'をすすめる理由'), h('ul', { class: 'why' }, ...why.map((w) => h('li', { text: w })))));
    }
  }

  TABS.kamoku = {
    server: 'pcKamoku', grades0: ['中3'],
    init(d) { st.rows = d.rows || []; st.classRooms = d.classRooms || []; },
    rooms, allText: () => '全教室',
    view: () => [kpis(), pair(heat(), scoreCard()), compare(), table()],
    stop() { st.rows = []; },
    help: () => [h('h2', { text: '科目追加候補の見方' }),
      h('h3', { text: '画面の使い方' }),
      ul('上の帯の「数学追加・英語追加・理科追加・社会追加・国語追加・科目+1」で並べ方を選びます。', '「科目を追加できる生徒」は、選んだ教室の学年×科目の人数です。数字を押すと、その学年・その科目の一覧になります。', '生徒の行を押すと、右に科目ごとのスコアの内訳とすすめる理由が出ます（↑↓キーで前後の生徒へ）。'),
      h('h3', { text: '決まり（スマホ版・PC版と同じ）' }),
      ul('数学追加・英語追加：週2回になっていない（受けていない・週1回）生徒が対象。', '理科・社会・国語の追加：数学か英語を週2回受けていて、その科目を受けていない生徒が対象。', '科目+1：足せる科目のうち、スコアが一番高い1科目で並べます。', 'スコア：テストが低い・自分の5科目平均より低い・前回より下がった・通知表が低いほど大きくなります（科目による重みはなし）。', 'クラス生（かず家S・滝尾S・明野アクロスS・わさだDesakiS）とわさだP+・福間南P+は、受講に関係なくスコアの高い順に、表の最後にまとめます。科目追加の候補ではありません。', '中高一貫校の生徒と、退塾した生徒は出しません。'),
      h('h3', { text: '表の色' }),
      ul('緑の地＝いま受講している科目。太い赤枠＝提案で足す科目・週2回に増やす科目。', '赤い点＝本人の5科目平均より5点以上低い。通知表の赤＝本人の9教科平均より下。', '▲▼＝前回のテストからの増減（5点未満は灰色）。')],
  };
})();
