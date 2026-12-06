/**
 * 科目追加候補（スマホ版）の CONFIG と Logic（計算）を取り出したもの。スマホ版と同じ計算をサーバーで行う。
 * build.py で作るファイル。直接は直さない（src/ のスマホ版のコードを直して build.py を実行）。
 */
var Kamoku = (function () {
/* ===== 設定（GASに移すときもこのまま使える） ===== */
const CONFIG = {
  // 2026-11-28 野中さん：読み先を「科目追加用_定期テスト・内申点CSV（自動更新）」に変更（定期テスト・内申点・受講科目すべて）
  DATA_ID: '1DKSyeecbUmEDU6jocpW19PXT-jsQxnl9FdfSUwLlyv8',
  SUBJ: ['数', '英', '理', '国', '社'],               // 優先順
  SUBJ_NAME: { 数: '数学', 英: '英語', 理: '理科', 国: '国語', 社: '社会' },
  WEIGHT: { 数: 1, 英: 1, 理: 1, 国: 1, 社: 1 },        // 2026-12-04 野中さん：スマホ版は科目による重みなし（テストと通知表だけ）
  LOW_SCORE: 60,                                       // 成績の欄で赤く目立たせる目安：テストは60点未満、評定は本人の9教科平均より低い科目
  MUST_KOMA: 2,                                        // 英数は週2回以上が基本
  MUST: ['数', '英'],                                  // 基本必須：未受講なら点数に関係なくA
  PRI_LABEL: { 数: '必須', 英: '必須', 理: '優先1', 国: '優先2', 社: '優先2' },
  RANK_A: 40, RANK_B: 25,
  COURSE_TYPE: '1', COURSE_FORMS: ['クラス', '個別'], SKIP_CONTRACTS: ['体験コマ'],
  ALL5_ROOMS: ['わさだPassion+', '福間南Passion+'],
  SKIP_ROOMS: ['大学受験専門館'],
  // 2026-11-28 野中さん：同じ校舎でクラスと個別がある教室は分ける（受講科目タブの「授業形態」で判断）
  SPLIT_ROOMS: [
    { re: /^明野(Spirits|S$|アクロス)/, クラス: '明野アクロスS', 個別: '明野アクロスP' },
    { re: /^滝尾/, クラス: '滝尾S', 個別: '滝尾P' },
    { re: /^わさだDesaki/, クラス: 'わさだDesakiS', 個別: 'わさだDesakiP' },
  ],
  // クラスの生徒の科目追加は考えない → この教室は出さない（教室の選択肢にも出さない）
  HIDE_ROOMS: ['かず家S', '滝尾S', '明野アクロスS', 'わさだDesakiS'],                     // 2026-11-28 野中さん：この名前を含む校舎は出さない
  IKKAN: ['大分豊府', '大分岩田', '大分向陽', '大分大分', '宮崎日本大学', '宮崎宮崎学園', '宮崎宮崎西附属', '宮崎宮崎第一', '別府明豊', '宮崎日向学院'],
};

/* ===== 計算（画面に依存しない。GASのサーバー側にもそのまま移せる） ===== */
const Logic = (() => {
  const S5 = ['国', '社', '数', '理', '英'];
  const num = (x) => { const t = String(x ?? '').trim(); if (t === '') return null; const n = Number(t); return Number.isFinite(n) ? n : null; };
  const str = (x) => String(x ?? '').trim();
  const half = (x) => String(x ?? '').replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xFEE0));
  // 「中１ ３学期期末テスト」→「中1 学年末」、「中２ ２学期中間テスト」→「中2 2学期中間」
  const testLabel = (x) => half(x).replace(/\s+/g, ' ').trim().replace(/テスト$/, '').replace(/3学期期末$/, '学年末').trim();
  // 「中1\n 2学期末」→「中1 2学期（前期）」（2026-11-28 野中さん指定の呼び方）
  const gradeLabel = (x) => half(x).replace(/\s+/g, ' ').trim().replace(/1学期末$/, '1学期').replace(/2学期末?$/, '2学期（前期）').replace(/学年末$/, '学年末（後期）');
  const headerRow = (values) => values.findIndex((r) => (r || []).some((x) => /^(ICC)?生徒ID$/.test(str(x))));
  const gone = (st) => /退/.test(st);   // 退塾した生徒は出さない
  const gradeOf = (g) => (/中[１1]/.test(g) ? '中1' : /中[２2]/.test(g) ? '中2' : /中[３3]/.test(g) ? '中3' : '');
  const subjOfText = (txt) => {
    const map = { 国語: '国', 社会: '社', 数学: '数', 算数: '数', 理科: '理', 英語: '英' };
    const set = new Set();
    for (const m of String(txt).matchAll(/国語|社会|数学|算数|理科|英語/g)) set.add(map[m[0]]);
    return set;
  };
  // 教室名の照合（過去最高チェックと同じ決まり）
  const roomKey = (s) => {
    const x = String(s || '').replace(/＋/g, '+').replace(/\s/g, '');
    const m = x.match(/^(.*?)(Passion\+|Passion|Spirits|教室|P|S)?$/);
    const typ = { P: 'Passion', S: 'Spirits', 教室: '' }[m[2]] ?? (m[2] || '');
    return [m[1], typ];
  };
  const sameRoom = (courseRoom, testRoom) => {
    const [ca, ta] = roomKey(courseRoom); const [cb, tb] = roomKey(testRoom);
    if (cb === '明野アクロス') return ca === '明野' && ta === 'Spirits';
    return ca === cb && (ta === tb || !ta || !tb);
  };
  // クラス・個別で分ける教室なら、その教室名（例：滝尾教室×個別→滝尾P）。分けない教室は ''
  const roomOf = (s, form) => {
    const x = String(s || '').replace(/＋/g, '+').replace(/\s/g, '');
    const sp = CONFIG.SPLIT_ROOMS.find((r) => r.re.test(x));
    return sp ? (sp[form] || '') : '';
  };
  const shortRoom = (s) => String(s || '').replace(/＋/g, '+').replace(/\s/g, '').replace(/Passion(\+?)$/, 'P$1').replace(/Spirits$/, 'S');

  // 受講科目タブ → 生徒IDごとの [{校舎, 学年, 科目Set}]
  function parseCourses(values) {
    const head = (values[0] || []).map(str);
    const ix = (n) => head.indexOf(n);
    const c = { room: ix('校舎'), id: ix('生徒ID'), grade: ix('学年'), subj: ix('教科'), form: ix('授業形態'), type: ix('タイプ'), contract: ix('契約区分'), koma: ix('週コマ') };
    for (const k of ['room', 'id', 'grade', 'subj', 'form', 'type']) if (c[k] < 0) throw new Error('「受講科目」タブの見出しが見つかりません（校舎・生徒ID・学年・教科・授業形態・タイプ）');
    const byId = new Map();
    for (let r = 1; r < values.length; r++) {
      const row = values[r] || [];
      const id = str(row[c.id]);
      if (!id) continue;
      if (str(row[c.type]) !== CONFIG.COURSE_TYPE) continue;
      if (!CONFIG.COURSE_FORMS.includes(str(row[c.form]))) continue;
      if (c.contract >= 0 && CONFIG.SKIP_CONTRACTS.includes(str(row[c.contract]))) continue;
      const gr = gradeOf(str(row[c.grade]));
      if (!gr) continue;
      const subs = subjOfText(row[c.subj]);
      if (!byId.has(id)) byId.set(id, []);
      const list = byId.get(id);
      const room = str(row[c.room]);
      const form = str(row[c.form]);
      let e = list.find((x) => x.校舎 === room && x.学年 === gr && x.形態 === form);
      if (!e) { e = { 校舎: room, 学年: gr, 形態: form, 科目: new Set(), コマ: {} }; list.push(e); }
      const k = c.koma >= 0 ? num(row[c.koma]) : null;
      subs.forEach((s) => { e.科目.add(s); if (k != null) e.コマ[s] = (e.コマ[s] || 0) + k; });
    }
    return byId;
  }

  // 定期テストのタブ → 生徒ごと { id, 名前, 教室, 中学校, scores: {科目: [{label, v}]（古い順）} }
  // 1行目＝テスト名（各回の「実施日」の列の上）、2行目＝見出し（生徒ID・校舎・状態・現学年・生徒名・学校名…／実施日・順位・計・国・社・数・理・英）
  function parseTests(values) {
    const hi = headerRow(values);
    if (hi < 0) return [];
    const head = values[hi].map(str), labels = hi > 0 ? (values[hi - 1] || []).map(str) : [];
    const iId = head.findIndex((h) => /生徒ID$/.test(h)), iName = head.indexOf('生徒名'), iRoom = head.indexOf('校舎'), iSchool = head.indexOf('学校名'), iState = head.indexOf('状態');
    const blocks = [];
    for (let c = 0; c < head.length; c++) {
      if (head[c] === '順位') {
        const cols = {};
        for (let k = c + 1; k < c + 8 && k < head.length; k++) {
          const s = head[k].charAt(0);
          if (S5.includes(s) && cols[s] == null) cols[s] = k;
        }
        blocks.push({ label: testLabel(labels[c - 1] || labels[c] || ''), cols });
      }
    }
    const out = [];
    for (let r = hi + 1; r < values.length; r++) {
      const row = values[r] || [];
      const name = str(row[iName]);
      if (!name || (iState >= 0 && gone(str(row[iState])))) continue;
      const scores = {};
      for (const s of S5) scores[s] = [];
      blocks.forEach((b, i) => { for (const s of S5) { const v = b.cols[s] == null ? null : num(row[b.cols[s]]); if (v != null) scores[s].push({ i, label: b.label, v }); } });
      // 最新の定期テスト（点が1つでも入っている一番新しい回）。点がない科目は null
      let latest = null;
      for (let i = blocks.length - 1; i >= 0 && !latest; i--) {
        const v = {}; let any = false;
        for (const s of S5) { const x = blocks[i].cols[s] == null ? null : num(row[blocks[i].cols[s]]); v[s] = x; if (x != null) any = true; }
        if (any) latest = { label: blocks[i].label, i, v };
      }
      out.push({ id: str(row[iId]), 名前: name, 教室: str(row[iRoom]), 中学校: iSchool >= 0 ? str(row[iSchool]) : '', scores, latest });
    }
    return out;
  }

  // 通知表（内申点チェック）のタブ → 生徒ごと { id, 名前, 教室, 中学校, 志望校, grades: {科目: {label, v}}（直近）}
  function parseNaishin(values) {
    const hi = headerRow(values);
    if (hi < 0) return [];
    const head = values[hi].map(str);
    const labels = hi > 0 ? (values[hi - 1] || []).map(str) : [];
    const iRoom = head.indexOf('教室名') >= 0 ? head.indexOf('教室名') : head.indexOf('校舎');
    const iName = head.indexOf('生徒名') >= 0 ? head.indexOf('生徒名') : 1, iState = head.indexOf('状態');
    const iSchool = head.indexOf('学校名') >= 0 ? head.indexOf('学校名') : iRoom + 1;
    const iHope = head.findIndex((h) => /志望|案1/.test(h));
    const blocks = [];
    head.forEach((h, c) => {
      if (h === '国語' && c > iRoom) {
        const cols = {};
        for (let k = c; k < c + 6 && k < head.length; k++) { const s = head[k].charAt(0); if (S5.includes(s) && cols[s] == null) cols[s] = k; }
        // 9教科（5教科＋体育・音楽・美術・家庭科）の列。9教科平均に使う
        const cols9 = [];
        for (let k = c; k < c + 11 && k < head.length; k++) if (['国語', '社会', '数学', '理科', '英語', '体育', '音楽', '美術', '家庭科'].includes(head[k])) cols9.push(k);
        blocks.push({ label: gradeLabel(labels[c] || ''), cols, cols9 });
      }
    });
    const out = [];
    for (let r = hi + 1; r < values.length; r++) {
      const row = values[r] || [];
      const id = str(row[0]);
      if (!id || (iState >= 0 && gone(str(row[iState])))) continue;
      const grades = {};
      for (const b of blocks) for (const s of S5) {
        const v = num(row[b.cols[s]]);
        if (v != null && v >= 1 && v <= 5) grades[s] = { label: b.label, v };
      }
      const hope = iHope >= 0 ? [str(row[iHope]), str(row[iHope + 1])].filter(Boolean).join('・') : '';
      // 最新の通知表（評定が1つでも入っている一番新しい回）。評定がない科目は null
      let latestG = null;
      for (let i = blocks.length - 1; i >= 0 && !latestG; i--) {
        const v = {}; let any = false;
        for (const s of S5) { const x = num(row[blocks[i].cols[s]]); v[s] = x != null && x >= 1 && x <= 5 ? x : null; if (v[s] != null) any = true; }
        if (any) {
          const nine = blocks[i].cols9.map((k) => num(row[k])).filter((x) => x != null && x >= 1 && x <= 5);
          latestG = { label: blocks[i].label, v, avg9: nine.length ? nine.reduce((a, b) => a + b, 0) / nine.length : null };
        }
      }
      out.push({ id, 名前: str(row[iName]), 教室: iRoom >= 0 ? str(row[iRoom]) : '', 中学校: iSchool >= 0 ? str(row[iSchool]) : '', 志望校: hope, grades, latestG });
    }
    return out;
  }

  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const gradePts = (v) => (v == null ? 0 : v >= 5 ? 0 : v >= 4 ? 5 : v >= 3 ? 10 : 18);   // 2026-11-28 調整：通知表の3・4より点の下がり方を重く

  // 1人の生徒・1科目のスコア
  function scoreSubject(stu, s, avg5) {
    const seq = stu.scores ? stu.scores[s] : [];
    const last = seq.length ? seq[seq.length - 1] : null;
    const prev = seq.length > 1 ? seq[seq.length - 2] : null;
    const g = stu.grades ? stu.grades[s] : null;
    const must = CONFIG.MUST.includes(s);
    if (!last && !g && !must) return null;
    const pTest = last ? 40 * clamp01((90 - last.v) / 50) : 0;
    // 5科目平均との差：平均より低ければ足し（最大+20）、高ければ引く（最大−20）
    const gap = last && avg5 != null ? avg5 - last.v : null;
    const pGap = gap != null ? 20 * Math.max(-1, Math.min(1, gap / 20)) : 0;
    const drop = last && prev ? prev.v - last.v : null;
    const pDrop = drop != null ? 25 * clamp01(drop / 20) : 0;   // 2026-11-28 調整：最大25（20点下がると満点）
    const pGrade = g ? gradePts(g.v) : 0;
    const need = Math.max(0, pTest + pGap + pDrop + pGrade);
    const score = Math.round(need * CONFIG.WEIGHT[s]);
    const rank = must || score >= CONFIG.RANK_A ? 'A' : score >= CONFIG.RANK_B ? 'B' : 'C';
    const why = [];
    if (last && pTest >= 16) why.push('テストが' + last.v + '点');
    if (gap != null && gap >= 5) why.push('5科目の平均より' + Math.round(gap) + '点低い');
    // 理由には「追加を勧める根拠」だけを出す（平均より高い場合はスコアを下げるだけで、理由には出さない）
    if (drop != null && drop >= 5) why.push('前回より' + drop + '点下がった');
    const avg9 = stu.latestG && stu.latestG.avg9 != null ? stu.latestG.avg9 : null;
    if (g && avg9 != null && g.v < avg9) why.push('通知表が' + g.v + '（9教科平均' + avg9.toFixed(1) + 'より低い）');
    else if (g && g.v <= 2) why.push('通知表が' + g.v);
    return { 科目: s, must, score, rank, need: Math.round(need), last, prev, drop, gap, g, parts: { pTest, pGap, pDrop, pGrade }, why };
  }

  // クラス生・Passion+生（PC版、2026-12-06）：受講に関係なく、5科目すべてのスコアを出す（科目追加の候補ではない）
  function scoreOnlyRow(st, base0, rm, own, kind, rows) {
    const taken = new Set(); own.forEach((c) => c.科目.forEach((s) => taken.add(s)));
    const koma = {}; own.forEach((c) => Object.entries(c.コマ).forEach(([s, k]) => (koma[s] = (koma[s] || 0) + k)));
    const last5 = S5.map((s) => (st.scores || {})[s]).filter((q) => q && q.length).map((q) => q[q.length - 1].v);
    const avg5 = last5.length >= 3 ? last5.reduce((a, b) => a + b, 0) / last5.length : null;
    const cands = CONFIG.SUBJ.map((s) => scoreSubject(st, s, avg5)).filter((c) => c && (c.last || c.g))
      .map((c) => ({ ...c, must: false, rank: c.score >= CONFIG.RANK_A ? 'A' : c.score >= CONFIG.RANK_B ? 'B' : 'C' }));
    if (!cands.length) return;
    const diff = {};
    if (st.latest) for (const s of S5) { const q = (st.scores || {})[s] || [], k = q.findIndex((x) => x.i === st.latest.i); if (k > 0) diff[s] = q[k].v - q[k - 1].v; }
    rows.push({ ...base0, key: st.key + '|' + rm, 教室: rm, rooms: [rm], diff, taken: CONFIG.SUBJ.filter((s) => taken.has(s)), koma, avg5, cands, latest: st.latest || null, latestG: st.latestG || null, scoreOnly: kind });
  }

  // 全体の組み立て
  function build(raw) {
    const courses = parseCourses(raw.courses);
    const students = new Map(); // key 学年|ID
    for (const gr of ['中3', '中2', '中1']) {
      for (const t of parseTests(raw['tests_' + gr] || [])) {
        const key = gr + '|' + (t.id || t.名前);
        students.set(key, { key, 学年: gr, ...t, grades: {}, 志望校: '' });
      }
      for (const n of parseNaishin(raw['naishin_' + gr] || [])) {
        const key = gr + '|' + n.id;
        const s = students.get(key);
        if (s) { s.grades = n.grades; s.latestG = n.latestG; s.志望校 = n.志望校; if (!s.中学校) s.中学校 = n.中学校; }
        else students.set(key, { key, 学年: gr, id: n.id, 名前: n.名前, 教室: n.教室, 中学校: n.中学校, 志望校: n.志望校, grades: n.grades, latestG: n.latestG, scores: Object.fromEntries(S5.map((x) => [x, []])) });
      }
    }
    const rows = [];
    const excluded = [];
    for (const st of students.values()) {
      const room = shortRoom(st.教室);
      const ikkan = String(st.中学校 || '').split('/').some((x) => CONFIG.IKKAN.includes(x.trim()));
      const base0 = { key: st.key, 学年: st.学年, 名前: st.名前, 教室: room, rooms: [room], 中学校: st.中学校, 志望校: st.志望校, ikkan };
      if (CONFIG.SKIP_ROOMS.some((x) => String(st.教室).includes(x))) continue;
      if (CONFIG.ALL5_ROOMS.includes(String(st.教室).replace(/＋/g, '+').trim())) { scoreOnlyRow(st, base0, room, (courses.get(st.id) || []).filter((c) => c.学年 === st.学年), 'Passion+', rows); continue; }
      // 2026-11-28 野中さん：2教室で受講している生徒は、教室ごとに分けて出す（その教室の受講コマだけで判断）
      const all = (courses.get(st.id) || []).filter((c) => c.学年 === st.学年);
      const groups = new Map();
      for (const c of all) { const r = roomOf(c.校舎, c.形態) || (sameRoom(c.校舎, st.教室) ? room : shortRoom(c.校舎)); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(c); }
      if (!groups.size) groups.set(roomOf(st.教室, '') || room, []);
      // 2026-11-28：同じ校舎でクラスも受けている生徒は、クラス生として扱う（個別の教室にも出さない）
      for (const sp of CONFIG.SPLIT_ROOMS) if (groups.has(sp.クラス)) groups.delete(sp.個別);
      for (const [rm, own] of groups) {
      if (CONFIG.SKIP_ROOMS.some((x) => rm.includes(x))) continue;
      if (CONFIG.HIDE_ROOMS.includes(rm)) { scoreOnlyRow(st, base0, rm, own, 'クラス', rows); continue; }
      const base = { ...base0, key: st.key + '|' + rm, 教室: rm, rooms: [rm] };
      const taken = new Set(); own.forEach((c) => c.科目.forEach((s) => taken.add(s)));
      if (!taken.size) { excluded.push({ ...base, reason: '受講科目が見つからない' }); continue; }
      const koma = {}; own.forEach((c) => Object.entries(c.コマ).forEach(([s, k]) => (koma[s] = (koma[s] || 0) + k)));
      const notTaken = CONFIG.SUBJ.filter((s) => !taken.has(s));
      // 英数は週2回以上が基本：受講していても週1回（週コマ1以下）なら、週2回に増やす候補
      const lowKoma = CONFIG.MUST.filter((s) => taken.has(s) && koma[s] != null && koma[s] > 0 && koma[s] < CONFIG.MUST_KOMA);
      if (!notTaken.length && !lowKoma.length) { excluded.push({ ...base, reason: '5科目受講（英数とも週2回以上）' }); continue; }
      // 5科目平均：5科目それぞれの直近の定期テストの点の平均
      const last5 = S5.map((s) => st.scores[s]).filter((q) => q && q.length).map((q) => q[q.length - 1].v);
      const avg5 = last5.length >= 3 ? last5.reduce((a, b) => a + b, 0) / last5.length : null;
      const cands = notTaken.map((s) => scoreSubject(st, s, avg5)).filter(Boolean);
      for (const s of lowKoma) { const c = scoreSubject(st, s, avg5); c.upgrade = koma[s]; cands.push(c); }
      // 英数はセットが基本：週2回以上受けている方を「受講済み」とみなし、片方だけの生徒のもう片方を一番先に
      // （週1回の英数は、受講していない生徒と同じ扱い）
      const full = (m) => taken.has(m) && !lowKoma.includes(m);
      for (const c of cands) if (c.must && CONFIG.MUST.some((m) => m !== c.科目 && full(m))) c.half = true;
      if (!cands.length) { excluded.push({ ...base, reason: '点数データなし' }); continue; }
      // 前回比：最新の定期テストの点 − その科目の1つ前の定期テストの点
      const diff = {};
      if (st.latest) for (const s of S5) {
        const q = st.scores[s] || [], k = q.findIndex((x) => x.i === st.latest.i);
        if (k > 0) diff[s] = q[k].v - q[k - 1].v;
      }
      rows.push({ ...base, diff, taken: CONFIG.SUBJ.filter((s) => taken.has(s)), koma, avg5, cands, latest: st.latest || null, latestG: st.latestG || null });
      }
    }
    return { rows, excluded };
  }

  return { build, parseCourses, parseTests, parseNaishin, scoreSubject, sameRoom, shortRoom };
})();


  // 読むタブ（スマホ版の SOURCES と同じ）。スプレッドシートは CONFIG.DATA_ID
  var TABS = { courses: '受講科目', 'tests_中3': '中3定期テスト', 'tests_中2': '中2定期テスト', 'tests_中1': '中1定期テスト',
    'naishin_中3': '中3内申点', 'naishin_中2': '中2内申点', 'naishin_中1': '中1内申点' };

  function build() {
    var book = SpreadsheetApp.openById(CONFIG.DATA_ID);
    var raw = {};
    Object.keys(TABS).forEach(function (k) {
      var sh = book.getSheetByName(TABS[k]);
      if (!sh) throw new Error('科目追加候補：タブ「' + TABS[k] + '」が見つかりません');
      raw[k] = sh.getDataRange().getDisplayValues();
    });
    var res = Logic.build(raw);
    return { rows: res.rows };
  }

  return { build: build };
})();
