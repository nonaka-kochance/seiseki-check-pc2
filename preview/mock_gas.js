// 試し用：Apps Script の代わり（架空の生徒）。gas/*.gs をそのまま node で動かし、PC版2の3つのデータを作る。
//   node preview/mock_gas.js  → preview/mock_data.json
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const dir = path.join(__dirname, '..', 'gas');

let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const fam = ['青木', '石田', '上村', '江口', '岡本', '加藤', '木村', '工藤', '小林', '佐藤', '清水', '田中', '中村', '橋本', '藤井', '松尾', '森', '山口', '吉田', '渡辺'];
const giv = ['あおい', 'はると', 'ゆい', 'そうた', 'めい', 'れん', 'ひなた', 'ゆうと', 'さくら', 'こはる'];
const ROOMS = ['かず家Passion', '滝尾教室', '明野Spirits', '南大分Passion'];
const SCHOOLS = ['大分見本中', '大分王子', '別府見本中', '大分豊府'];
const S5 = ['国', '社', '数', '理', '英'];

// 生徒（3学年）
const students = [];
for (const gr of ['中3', '中2', '中1']) {
  for (let i = 0; i < 45; i++) {
    const base = 45 + rnd() * 45;
    const room = ROOMS[i % ROOMS.length];
    const form = room === '滝尾教室' || room === '明野Spirits' ? (i % 3 ? '個別' : 'クラス') : '個別';
    const take = new Set(form === 'クラス' ? ['英', '数', '理', '国'] : S5.filter(() => rnd() < 0.45));
    if (!take.size) take.add(pick(S5));
    students.push({ id: gr + 'S' + String(i).padStart(3, '0'), name: pick(fam) + ' ' + pick(giv), gr, room, form, school: i % 17 === 3 ? '大分豊府' : i % 13 === 5 ? '北九州見本中' : pick(SCHOOLS.slice(0, 3)), base, take,
      koma: Object.fromEntries([...take].map((s) => [s, rnd() < 0.3 ? 1 : 2])) });
  }
}
const score = (b) => Math.max(5, Math.min(100, Math.round(b + (rnd() - 0.5) * 30)));
const grade = (b) => Math.max(1, Math.min(5, Math.round(b / 20 + (rnd() - 0.5) * 1.4)));

// ---- 内申点チェック（自動更新）
const NTERMS = ['中1\n学年末', '中2\n1学期', '中2\n2学期', '中2\n学年末', '中3\n1学期', '中3\n2学期'];
const N9 = ['国語', '社会', '数学', '理科', '英語', '５科合計', '体育', '音楽', '美術', '家庭科', '９科合計'];
function naishinTab(gr) {
  const terms = gr === '中1' ? ['中1\n1学期末', '中1\n2学期'] : gr === '中3' ? NTERMS.slice(0, 5) : NTERMS.slice(0, 3);
  const top = ['', '', '', ''], head = ['ICC生徒ID', '名前', '教室名', ''];
  terms.forEach((t) => N9.forEach((h) => { top.push(t); head.push(h); }));
  head.push('第一志望校', '第二志望校'); top.push('', '');
  const rows = [top, head];
  students.filter((s) => s.gr === gr).forEach((s, k) => {
    const r = [s.id, s.name, s.room, s.school];
    terms.forEach((t, ti) => {
      const g = Array.from({ length: 9 }, () => (k % 11 === 2 && ti === 0 ? '' : String(grade(s.base))));
      r.push(g[0], g[1], g[2], g[3], g[4], '', g[5], g[6], g[7], g[8], '');
    });
    r.push(pick(['上野丘', '舞鶴', '大分西', '雄城台', '大分南', '大商', '']), pick(['鶴崎', '大分東', '']));
    rows.push(r);
  });
  return rows;
}
const naishinBook = {
  中3: naishinTab('中3'), 中2: naishinTab('中2'), 中1: naishinTab('中1'),
  基準: [['高校名', '基準点'], ['上野丘', '240点'], ['舞鶴', '225点'], ['大分西', '200点'], ['雄城台', '185点'], ['大分南', '180点']],
};

