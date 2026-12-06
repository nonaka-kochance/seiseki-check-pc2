/* ===== 過去最高チェック（判定はスマホ版と同じ：kako_logic の judge・missing・gone） ===== */
(() => {
  const MODE = 'なし';
  const SUBJ = ['国', '社', '数', '理', '英'];
  const st = { list: 'take_ng', sort: { k: null, dir: -1 }, found: [], info: {}, judge: [], ok: false, msg: '' };
  const LISTS = {
    take_ng: { title: '受講科目で まだの生徒', note: '過去最高まで、あと何点（合計）が少ない順です。', f: (r) => r.在籍 === '在籍' && r['取得判定_' + MODE] === '未達成', near: '取得' },
    take_ok: { title: '受講科目で 達成した生徒', f: (r) => r.在籍 === '在籍' && r['取得判定_' + MODE] === '達成' },
    all_ng: { title: '全5科目で まだの生徒', note: '過去最高まで、あと何点（合計）が少ない順です。', f: (r) => r.在籍 === '在籍' && r['全科目判定_' + MODE] === '未達成', near: '全', five: true },
    all_ok: { title: '全5科目で 達成した生徒', f: (r) => r.在籍 === '在籍' && r['全科目判定_' + MODE] === '達成', five: true },
    known: { title: '判定した在籍生', f: (r) => r.在籍 === '在籍' },
    every: { title: '全員', f: () => true },
    unknown: { title: '受講科目不明の生徒', note: '受講科目タブ（通常コースのクラス・個別。体験コマを除く）に国・社・数・理・英がない生徒です。5科目すべてを表示します。', f: (r) => r.在籍 !== '在籍', five: true },
    na: { title: '判定不可の生徒', note: '比べる点数がまだない生徒です。', f: (r) => r.在籍 === '在籍' && r['取得判定_' + MODE] === '判定不可' },
    missing: { title: '成績表への登録漏れ', note: '在籍になっているのに★◯年度卒業生・テスト成績に名前がない生徒です。', src: 'missing' },
    gone: { title: '成績表での削除漏れ', note: '★◯年度卒業生・テスト成績に名前があるのに、在籍になっていない生徒です（退会の可能性）。', src: 'gone' },
  };
  const roomHit = (shown, room) => {
    const cut = (x) => { const m = String(x || '').match(/^(.*?)(SP|P\+|P|S|教室)?$/); return [m[1], m[2] === '教室' ? '' : (m[2] || '')]; };
    const a = cut(shown), b = cut(room);
    if (a[0] !== b[0]) return false;
    if (!a[1] || !b[1] || a[1] === b[1]) return true;
    return (a[1] === 'SP' && (b[1] === 'S' || b[1] === 'P')) || (b[1] === 'SP' && (a[1] === 'S' || a[1] === 'P'));
  };
  const rooms = () => (S.session.all ? st.found : uniq((S.session.rooms || []).map(grp)));
  const picks = () => picksFor(rooms());
  const inRoom = (room) => { const p = picks(); return p !== null && (!p.length || p.includes(grp(room))); };
  const base = () => st.judge.filter((r) => S.grades.kako.includes(r.学年) && inRoom(r.教室));
  const rosterRows = (key) => {
    const d = dash.data(LISTS[key].src);
    if (d.status !== 'ok') return [];
    const p = picks();
    if (p === null) return [];
    return d.data.filter((r) => r.名前 !== '（集計用）' && S.grades.kako.includes(r.学年) && (!p.length || p.some((w) => String(r.校舎 || '').split('・').some((x) => roomHit(x, w)))));
  };
  const rowsOf = (key) => {
    const L = LISTS[key];
    if (L.src) return rosterRows(key);
    const rows = base().filter(L.f);
    const by = (r) => (L.near ? r[L.near + 'あと計_' + MODE] ?? 9999 : 0);
    return rows.sort((a, b) => by(a) - by(b) || GORDER[a.学年] - GORDER[b.学年] || String(a.名前).localeCompare(String(b.名前), 'ja'));
  };
  const known = (r) => r.在籍 === '在籍';
  const verdict = (r, five) => (five || !known(r) ? r['全科目判定_' + MODE] : r['取得判定_' + MODE]);
  const atoOf = (r, five) => String((five || !known(r) ? r['全あと_' + MODE] : r['取得あと_' + MODE]) || '').split(' ').filter(Boolean).map((x) => [x.charAt(0), Number(x.slice(1))]);
  const atoSum = (r, five) => (five || !known(r) ? r['全あと計_' + MODE] : r['取得あと計_' + MODE]);
  const vchip = (r, five) => {
    if (!known(r) && !five) return h('span', { class: 'chip none', text: '受講科目不明' });
    const v = verdict(r, five);
    return h('span', { class: 'chip ' + (v === '達成' ? 'ok' : v === '未達成' ? 'ng' : 'none'), text: v === '達成' ? '🎉 達成' : v === '未達成' ? 'まだ' : '判定不可' });
  };
  const subjCell = (r, s, five) => {
    const txt = String(r[s + '_' + MODE] ?? '');
    const m = txt.match(/^(.*?)(?: ([○×]))?$/);
    const on = five || !known(r) || String(r.取得科目).includes(s);
    const cls = 'kc ' + (m[2] === '×' ? 'ng' : m[2] === '○' ? 'ok' : 'na') + (on ? '' : ' off');
    return h('span', { class: cls, title: on ? '左が基準点（前の学年の最高点）、右が今年度の最高点' : '受講していない科目' }, h('b', { text: (m[1] || '－') }), h('span', { text: m[2] === '○' ? '達成' : m[2] === '×' ? 'まだ' : on ? '' : '受講なし' }));
  };

  /* ---- 上の集計 ---- */
  function kpis() {
    const n = {};
    Object.keys(LISTS).forEach((k) => { n[k] = rowsOf(k).length; });
    const kbtn = (k, cls, label) => h('button', { type: 'button', class: 'kbtn ' + cls + (st.list === k ? ' on' : ''), onclick: () => pick(k) }, label, h('b', { text: n[k] }), '人');
    const card1 = h('div', { class: 'card kpi' }, ring(n.take_ok + n.take_ng ? n.take_ok / (n.take_ok + n.take_ng) : null, '#17824a'),
      h('div', { class: 'kv' }, h('div', { class: 'kt', text: '受講科目で過去最高（達成率）' }),
        h('div', { class: 'kbtns' }, kbtn('take_ng', 'ng', '🔥 まだ'), kbtn('take_ok', 'ok', '🎉 達成'))));
    const card2 = h('div', { class: 'card kpi' }, ring(n.all_ok + n.all_ng ? n.all_ok / (n.all_ok + n.all_ng) : null, '#3d7be0'),
      h('div', { class: 'kv' }, h('div', { class: 'kt', text: '全5科目で過去最高（達成率）' }),
        h('div', { class: 'kbtns' }, kbtn('all_ng', 'ng', 'まだ'), kbtn('all_ok', 'ok', '達成'))));
    const tile = (k, label, cls) => h('button', { type: 'button', class: 'tile ' + (cls || '') + (st.list === k ? ' on' : ''), onclick: () => pick(k) }, h('i', { text: label }), h('b', null, String(n[k]), h('small', { text: '人' })));
    const card3 = h('div', { class: 'card' }, h('h3', null, 'そのほか'),
      h('div', { class: 'tiles', style: 'margin-top:8px' }, tile('known', '判定した在籍生'), tile('every', '全員'), tile('unknown', '受講科目不明', n.unknown ? 'warn' : ''), tile('na', '判定不可'), tile('missing', '登録漏れ', n.missing ? 'warn' : ''), tile('gone', '削除漏れ', n.gone ? 'warn' : '')));
    return h('div', { class: 'grid', style: 'grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1.6fr)' }, card1, card2, card3);
  }
  /* ---- グラフ：科目別・学年別の達成率、あと少しの生徒（選んだ教室の中だけ。教室同士は比べない） ---- */
  function charts() {
    const rows = base().filter((r) => known(r));
    const rate = (rs) => { const a = rs.filter((r) => r['取得判定_' + MODE] === '達成').length, b = rs.filter((r) => r['取得判定_' + MODE] === '未達成').length; return { a, n: a + b, p: a + b ? a / (a + b) : null }; };
    // 科目別：その科目を受講している生徒のうち、過去最高を取れた割合（○÷（○＋×））
    const bySubj = SUBJ.map((s) => {
      let a = 0, n = 0;
      rows.forEach((r) => { if (!String(r.取得科目).includes(s)) return; const v = r[s + '判定_' + MODE]; if (v === '○') { a++; n++; } else if (v === '×') n++; });
      return { s, a, n, p: n ? a / n : null };
    });
    const byGrade = GRADES.filter((g) => S.grades.kako.includes(g)).map((g) => ({ g, ...rate(rows.filter((r) => r.学年 === g)) }));
    const SNAME = { 国: '国語', 社: '社会', 数: '数学', 理: '理科', 英: '英語' };
    const c1 = h('div', { class: 'card' }, h('h3', null, '科目別の達成率', h('small', { text: 'その科目を受講している生徒のうち、過去最高を取れた割合' })),
      h('div', { style: 'margin-top:10px' }, hbars(bySubj.map((x) => ({ label: SNAME[x.s], value: x.p || 0, text: x.p == null ? '－' : Math.round(x.p * 100) + '%', sub: x.a + '/' + x.n + '人', color: '#3d7be0', title: SNAME[x.s] + '：受講' + x.n + '人中 ' + x.a + '人が達成' })))),
      byGrade.length > 1 ? h('h3', { style: 'margin-top:18px' }, '学年別の達成率', h('small', { text: '受講科目で過去最高' })) : null,
      byGrade.length > 1 ? h('div', { style: 'margin-top:10px' }, hbars(byGrade.map((x) => ({ label: x.g, value: x.p || 0, text: x.p == null ? '－' : Math.round(x.p * 100) + '%', sub: x.a + '/' + x.n + '人', color: '#17824a' })))) : null);
    // あと少しで過去最高（受講科目、あと合計が少ない順）
    const near = rowsOf('take_ng').slice(0, 8);
    const c2 = h('div', { class: 'card' }, h('h3', null, '🔥 あと少しで過去最高', h('small', { text: '受講科目で、あと何点（合計）が少ない順。押すとくわしく' })));
    if (!near.length) c2.append(h('div', { class: 'empty', text: rows.length ? '🎉 全員が達成しています！' : '判定した生徒がいません' }));
    else {
      const all = rowsOf('take_ng');
      const tb = h('tbody', null, ...near.map((r, i) => h('tr', { onclick: () => openDrawer(all, i, drawer) },
        h('td', null, h('span', { class: 'gtag', text: r.学年 })), h('td', { class: 'nm', text: r.名前 }),
        h('td', null, h('div', { class: 'ato' }, h('span', { class: 'atot' }, 'あと' + atoSum(r, false) + '点'), ...atoOf(r, false).map(([s, n]) => h('span', { text: s + ' ' + n })))))));
      c2.append(h('table', { class: 't', style: 'margin-top:6px' }, tb));
    }
    return h('div', { class: 'grid g-2' }, c1, c2);
  }
  /* ---- 一覧の表 ---- */
  function table() {
    const L = LISTS[st.list];
    let rows = rowsOf(st.list).filter((r) => matchQ('kako', r.名前));
    const showRoom = rooms().length > 1;
    const card = h('div', { class: 'card tablecard' });
    card.append(h('div', { class: 'thead' }, h('h2', { text: L.title }), h('span', { class: 'cnt', text: rows.length + '人' }), h('span', { class: 'note', text: [S.grades.kako.length === 3 ? '' : S.grades.kako.join('・'), L.note || ''].filter(Boolean).join('　') }),
      L.src ? null : h('span', { class: 'legend' }, h('span', null, h('span', { class: 'kc ok', style: 'min-width:0;padding:0 6px' }, h('b', { text: '96→98' })), '左＝基準点（前の学年の最高）、右＝今年度の最高'), h('span', null, h('span', { class: 'kc off', style: 'min-width:0;padding:0 6px' }, h('b', { text: '70→65' })), '薄い＝受講していない科目'))));
    let cols, tr;
    if (L.src) {
      cols = [{ k: 'g', label: '学年', sort: (r) => GORDER[r.学年], first: 1 }, { k: 'n', label: '名前', sort: (r) => r.名前, first: 1 }, { k: 'r', label: '校舎', sort: (r) => r.校舎, first: 1 }, { k: 's', label: '中学校' }, { k: 'id', label: '生徒ID' }, { k: 'b', label: '備考' }];
      rows = sortRows(rows, cols, st.sort);
      tr = (r) => h('tr', { style: 'cursor:default' }, h('td', null, h('span', { class: 'gtag', text: r.学年 })), h('td', { class: 'nm', text: r.名前 }), h('td', { class: 'rtag', text: r.校舎 }), h('td', { text: r.中学校 || '' }), h('td', { class: 'rtag', text: r.生徒ID || '' }), h('td', { class: 'rtag', text: r.備考 || '' }));
    } else {
      const five = !!L.five;
      cols = [{ k: 'g', label: '学年', sort: (r) => GORDER[r.学年], first: 1 }, { k: 'n', label: '名前', sort: (r) => r.名前, first: 1 }];
      if (showRoom) cols.push({ k: 'r', label: '教室', sort: (r) => r.教室, first: 1 });
      cols.push({ k: 'v', label: '判定' }, { k: 'a', label: '過去最高まで あと', sort: (r) => atoSum(r, five), first: 1 });
      SUBJ.forEach((s) => cols.push({ k: s, label: s, cls: 'c', sort: (r) => r[s + '今年'] }));
      rows = sortRows(rows, cols, st.sort);
      tr = (r, i, all) => {
        const ato = verdict(r, five) === '未達成' ? atoOf(r, five) : [];
        const t = h('tr', { onclick: () => openDrawer(all, i, drawer) },
          h('td', null, h('span', { class: 'gtag', text: r.学年 })), h('td', { class: 'nm', text: r.名前 }),
          showRoom ? h('td', { class: 'rtag', text: r.教室 }) : null,
          h('td', null, vchip(r, five)),
          h('td', null, ato.length ? h('div', { class: 'ato' }, h('span', { class: 'atot' }, '計' + atoSum(r, five)), ...ato.map(([s, n]) => h('span', { text: s + ' ' + n }))) : null),
          ...SUBJ.map((s) => h('td', { class: 'c' }, subjCell(r, s, five))));
        return t;
      };
    }
    const shown = rows.slice(0, S.limit);
    const tb = h('tbody', null, ...shown.map((r, i) => tr(r, i, rows)));
    card.append(rows.length ? h('div', { class: 'tscroll' }, h('table', { class: 't' }, sortHead(cols, st.sort, () => {}), tb)) : h('div', { class: 'empty', text: S.q.kako ? '「' + S.q.kako + '」の生徒はいません' : '該当する生徒はいません' }), moreBtn(rows.length));
    return card;
  }
  /* ---- 生徒1人：基準点と今年度の最高、テストの記録 ---- */
  function drawer(r, body, head) {
    head.append(h('span', { class: 'gtag', text: r.学年 }), h('h2', { text: r.名前 }), vchip(r, false));
    body.append(h('div', { class: 'dsub', text: [r.教室, r.生徒ID ? '生徒ID ' + r.生徒ID : '', known(r) ? '受講科目：' + (r.取得科目 || '－') : '受講科目不明'].filter(Boolean).join('　') }));
    const ato = Object.fromEntries(atoOf(r, true));
    const box = h('div', { class: 'card' }, h('h3', null, '過去最高まで', h('small', { text: '○＝基準点　●＝今年度の最高（緑は達成・赤はまだ）' })));
    const g = h('div', { class: 'dumb', style: 'margin-top:12px' });
    SUBJ.forEach((s) => {
      const b = r[s + '基準'], n = r[s + '今年'], v = r[s + '判定_' + MODE];
      const on = !known(r) || String(r.取得科目).includes(s);
      const ln = h('div', { class: 'ln' }, h('div', { class: 'ax' }));
      if (b != null && n != null) { const lo = Math.min(b, n), hi = Math.max(b, n); ln.append(h('div', { class: 'seg2', style: 'left:' + lo + '%;width:' + (hi - lo) + '%;background:' + (v === '○' ? '#9ed8b6' : '#f2b8b5') })); }
      if (b != null) ln.append(h('div', { class: 'b', style: 'left:' + b + '%', title: '基準点 ' + b }));
      if (n != null) ln.append(h('div', { class: 'n', style: 'left:' + n + '%;background:' + (v === '○' ? '#17824a' : v === '×' ? '#d92d24' : '#8a94a6'), title: '今年度の最高 ' + n }));
      g.append(h('div', { class: 's' + (on ? '' : ' off'), text: s }), ln,
        h('div', { class: 't' }, h('b', { text: (b ?? '－') + ' → ' + (n ?? '－') }), '　', v === '○' ? h('span', { class: 'chip ok', text: '達成' }) : v === '×' ? h('span', { class: 'chip ng', text: 'あと ' + (ato[s] ?? '') + '点' }) : h('span', { class: 'chip none', text: '判定不可' }), on ? '' : h('span', { class: 'rtag', text: ' 受講なし' })));
    });
    box.append(g, h('div', { class: 'dumb', style: 'margin-top:2px' }, h('div'), h('div', { style: 'display:flex;justify-content:space-between;font-size:10.5px;color:#667085' }, h('span', { text: '0' }), h('span', { text: '50' }), h('span', { text: '100点' })), h('div')));
    body.append(box);
    // テストの記録（その学年のタブ）
    const gk = { 中3: 'g3_tests', 中2: 'g2_tests', 中1: 'g1_tests' }[r.学年];
    const row = Number(String(r.key).split('-')[1]);
    const d = dash.data(gk);
    if (d.status === 'ok') {
      const all = d.data.filter((t) => !t.登録のみ);
      const ts = all.filter((t) => t.行 === row).sort((a, b) => a.回 - b.回);
      if (ts.length) {
        const last = Math.max(...all.map((t) => t.学年次)), gn = Number(r.学年.slice(1));
        const tb = h('table', { class: 'gt' });
        tb.append(h('tr', null, h('th', { class: 'l', text: 'テスト' }), ...SUBJ.map((s) => h('th', { text: s }))));
        ts.forEach((t) => {
          const y = gn - (last - t.学年次);
          const cur = t.学年次 === last;
          tb.append(h('tr', null, h('th', { class: 'l', text: (y >= 1 ? '中' + y + ' ' : '') + t.テスト }), ...SUBJ.map((s) => {
            const v = t[s];
            const best = cur ? v != null && v === r[s + '今年'] : v != null && v === r[s + '基準'] && t.学年次 === last - 1;
            return h('td', { class: v == null ? 'none' : '', style: best ? 'font-weight:900;color:' + (cur ? '#123572' : '#667085') + ';background:' + (cur ? '#e8f0fd' : '#f1f3f7') : null, text: v ?? '－' });
          })));
        });
        body.append(h('div', { class: 'card' }, h('h3', null, '定期テストの記録', h('small', { text: '色つき＝基準点（前の学年の最高）と今年度の最高' })), h('div', { style: 'margin-top:10px' }, tb)));
      }
    }
  }
  /* ---- 教室別の比較（一部のログインだけ。選んだ学年の、見られる教室すべて） ---- */
  function compare() {
    if (!S.session.compare) return null;
    const rows = st.judge.filter((r) => S.grades.kako.includes(r.学年) && known(r));
    const rate = (rs) => { const a = rs.filter((r) => r['取得判定_' + MODE] === '達成').length, b = rs.filter((r) => r['取得判定_' + MODE] === '未達成').length; return { a, n: a + b, p: a + b ? a / (a + b) : null }; };
    const all = rate(rows);
    const by = uniq(rows.map((r) => grp(r.教室))).map((rm) => ({ rm, ...rate(rows.filter((r) => grp(r.教室) === rm)) })).filter((x) => x.n).sort((a, b) => b.p - a.p || b.n - a.n);
    if (by.length < 2) return null;
    const p = picksFor(rooms()) || [];
    return h('div', { class: 'card cmp', style: 'margin-bottom:16px' }, h('h3', null, '教室別の比較', h('small', { text: '受講科目で過去最高の達成率・縦線は全体（' + Math.round(all.p * 100) + '%）。上の教室の選択に関係なく全教室。教室名を押すとその教室だけに。この欄は一部のログインだけに出ます' })),
      hbars2(by.map((x) => ({ label: x.rm, value: x.p, text: Math.round(x.p * 100) + '%', sub: x.a + '/' + x.n + '人', color: '#17824a', on: p.includes(x.rm), onclick: () => setPicks([x.rm], rooms()) })), all.p));
  }
  function pick(k) { st.list = k; st.sort = { k: null, dir: -1 }; S.limit = 150; renderView(); }

  TABS.kako = {
    server: 'pcKako', grades0: ['中3', '中2', '中1'],
    init(raw) {
      dash._set(raw);
      st.info = raw._sp || {};
      const d = dash.data('judge');
      st.ok = d.status === 'ok'; st.msg = d.message || '';
      st.judge = st.ok ? d.data : [];
      st.found = uniq(st.judge.map((r) => grp(r.教室)));
    },
    rooms, allText: () => (S.session.all ? '全教室' : '担当の教室すべて'),
    view() {
      if (!st.ok) return [h('div', { class: 'err', text: 'データを読み込めませんでした：' + st.msg })];
      return [kpis(), charts(), compare(), table()];
    },
    stop() { st.judge = []; },
    help: () => [h('h2', { text: '過去最高チェックの見方' }),
      h('h3', { text: '画面の使い方' }),
      ul('上の数字（まだ・達成・そのほか）を押すと、下の表がその生徒の一覧に変わります（選んでいるものに枠）。', '教室と学年は上の帯で選べます（教室は3つの画面で共通）。グラフと数字は、選んだ教室・学年の生徒だけで数えます。', '表の見出しを押すと並べ替え。生徒の行を押すと、右に科目ごとの基準点と今年度の最高、テストの記録が出ます（↑↓キーで前後の生徒へ）。'),
      h('h3', { text: '判定のルール（スマホ版と同じ）' }),
      ul('今年度の最高点が基準点（前の学年の最高点）以上（同点もOK）なら達成です。', '中1と年度の途中で入った生徒は、今年度最初のテストが基準点です。そのテストが2学期期末以降（残り1回）のときは、80点以上でも達成です。', '「受講科目で過去最高」は、受講している科目がすべて達成のときです。', '中高一貫校の生徒は対象外です。わさだPassion+・福間南Passion+の生徒は、5科目すべてを受講科目として判定します。', '受講科目不明は、受講科目タブ（通常コースのクラス・個別。体験コマを除く）に国・社・数・理・英がない生徒です。判定不可は、比べる点数がまだない生徒です。', '登録漏れは、在籍になっているのに★◯年度卒業生・テスト成績に名前がない生徒。削除漏れは、名前があるのに在籍になっていない生徒です（退会の可能性）。')],
  };
})();
