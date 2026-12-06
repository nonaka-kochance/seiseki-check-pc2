
dash.loader('g3_tests', {
  description: 'シートの値を「生徒×テスト」の行に並べ替え。1学期のテストから新しい学年として数えます。',
  fn: ({ answer }) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    if (!a || !Array.isArray(a.values)) throw new Error('シートの値が読めませんでした: ' + Object.keys(a || {}).join(', '));
    const v = a.values;
    const labels = v[0] || [], head = v[1] || [];
    const subj = { '国': '国', '社': '社', '数': '数', '理': '理', '英': '英' };
    const blocks = [];
    let year = -1;
    for (let c = 4; c < head.length; c++) {
      if (head[c] === '順位') {
        const label = String(labels[c] || '').trim();
        if (label.startsWith('1学期') || year < 0) year++;
        const cols = {};
        for (let k = c + 1; k < c + 7 && k < head.length; k++) {
          const s = subj[String(head[k] || '').trim().charAt(0)];
          if (s) cols[s] = k;
        }
        blocks.push({ no: blocks.length + 1, year: year + 1, label, cols });
      }
    }
    const rows = [];
    for (let r = 2; r < v.length; r++) {
      const row = v[r] || [];
      const name = String(row[1] || '').trim();
      if (!name) continue;
      let has = false;
      for (const b of blocks) {
        const out = { 行: r + 1, 生徒ID: String(row[0] || '').trim(), 名前: name, 教室: String(row[2] || '').trim(), 中学校: String(row[3] || '').trim(), 回: b.no, 学年次: b.year, テスト: b.label };
        let any = false;
        for (const s of ['国', '社', '数', '理', '英']) {
          const t = b.cols[s] == null ? '' : String(row[b.cols[s]] ?? '').trim();
          const n = t === '' ? null : Number(t);
          out[s] = Number.isFinite(n) ? n : null;
          if (out[s] != null) any = true;
        }
        if (any) { rows.push(out); has = true; }
      }
      // 点数がまだ1つもない生徒も、タブに登録されていることが分かるよう1行残す（判定には使わない。登録漏れチェック用）
      if (!has) rows.push({ 行: r + 1, 生徒ID: String(row[0] || '').trim(), 名前: name, 教室: String(row[2] || '').trim(), 中学校: String(row[3] || '').trim(), 登録のみ: true });
    }
    return rows;
  },
});
dash.loader('g2_tests', {
  description: 'シートの値を「生徒×テスト」の行に並べ替え。1学期のテストから新しい学年として数えます。',
  fn: ({ answer }) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    if (!a || !Array.isArray(a.values)) throw new Error('シートの値が読めませんでした: ' + Object.keys(a || {}).join(', '));
    const v = a.values;
    const labels = v[0] || [], head = v[1] || [];
    const subj = { '国': '国', '社': '社', '数': '数', '理': '理', '英': '英' };
    const blocks = [];
    let year = -1;
    for (let c = 4; c < head.length; c++) {
      if (head[c] === '順位') {
        const label = String(labels[c] || '').trim();
        if (label.startsWith('1学期') || year < 0) year++;
        const cols = {};
        for (let k = c + 1; k < c + 7 && k < head.length; k++) {
          const s = subj[String(head[k] || '').trim().charAt(0)];
          if (s) cols[s] = k;
        }
        blocks.push({ no: blocks.length + 1, year: year + 1, label, cols });
      }
    }
    const rows = [];
    for (let r = 2; r < v.length; r++) {
      const row = v[r] || [];
      const name = String(row[1] || '').trim();
      if (!name) continue;
      let has = false;
      for (const b of blocks) {
        const out = { 行: r + 1, 生徒ID: String(row[0] || '').trim(), 名前: name, 教室: String(row[2] || '').trim(), 中学校: String(row[3] || '').trim(), 回: b.no, 学年次: b.year, テスト: b.label };
        let any = false;
        for (const s of ['国', '社', '数', '理', '英']) {
          const t = b.cols[s] == null ? '' : String(row[b.cols[s]] ?? '').trim();
          const n = t === '' ? null : Number(t);
          out[s] = Number.isFinite(n) ? n : null;
          if (out[s] != null) any = true;
        }
        if (any) { rows.push(out); has = true; }
      }
      // 点数がまだ1つもない生徒も、タブに登録されていることが分かるよう1行残す（判定には使わない。登録漏れチェック用）
      if (!has) rows.push({ 行: r + 1, 生徒ID: String(row[0] || '').trim(), 名前: name, 教室: String(row[2] || '').trim(), 中学校: String(row[3] || '').trim(), 登録のみ: true });
    }
    return rows;
  },
});
dash.loader('g1_tests', {
  description: 'シートの値を「生徒×テスト」の行に並べ替え。1学期のテストから新しい学年として数えます。',
  fn: ({ answer }) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    if (!a || !Array.isArray(a.values)) throw new Error('シートの値が読めませんでした: ' + Object.keys(a || {}).join(', '));
    const v = a.values;
    const labels = v[0] || [], head = v[1] || [];
    const subj = { '国': '国', '社': '社', '数': '数', '理': '理', '英': '英' };
    const blocks = [];
    let year = -1;
    for (let c = 4; c < head.length; c++) {
      if (head[c] === '順位') {
        const label = String(labels[c] || '').trim();
        if (label.startsWith('1学期') || year < 0) year++;
        const cols = {};
        for (let k = c + 1; k < c + 7 && k < head.length; k++) {
          const s = subj[String(head[k] || '').trim().charAt(0)];
          if (s) cols[s] = k;
        }
        blocks.push({ no: blocks.length + 1, year: year + 1, label, cols });
      }
    }
    const rows = [];
    for (let r = 2; r < v.length; r++) {
      const row = v[r] || [];
      const name = String(row[1] || '').trim();
      if (!name) continue;
      let has = false;
      for (const b of blocks) {
        const out = { 行: r + 1, 生徒ID: String(row[0] || '').trim(), 名前: name, 教室: String(row[2] || '').trim(), 中学校: String(row[3] || '').trim(), 回: b.no, 学年次: b.year, テスト: b.label };
        let any = false;
        for (const s of ['国', '社', '数', '理', '英']) {
          const t = b.cols[s] == null ? '' : String(row[b.cols[s]] ?? '').trim();
          const n = t === '' ? null : Number(t);
          out[s] = Number.isFinite(n) ? n : null;
          if (out[s] != null) any = true;
        }
        if (any) { rows.push(out); has = true; }
      }
      // 点数がまだ1つもない生徒も、タブに登録されていることが分かるよう1行残す（判定には使わない。登録漏れチェック用）
      if (!has) rows.push({ 行: r + 1, 生徒ID: String(row[0] || '').trim(), 名前: name, 教室: String(row[2] || '').trim(), 中学校: String(row[3] || '').trim(), 登録のみ: true });
    }
    return rows;
  },
});
// 「受講科目」タブ（受講契約）から コード.gs が作った クラス・個別 の2つの表。見出しで列を探し、行に（校舎・生徒ID・学年・科目だけ使う）
const lessonLoader = (tab) => ({
  description: '「受講科目」タブの' + tab + 'の行（通常コース）の見出しで列を探し、行に（校舎・生徒ID・学年・科目だけ使う）。',
  fn: ({ answer }) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    if (!a || !Array.isArray(a.values)) throw new Error('シートの値が読めませんでした: ' + Object.keys(a || {}).join(', '));
    const v = a.values;
    const head = (v[0] || []).map((h) => String(h).trim());
    const ix = (n) => head.indexOf(n);
    const iS = ix('校舎'), iId = ix('生徒ID'), iG = ix('学年'), iK = ix('科目');
    if ([iS, iId, iG, iK].some((x) => x < 0)) throw new Error('「受講科目」タブ（' + tab + '）に 校舎・生徒ID・学年・教科 の見出しが見つかりません');
    return v.slice(1).filter((r) => r && String(r[iId] ?? '').trim()).map((r) => ({
      生徒ID: String(r[iId] ?? '').trim(), 学年: String(r[iG] ?? '').trim(), 校舎: String(r[iS] ?? '').trim(), 科目: String(r[iK] ?? '').trim(),
    }));
  },
});
dash.loader('class_lessons', lessonLoader('クラス'));
dash.loader('kobetsu_lessons', lessonLoader('個別'));
// 「生徒の名簿」タブ：見出し「生徒ID」ごとのかたまり（中3・中2・中1）を読み、生徒ごとの行にする（登録漏れチェック用・試行）
dash.loader('roster', {
  description: '「生徒の名簿」タブの見出しで列を探し、生徒ごとの行に（生徒ID・校舎・状態・現学年・生徒名・学校名）。',
  fn: ({ answer }) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    const v = a && Array.isArray(a.values) ? a.values : [];
    const hi = v.findIndex((r) => (r || []).some((c) => String(c).trim() === '生徒ID'));
    if (hi < 0) return [];
    const head = v[hi].map((h) => String(h).trim());
    const starts = head.map((h, i) => (h === '生徒ID' ? i : -1)).filter((i) => i >= 0);
    const rows = [];
    starts.forEach((s, bi) => {
      const end = bi + 1 < starts.length ? starts[bi + 1] : head.length;
      const col = (n) => { const i = head.indexOf(n, s); return i >= 0 && i < end ? i : -1; };
      const c = { 校舎: col('校舎'), 状態: col('状態'), 学年: col('現学年'), 名前: col('生徒名'), 中学校: col('学校名') };
      for (let r = hi + 1; r < v.length; r++) {
        const row = v[r] || [];
        const id = String(row[s] ?? '').trim();
        if (!id) continue;
        const g = (k) => (c[k] < 0 ? '' : String(row[c[k]] ?? '').trim());
        rows.push({ 生徒ID: id, 校舎: g('校舎'), 状態: g('状態'), 学年: g('学年'), 名前: g('名前'), 中学校: g('中学校') });
      }
    });
    return rows;
  },
});
dash.calc('missing', {
  inputs: ['roster', 'g3_tests', 'g2_tests', 'g1_tests'],
  title: '成績表への登録漏れ',
  description: '「生徒の名簿」タブの在塾生（中高一貫校を除く）のうち、同じ学年の定期テストのタブに生徒IDが見つからない生徒。',
  fn: (roster, g3_tests, g2_tests, g1_tests) => {
    const gradeOf = (g) => (String(g).match(/中[１1]/) ? '中1' : String(g).match(/中[２2]/) ? '中2' : String(g).match(/中[３3]/) ? '中3' : '');
    const IKKAN = ['大分豊府', '大分岩田', '大分向陽', '大分大分', '宮崎日本大学', '宮崎宮崎学園', '宮崎宮崎西附属', '宮崎宮崎第一', '別府明豊', '宮崎日向学院',
      '大分豊府中', '大分岩田中', '大分向陽中', '大分中', '宮崎日本大学中', '宮崎学園中', '宮崎西高附属中', '宮崎第一中', '明豊中', '日向学院中'];
    const ids = { 中3: new Set(g3_tests.map((t) => t.生徒ID)), 中2: new Set(g2_tests.map((t) => t.生徒ID)), 中1: new Set(g1_tests.map((t) => t.生徒ID)) };
    const shortRoom = (s) => String(s || '').replace(/＋/g, '+').replace(/\s/g, '').replace(/Passion(\+?)$/, 'P$1').replace(/Spirits$/, 'S');
    const order = { 中3: 0, 中2: 1, 中1: 2 };
    // 名簿でPとSの区別がない校舎名は、一覧では次のように表示する（11/11 野中さん指定）
    const ROSTER_ROOM = { 滝尾教室: '滝尾SP', 明野Spirits: '明野アクロスSP', わさだDesaki: 'わさだDesakiSP' };
    const out = [];
    for (const r of roster) {
      const gr = gradeOf(r.学年);
      if (!gr) continue;
      if (r.状態 && r.状態 !== '在塾') continue;
      if (String(r.中学校 || '').split('/').some((x) => IKKAN.includes(x.trim()))) continue;
      if (ids[gr].has(r.生徒ID)) continue;
      const other = ['中3', '中2', '中1'].find((g) => g !== gr && ids[g].has(r.生徒ID));
      out.push({ key: gr + '-' + r.生徒ID, 学年: gr, 校舎: shortRoom(ROSTER_ROOM[String(r.校舎 || '').trim()] || r.校舎), 生徒ID: r.生徒ID, 名前: r.名前, 中学校: r.中学校, 備考: other ? other + 'のタブに登録あり' : '' });
    }
    return out.sort((a, b) => order[a.学年] - order[b.学年] || a.校舎.localeCompare(b.校舎, 'ja') || a.生徒ID.localeCompare(b.生徒ID, 'ja', { numeric: true }));
  },
});
dash.calc('gone', {
  inputs: ['roster', 'g3_tests', 'g2_tests', 'g1_tests'],
  title: '名簿にいない生徒',
  description: '定期テストのタブに生徒IDがあるのに、「生徒の名簿」タブにいない生徒（退会の可能性）。',
  fn: (roster, g3_tests, g2_tests, g1_tests) => {
    if (!roster.length) return [];
    const inRoster = new Set(roster.map((r) => r.生徒ID));
    const shortRoom = (s) => String(s || '').replace(/＋/g, '+').replace(/\s/g, '').replace(/Passion(\+?)$/, 'P$1').replace(/Spirits$/, 'S');
    const order = { 中3: 0, 中2: 1, 中1: 2 };
    const m = new Map();
    for (const [gr, tests] of [['中3', g3_tests], ['中2', g2_tests], ['中1', g1_tests]]) {
      for (const t of tests) {
        const id = String(t.生徒ID ?? '').trim();
        if (!id || inRoster.has(id)) continue;
        const k = gr + '-' + id;
        if (!m.has(k)) m.set(k, { key: 'gone-' + k, 学年: gr, 校舎s: [], 生徒ID: id, 名前: t.名前, 中学校: t.中学校 });
        const room = shortRoom(t.教室);
        if (room && !m.get(k).校舎s.includes(room)) m.get(k).校舎s.push(room);
      }
    }
    return [...m.values()].map((r) => ({ key: r.key, 学年: r.学年, 校舎: r.校舎s.join('・'), 生徒ID: r.生徒ID, 名前: r.名前, 中学校: r.中学校 }))
      .sort((a, b) => order[a.学年] - order[b.学年] || a.校舎.localeCompare(b.校舎, 'ja') || a.生徒ID.localeCompare(b.生徒ID, 'ja', { numeric: true }));
  },
});
dash.calc('courses', {
  inputs: ['class_lessons', 'kobetsu_lessons'],
  title: '受講科目（クラス・個別）',
  description: '「受講科目」タブ（通常コースのクラス・個別）を、生徒ID・学年・校舎ごとにまとめ、契約がある教科（国・社・数・理・英。英語演習・数学演習も含む）を受講科目とする。',
  fn: (class_lessons, kobetsu_lessons) => {
    const groups = new Map();
    for (const [kind, rows] of [['クラス', class_lessons], ['個別', kobetsu_lessons]]) {
      for (const r of rows) {
        const k = r.生徒ID + '|' + r.学年 + '|' + r.校舎;
        if (!groups.has(k)) groups.set(k, { 生徒ID: r.生徒ID, 姓: '', 名: '', 学年: r.学年, 校舎: r.校舎, 科目: new Set(), 区分: new Set() });
        const g = groups.get(k);
        g.科目.add(r.科目); g.区分.add(kind);
      }
    }
    return [...groups.values()].map((g) => ({ 生徒ID: g.生徒ID, 姓: '', 名: '', 学年: g.学年, 校舎: g.校舎, 最新受講状況: [...g.科目].join(' '), 区分: [...g.区分].join('・') }));
  },
});
dash.calc('judge', {
  inputs: ['g3_tests', 'g2_tests', 'g1_tests', 'courses'],
  title: '生徒ごとの過去最高判定',
  description: '前の学年の科目別最高点（記録がない中1・途中入塾は今年度最初の点数、残り1回なら80点ラインも可）を基準に、今年度の最高点と比べ、受講科目・全5科目について達成か判定（基準点なし／80／90の3通り）。',
  fn: (g3_tests, g2_tests, g1_tests, courses) => {
    const SUBJ = ['国', '社', '数', '理', '英'];
    const MODES = [['なし', null], ['80', 80], ['90', 90]];
    const norm = (s) => String(s || '').replace(/[\s　]/g, '');
    const gradeOf = (g) => (String(g).match(/中[１1]/) ? '中1' : String(g).match(/中[２2]/) ? '中2' : String(g).match(/中[３3]/) ? '中3' : '');
    const byId = new Map(), byName = new Map();
    for (const c of courses) {
      const gr = gradeOf(c.学年);
      if (!gr) continue;
      const item = { ...c, gr, nm: norm(c.姓 + c.名) };
      if (c.生徒ID) { if (!byId.has(c.生徒ID)) byId.set(c.生徒ID, []); byId.get(c.生徒ID).push(item); }
      const k = gr + '|' + item.nm;
      if (!byName.has(k)) byName.set(k, []); byName.get(k).push(item);
    }
    const subjOf = (txt) => {
      const map = { 国語: '国', 社会: '社', 数学: '数', 算数: '数', 理科: '理', 英語: '英' };
      const set = new Set();
      for (const m of String(txt).matchAll(/国語|社会|数学|算数|理科|英語/g)) set.add(map[m[0]]);
      return SUBJ.filter((s) => set.has(s));
    };
    const out = [];
    for (const [grade, tests0] of [['中3', g3_tests], ['中2', g2_tests], ['中1', g1_tests]]) {
      const tests = tests0.filter((t) => !t.登録のみ);
      const lastYear = Math.max(...tests.map((t) => t.学年次));
      // 各テストが年度の何回目か（1学期期末=1 … 学年末=4）
      const TESTS_PER_YEAR = 4;
      const posOf = new Map();
      for (const y of new Set(tests.map((t) => t.学年次))) {
        [...new Set(tests.filter((t) => t.学年次 === y).map((t) => t.回))].sort((a, b) => a - b).forEach((no, i) => posOf.set(no, i + 1));
      }
      const students = new Map();
      for (const t of tests) {
        if (!students.has(t.行)) students.set(t.行, []);
        students.get(t.行).push(t);
      }
      for (const [row, ts] of students) {
        const s0 = ts[0];
        // 中高一貫校の生徒は過去最高チェックの対象外（学校名の「/」区切りのどれかが一致したら外す）
        const IKKAN = ['大分豊府', '大分岩田', '大分向陽', '大分大分', '宮崎日本大学', '宮崎宮崎学園', '宮崎宮崎西附属', '宮崎宮崎第一', '別府明豊', '宮崎日向学院',
          '大分豊府中', '大分岩田中', '大分向陽中', '大分中', '宮崎日本大学中', '宮崎学園中', '宮崎西高附属中', '宮崎第一中', '明豊中', '日向学院中'];
        if (String(s0.中学校 || '').split('/').some((x) => IKKAN.includes(x.trim()))) continue;
        const nm = norm(s0.名前);
        let cands = (s0.生徒ID && byId.get(s0.生徒ID)) || [];
        cands = cands.filter((c) => c.gr === grade);
        // 同じ生徒が複数の教室に載っている（併用）ときは、すべての行の受講科目を合わせる
        const merge = (rows) => (rows.length ? { ...rows[0], 最新受講状況: rows.map((c) => c.最新受講状況).join(' '), 校舎一覧: rows.map((c) => c.校舎), 行一覧: rows } : null);
        // 「受講科目」タブは生徒IDで照合する（氏名は使わない）
        const hit = cands.length ? merge(cands) : null;
        // わさだPassion+・福間南Passion+ の生徒は、受講状況に関わらず5科目すべてを受講科目とする
        const ALL5_ROOMS = ['わさだPassion+', '福間南Passion+'];
        const all5 = ALL5_ROOMS.includes(String(s0.教室 || '').replace(/＋/g, '+').trim());
        // 教室はテストのタブが正。「受講科目」タブの行のうち、テストのタブと同じ教室の行の科目だけを使う
        // （違う校舎の行も、同じ校舎でもPassion／Spiritsが違う行も見ない。同じ教室の行がなければ受講科目不明）
        // 書き方の違い（＋と+、P→Passion、S→Spirits）はそろえる。明野と明野アクロスは別の教室。
        // 種別（Passion／Spirits）が書かれていない教室名は、その校舎のどちらの種別とも同じ教室とみなす
        // 「受講科目」タブには明野アクロスの校舎がなく、明野アクロスの生徒（Passion・Spirits）は「明野Spirits」の行に入っている。
        // そのため、テストのタブで明野アクロスの生徒は「明野Spirits」の行で受講科目を判断する
        const roomKey = (s) => {
          const x = String(s || '').replace(/＋/g, '+').replace(/\s/g, '');
          const m = x.match(/^(.*?)(Passion\+|Passion|Spirits|教室|P|S)?$/);
          const typ = { P: 'Passion', S: 'Spirits', 教室: '' }[m[2]] ?? (m[2] || '');
          return [m[1], typ];
        };
        const sameRoom = (a, b) => {
          const [ca, ta] = roomKey(a); const [cb, tb] = roomKey(b);
          if (cb === '明野アクロス') return ca === '明野' && ta === 'Spirits';
          return ca === cb && (ta === tb || !ta || !tb);
        };
        const own = hit ? (hit.行一覧 || [hit]).filter((c) => sameRoom(c.校舎, s0.教室)) : [];
        const ownStatus = own.map((c) => c.最新受講状況).join(' ');
        const taken = all5 ? SUBJ.slice() : own.length ? subjOf(ownStatus) : [];
        // 「受講科目」タブに同じ教室の契約がない（国・社・数・理・英がない）→ 受講科目不明
        const known = all5 || (!!hit && taken.length > 0);
        const d3sum = (arr) => arr.reduce((t, x) => t + x[1], 0);
        // 画面の教室名は Passion→P、Spirits→S と短く表記する（例：わさだDesakiPassion → わさだDesakiP、わさだPassion+ → わさだP+）
        const shortRoom = (s) => String(s || '').replace(/＋/g, '+').replace(/\s/g, '').replace(/Passion(\+?)$/, 'P$1').replace(/Spirits$/, 'S');
        const rec = { key: grade + '-' + row, 学年: grade, 教室: shortRoom(s0.教室), 名前: s0.名前, 生徒ID: s0.生徒ID, 在籍: known ? '在籍' : '受講科目不明', 最新受講状況: ownStatus, 取得科目: known ? taken.join('') : '受講科目不明' };
        const prevYear = lastYear - 1;
        // cutoff：今年度の何回目のテストまでを見るか（推移用）。Infinity＝最新まで
        const scoresAt = (s, cutoff) => {
          const prev = grade === '中1' ? [] : ts.filter((t) => t.学年次 === prevYear && t[s] != null).map((t) => t[s]);
          const seq = ts.filter((t) => t.学年次 === lastYear && t[s] != null && (posOf.get(t.回) || 0) <= cutoff).sort((a, b) => a.回 - b.回);
          if (prev.length) {
            // 前年度の記録あり：前年度の最高点が基準
            return { b: Math.max(...prev), n: seq.length ? Math.max(...seq.map((t) => t[s])) : null, rescue: false };
          }
          // 前年度の記録なし（中1・途中入塾）：今年度最初のテストが基準、その後のテストで比べる
          // 基準のテストが年度の3回目（2学期期末）以降＝残り1回なら、点数ライン（80点、90点設定時は90点）でも達成
          return {
            b: seq.length ? seq[0][s] : null,
            n: seq.length > 1 ? Math.max(...seq.slice(1).map((t) => t[s])) : null,
            rescue: seq.length ? (posOf.get(seq[0].回) || 0) >= TESTS_PER_YEAR - 1 : false,
          };
        };
        const verdictOf = (sc, th) => {
          if (sc.n == null) return null;
          if (th != null && sc.n >= th) return true;
          if (sc.rescue && sc.n >= (th ?? 80)) return true;
          if (sc.b == null) return null;
          return sc.n >= sc.b;
        };
        // 達成まであと何点（×の科目だけ）：基準点、または80点・90点ラインのうち近い方まで
        const needOf = (sc, th) => {
          const c = [sc.b - sc.n];
          if (th != null) c.push(th - sc.n);
          if (sc.rescue) c.push((th ?? 80) - sc.n);
          return Math.max(1, Math.min(...c));
        };
        const judgeSet = (set, v) => {
          const vs = set.map((s) => v[s]).filter((x) => x !== null);
          if (!vs.length) return '判定不可';
          return vs.every((x) => x) ? '達成' : '未達成';
        };
        const final = {};
        for (const s of SUBJ) {
          final[s] = scoresAt(s, Infinity);
          rec[s + '基準'] = final[s].b;
          rec[s + '今年'] = final[s].n;
        }
        for (const [mk, th] of MODES) {
          const v = {};
          for (const s of SUBJ) v[s] = verdictOf(final[s], th);
          rec['取得判定_' + mk] = known ? judgeSet(taken, v) : '－';
          rec['全科目判定_' + mk] = judgeSet(SUBJ, v);
          const needs = (set) => set.filter((s) => v[s] === false).map((s) => [s, needOf(final[s], th)]);
          const tk = known ? needs(taken) : [], al = needs(SUBJ);
          // 全科目を持っておき、表では列に収まる分だけ表示して残りを「…」にする（合計点は全科目で計算）
          const short = (arr) => arr.map(([s, n]) => s + n).join(' ');
          rec['取得あと_' + mk] = short(tk);
          rec['取得あと計_' + mk] = tk.length ? d3sum(tk) : null;
          rec['全あと_' + mk] = short(al);
          rec['全あと計_' + mk] = al.length ? d3sum(al) : null;
          for (const s of SUBJ) {
            const x = v[s], b = final[s].b, n = final[s].n;
            rec[s + '判定_' + mk] = x === null ? '' : x ? '○' : '×';
            rec[s + '_' + mk] = (b == null && n == null) ? '' : (b ?? '－') + '→' + (n ?? '－') + (x === null ? '' : x ? ' ○' : ' ×');
          }
        }
        out.push(rec);
      }
    }
    return out;
  },
});
dash.calc('summary', {
  inputs: ['judge'],
  title: '学年・教室別の達成数',
  description: '在籍生について、学年・教室・基準点ごとに達成・未達成の人数と達成率、受講科目ごとの更新率（更新した科目数÷受講科目数）を数えたもの。科目別達成率は受講に関わらず全員で数える。',
  fn: (judge) => {
    const out = [];
    const groups = new Map();
    for (const r of judge) {
      for (const gr of [r.学年, '全学年']) for (const room of ['全教室', r.教室]) {
        const k = gr + '|' + room;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(r);
      }
    }
    for (const [k, rs] of groups) {
      const [学年, 教室] = k.split('|');
      for (const 基準 of ['なし', '80', '90']) {
        const ins = rs.filter((r) => r.在籍 === '在籍');
      const cnt = (f, v) => ins.filter((r) => r[f + '_' + 基準] === v).length;
        const a1 = cnt('取得判定', '達成'), m1 = cnt('取得判定', '未達成');
        const a2 = cnt('全科目判定', '達成'), m2 = cnt('全科目判定', '未達成');
        // 受講科目ごとの更新率：受講科目（○か×が付いた科目）の数を分母に、○の科目の数を数える
        let su = 0, sn = 0;
        for (const r of ins) for (const s of String(r.取得科目)) {
          const v = r[s + '判定_' + 基準];
          if (v === '○') { su++; sn++; } else if (v === '×') sn++;
        }
        // 科目別達成率：受講に関わらず、その科目に○か×が付いた生徒（受講科目不明の生徒も含む）
        const bySubj = {};
        for (const s of ['国', '社', '数', '理', '英']) {
          const o = rs.filter((r) => r[s + '判定_' + 基準] === '○').length, x = rs.filter((r) => r[s + '判定_' + 基準] === '×').length;
          bySubj[s + '達成'] = o; bySubj[s + '判定数'] = o + x; bySubj[s + '達成率'] = o + x ? o / (o + x) : null;
        }
        out.push({ key: 学年 + '|' + 教室 + '|' + 基準, 学年, 教室, 基準, 在籍生: ins.length, タブなし: rs.length - ins.length, 取得達成: a1, 取得未達成: m1, 取得達成率: a1 + m1 ? a1 / (a1 + m1) : null, 全科目達成: a2, 全科目未達成: m2, 全科目達成率: a2 + m2 ? a2 / (a2 + m2) : null, 取得判定不可: cnt('取得判定', '判定不可'), 全科目判定不可: cnt('全科目判定', '判定不可'), 科目更新: su, 科目判定数: sn, 科目更新率: sn ? su / sn : null, ...bySubj });
      }
    }
    return out;
  },
});