// ---- 過去最高チェック（自動更新）
const KTESTS = ['1学期期末', '2学期中間', '2学期期末', '学年末'];
function kakoTab(gr) {
  const n = gr === '中3' ? 11 : gr === '中2' ? 7 : 3;
  const top = ['', '', '', ''], head = ['ICC生徒ID', '名前', '教室名', gr === '中3' ? '' : '学校名'];
  for (let i = 0; i < n; i++) { top.push(KTESTS[i % 4], '', '', '', '', '', ''); head.push('順位', '合計', '国', '社', '数', '理', '英'); }
  const rows = [top, head];
  students.filter((s) => s.gr === gr).forEach((s) => {
    const r = [s.id, s.name, s.room, s.school];
    for (let i = 0; i < n; i++) { const v = S5.map(() => score(s.base + i)); r.push(String(1 + Math.floor(rnd() * 200)), String(v.reduce((a, b) => a + b, 0)), ...v.map(String)); }
    rows.push(r);
  });
  return rows;
}
const courseRows = [['校舎', '生徒ID', '姓', '名', '学年', 'タイプ', 'コース名', '教科', '週コマ', 'フォーム', '授業形態', '契約区分']];
const FULL = { 国: '国語', 社: '社会', 数: '数学', 理: '理科', 英: '英語' };
students.forEach((s) => s.take.forEach((x) => courseRows.push([s.room, s.id, s.name.split(' ')[0], s.name.split(' ')[1], s.gr.replace('1', '１').replace('2', '２').replace('3', '３'), '1', 'コース', FULL[x], String(s.koma[x]), '', s.form, '契約'])));
const kakoBook = { 中3定期テスト: kakoTab('中3'), 中2定期テスト: kakoTab('中2'), 中1定期テスト: kakoTab('中1'), 受講科目: courseRows };

// ---- 科目追加用（自動更新）
const zen = (g) => g.replace('1', '１').replace('2', '２').replace('3', '３');
function kTestTab(gr) {
  const n = gr === '中3' ? 11 : gr === '中2' ? 7 : 3;
  const top = ['', '', '', '', '', '', ''], head = ['生徒ID', '校舎', '状態', '現学年', '生徒名', '学校名', '入塾日'];
  for (let i = 0; i < n; i++) { const y = '中' + (Math.floor(i / 4) + 1); top.push(zen(y) + ' ' + ['１学期期末テスト', '２学期中間テスト', '２学期期末テスト', '３学期期末テスト'][i % 4], '', '', '', '', '', '', ''); head.push('実施日', '順位', '計', '国', '社', '数', '理', '英'); }
  const rows = [top, head];
  students.filter((s) => s.gr === gr).forEach((s) => {
    const r = [s.id, s.room, '在籍', zen(gr), s.name, s.school, ''];
    for (let i = 0; i < n; i++) { const v = S5.map(() => score(s.base + i)); r.push('', '', String(v.reduce((a, b) => a + b, 0)), ...v.map(String)); }
    rows.push(r);
  });
  return rows;
}
function kNaishinTab(gr) {
  const terms = ['1学期末', '2学期末', '学年末'];
  const top = ['', '', '', '', '', ''], head = ['生徒ID', '校舎', '状態', '現学年', '生徒名', '学校名'];
  const ny = Number(gr.slice(1));
  for (let y = 1; y <= ny; y++) terms.forEach((t) => N9.forEach((h) => { top.push('中' + y + '\n ' + t); head.push(h); }));
  const rows = [top, head];
  students.filter((s) => s.gr === gr).forEach((s) => {
    const r = [s.id, s.room, '在籍', zen(gr), s.name, s.school];
    for (let y = 1; y <= ny; y++) terms.forEach((t, ti) => { const last = y === ny && ti > 0; const g = Array.from({ length: 9 }, () => (last ? '' : String(grade(s.base)))); r.push(g[0], g[1], g[2], g[3], g[4], '', g[5], g[6], g[7], g[8], ''); });
    rows.push(r);
  });
  return rows;
}
const kamokuBook = { 受講科目: courseRows, '中3定期テスト': kTestTab('中3'), '中2定期テスト': kTestTab('中2'), '中1定期テスト': kTestTab('中1'), 中3内申点: kNaishinTab('中3'), 中2内申点: kNaishinTab('中2'), 中1内申点: kNaishinTab('中1') };

const BOOKS = { '11_taqonCOus6xlzNfq-DS61OBkH59kDDEQQA5W4PcOo': naishinBook, '1GzDY43CMXQY-KdOf-tppeULUp_E1gLa54YNdzNIDaoE': kakoBook, '1DKSyeecbUmEDU6jocpW19PXT-jsQxnl9FdfSUwLlyv8': kamokuBook,
  STAFF: { 名簿: [['ID', '社員番号', '教室'], ['meibo@tosemi.in', '0123', '明野アクロスSP'], ['nashi@tosemi.in', '', 'かず家P'], ['chip@tosemi.in', '777', 'かず家Passion, 滝尾教室'], ['old@tosemi.in', '888', 'かず家P、滝尾SP']] } };

// ---- Apps Script のまね
const colNum = (s) => s.split('').reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
function sheet(name, values) {
  const w = Math.max(...values.map((r) => r.length));
  const full = values.map((r) => Array.from({ length: w }, (_, i) => (r[i] == null ? '' : r[i])));
  values.length = 0; full.forEach((r) => values.push(r)); // 書き込みを元の表に残す
  const width = () => Math.max(0, ...values.map((r) => r.length));
  const rng = (r1, c1, nr, nc) => ({
    setNumberFormat() { return this; }, setFontWeight() { return this; }, clearDataValidations() { return this; },
    setDataValidation(v) { values.rules = (values.rules || []).concat([[r1, c1, nr, nc, v]]); return this; },
    setValues(vals) { vals.forEach((row, i) => { while (values.length < r1 + i) values.push([]); const tr = values[r1 - 1 + i]; row.forEach((x, j) => { while (tr.length < c1 - 1 + j) tr.push(''); tr[c1 - 1 + j] = x; }); }); return this; },
  });
  return {
    getMaxRows: () => 1000, setColumnWidth: () => {},
    insertColumnsAfter: (col, n) => { values.forEach((r) => { while (r.length < col) r.push(''); r.splice(col, 0, ...Array(n).fill('')); }); },
    getDataRange: () => ({ getDisplayValues: () => { const w2 = width(); return values.map((r) => Array.from({ length: w2 }, (_, i) => (r[i] == null ? '' : r[i]))); } }),
    getName: () => name,
    getRange: (a1, c, nr, nc) => {
      if (typeof a1 === 'number') return rng(a1, c, nr || 1, nc || 1);
      const m = a1.match(/^([A-Z]+)(\d+):([A-Z]+)(\d*)$/);
      const c1 = colNum(m[1]) - 1, c2 = colNum(m[3]) - 1, r1 = Number(m[2]) - 1, r2 = m[4] ? Number(m[4]) - 1 : full.length - 1;
      return { getDisplayValues: () => full.slice(r1, r2 + 1).map((r) => Array.from({ length: c2 - c1 + 1 }, (_, i) => (r[c1 + i] == null ? '' : r[c1 + i]))) };
    },
    appendRow: () => {}, setFrozenRows: () => {},
  };
}
const props = { 'SP_USER_test@tosemi.in': '1234,かず家P、滝尾SP', 'SP_USER_all@tosemi.in': '9999,全教室', PC2_STAFF_SHEET_ID: 'STAFF', PC2_COMPARE_IDS: 'all@tosemi.in' };
const cache = {};
let ME = 'test@tosemi.in'; // このブラウザでログインしているGoogleアカウント（の代わり）
const ctx = {
  console, JSON, Math, Date, Object, Array, String, Number, RegExp, Set, Map, Error,
  Session: { getActiveUser: () => ({ getEmail: () => ME }) },
  SpreadsheetApp: {
    openById: (id) => { const b = BOOKS[id]; if (!b) throw new Error('no book ' + id); return { getSheetByName: (n) => (b[n] ? sheet(n, b[n]) : null), getSheets: () => [sheet('x', Object.values(b)[0] || [[]])], getId: () => id }; },
    create: (title) => { const id = 'NEW' + Object.keys(BOOKS).length; BOOKS[id] = { s: [[]] }; return { getSheets: () => [sheet('s', BOOKS[id].s)], getId: () => id, getUrl: () => 'https://x/' + id }; },
    newDataValidation: () => { const v = {}; const b = { requireValueInList: (l) => { v.list = l; return b; }, setAllowInvalid: () => b, setHelpText: () => b, build: () => v }; return b; },
  },
  PropertiesService: { getScriptProperties: () => ({ getProperties: () => Object.assign({}, props), getProperty: (k) => (k === 'PC2_LOG_OFF' ? '1' : props[k] || null), setProperty: (k, v) => { props[k] = v; }, setProperties: (o) => Object.assign(props, o), deleteProperty: (k) => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
  Utilities: {
    getUuid: () => require('crypto').randomUUID(),
    computeDigest: (a, s) => [...require('crypto').createHash('sha256').update(s).digest()],
    base64EncodeWebSafe: (b) => Buffer.from(b).toString('base64url'),
    DigestAlgorithm: { SHA_256: 1 }, sleep: () => {},
    formatDate: () => '12/5 9:00',
  },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  Logger: { log: (m) => console.log('[Logger]', m) },
};
vm.createContext(ctx);
for (const f of ['Code.gs', 'Naishin.gs', 'Kako.gs', 'Kamoku.gs']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });

const out = {};
for (const [id, pw] of [['test@tosemi.in', '1234'], ['all@tosemi.in', '9999']]) {
  ME = id;
  const s = vm.runInContext(`pcLogin(${JSON.stringify(id)}, ${JSON.stringify(pw)})`, ctx);
  const tok = JSON.stringify(s.token);
  const n = vm.runInContext(`pcNaishin(${tok})`, ctx);
  const k = vm.runInContext(`pcKako(${tok})`, ctx);
  const m = vm.runInContext(`pcKamoku(${tok})`, ctx);
  console.log(id, 'login', JSON.stringify({ all: s.all, rooms: s.rooms }), '内申', n.students.length, '過去最高 g3', k.g3_tests.length, '科目追加', m.rows.length, [...new Set(m.rows.map((r) => r.rooms.join()))].join(' '));
  out[id] = { login: { id: s.id, all: s.all, rooms: s.rooms, compare: s.compare }, naishin: JSON.parse(JSON.stringify(n)), kako: JSON.parse(JSON.stringify(k)), kamoku: JSON.parse(JSON.stringify(m)) };
}
// ログイン名簿（スプレッドシート）の人
ME = 'meibo@tosemi.in';
{ const s = vm.runInContext('pcLogin("meibo@tosemi.in", "0123")', ctx); console.log('名簿の人 →', JSON.stringify({ all: s.all, rooms: s.rooms })); }
try { vm.runInContext('pcLogin("meibo@tosemi.in", "9999")', ctx); console.log('NG'); } catch (e) { console.log('名簿の人・番号違い →', e.message); }
console.log('教室の選択肢 →', vm.runInContext('roomChoices_().join(" ")', ctx));
ME = 'chip@tosemi.in';
{ const s = vm.runInContext('pcLogin("chip@tosemi.in", "777")', ctx); const m = vm.runInContext('pcKamoku(' + JSON.stringify(s.token) + ')', ctx); const n = vm.runInContext('pcNaishin(' + JSON.stringify(s.token) + ')', ctx); console.log('プルダウンの名前（複数）→', JSON.stringify(s.rooms), '科目追加', [...new Set(m.rows.map((r) => r.教室))].join(' '), '内申', [...new Set(n.students.map((x) => x.room))].join(' ')); }
ME = 'nashi@tosemi.in';
try { vm.runInContext('pcLogin("nashi@tosemi.in", "")', ctx); console.log('NG'); } catch (e) { console.log('社員番号が空の人 →', e.message); }
// 名簿の教室を 教室1・教室2… に分け直す（前の形の名簿）
vm.runInContext('setRoomChoices()', ctx);
console.log('分け直した名簿 →', JSON.stringify(BOOKS.STAFF.名簿.slice(0, 1).concat(BOOKS.STAFF.名簿.slice(3))));
ME = 'old@tosemi.in';
{ const s = vm.runInContext('pcLogin("old@tosemi.in", "888")', ctx); console.log('分け直したあとのログイン →', JSON.stringify(s.rooms)); }
// 新しく名簿を作る
delete props.PC2_STAFF_SHEET_ID;
props['SP_USER_two@tosemi.in'] = '55,かず家P、滝尾SP、明野Spirits';
vm.runInContext('makeStaffSheet()', ctx);
console.log('作った名簿 →', JSON.stringify(BOOKS[props.PC2_STAFF_SHEET_ID].s), 'プルダウン', JSON.stringify((BOOKS[props.PC2_STAFF_SHEET_ID].s.rules || []).map((x) => x.slice(0, 4))));
props.PC2_STAFF_SHEET_ID = 'STAFF'; delete props['SP_USER_two@tosemi.in'];
// 間違ったパスワード
ME = 'test@tosemi.in';
try { vm.runInContext('pcLogin("all@tosemi.in", "9999")', ctx); console.log('NG: ほかの人のIDで通ってしまった'); } catch (e) { console.log('ブラウザと違うID →', e.message); }
try { vm.runInContext('pcLogin("test@tosemi.in", "0000")', ctx); console.log('NG: 通ってしまった'); } catch (e) { console.log('パスワード違い →', e.message); }
try { vm.runInContext('pcNaishin("bad")', ctx); } catch (e) { console.log('合い札なし →', e.message); }
fs.writeFileSync(path.join(__dirname, 'mock_data.json'), JSON.stringify(out));
console.log('ok');
