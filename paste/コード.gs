/**
 * 成績チェック（PC版2）… 内申点チェック・過去最高チェック・科目追加候補を1つにまとめた、パソコンの広い画面用の Webアプリ
 *
 * 今の「成績チェック（PC版）」（スマホ版の画面を枠に入れたもの）とは別のアプリです。画面はパソコン用に作り直し（表・グラフ）、
 * データの読み方と計算は同じです（Naishin.gs・Kako.gs・Kamoku.gs は PC版と同じもの。直接は直さない）。
 *   内申点チェック … スプレッドシート「内申点チェック（自動更新）」
 *   過去最高チェック … スプレッドシート「過去最高チェック（自動更新）」
 *   科目追加候補 … スプレッドシート「科目追加用_定期テスト・内申点CSV（自動更新）」
 * スクリプト プロパティ・作る表の名前は、PC版と重ならないように PC2_… と「成績チェック（PC版2）…」にしています。
 * 「自分として実行」でデプロイすると、見る社員はスプレッドシートの権限がなくても見られます。
 */

// 東セミのGoogleアカウント（このドメイン）でログインしたブラウザからだけ使える
var ALLOWED_DOMAIN = 'tosemi.in';
// ログインのあと、何も読み込まないまま、この時間がたつと、もう一度ログインが必要（秒）。画面のほうは10分操作がないとログアウトする
var SESSION_SEC = 30 * 60;

function email_() {
  try { return String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; }
}

function isStaff_() {
  var email = email_();
  return email.slice(-(ALLOWED_DOMAIN.length + 1)) === '@' + ALLOWED_DOMAIN;
}

function doGet() {
  if (!isStaff_()) {
    return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:24px;line-height:1.8">東セミのアカウント（@' + ALLOWED_DOMAIN + '）でGoogleにログインしたブラウザからだけ開けます。<br>東セミのアカウントでログインし直してから、もう一度開いてください。</p>')
      .setTitle('成績チェック（PC版2）');
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('成績チェック（PC版2）')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * ログインのIDとパスワード（スマホ版と同じ形）。このファイルには書かない。
 * 「プロジェクトの設定」→「スクリプト プロパティ」に、1人1つ追加する。
 *   プロパティ：SP_USER_ のあとにID（例：SP_USER_xxxx@tosemi.in）
 *   値　　　　：パスワード,教室（例：1234,かず家P）。教室が複数なら「、」で区切る。全部見てよい人は「全教室」。
 * スマホ版の登録をまとめて写すときは importLogins を使う。
 */
function spAccounts_() {
  var all = PropertiesService.getScriptProperties().getProperties();
  var list = [];
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('SP_USER_') !== 0) return;
    var id = k.slice(8).trim(), val = String(all[k] || ''), c = val.indexOf(',');
    if (c < 0) c = val.indexOf('，');
    if (!id || c < 0) return;
    var pw = val.slice(0, c).trim();
    var rooms = val.slice(c + 1).split(/[、,，\/]/).map(function (x) { return x.trim(); }).filter(String);
    if (pw && rooms.length) list.push({ id: id, pass: pw, rooms: rooms });
  });
  if (all.SP_LOGIN_ID && all.SP_LOGIN_PASS) list.push({ id: String(all.SP_LOGIN_ID).trim(), pass: String(all.SP_LOGIN_PASS), rooms: ['全教室'] });
  // ログイン名簿（スプレッドシート）の人も足す。同じIDがあれば名簿のほうを使う
  var fromSheet = sheetAccounts_();
  if (fromSheet.length) {
    var seen = {};
    fromSheet.forEach(function (a) { seen[a.id.toLowerCase()] = true; });
    list = list.filter(function (a) { return !seen[a.id.toLowerCase()]; }).concat(fromSheet);
  }
  return list;
}

/**
 * ログイン名簿（スプレッドシート「成績チェック（PC版2）ログイン名簿」）。60人を1人ずつプロパティに入れる代わりに、表で管理する。
 * 見出し：ID（東セミのメールアドレス）・社員番号・教室1・教室2・教室3（各列はプルダウンで1つ。全部見てよい人は「全教室」）。社員番号がパスワードになる。
 * 教室の列は「教室」で始まる見出しなら、いくつあってもよい（4つ以上なら右に「教室4」を足して setRoomChoices）。
 * 表のIDはスクリプト プロパティ PC2_STAFF_SHEET_ID（makeStaffSheet を実行すると表を作って自動で入る）。
 * この表には社員番号が入るので、ほかの人と共有しないこと（アプリは「自分として実行」なので、共有しなくても読める）。
 */
var STAFF_ROOM_COLS = 3;
function staffSheet_() {
  var sid = PropertiesService.getScriptProperties().getProperty('PC2_STAFF_SHEET_ID');
  return sid ? SpreadsheetApp.openById(sid).getSheets()[0] : null;
}
function staffCols_(head) {
  head = head.map(function (h) { return String(h).trim(); });
  var rooms = [];
  head.forEach(function (h, i) { if (/^教室/.test(h)) rooms.push(i); });
  var c = { id: head.indexOf('ID'), pass: head.indexOf('社員番号'), rooms: rooms };
  if (c.id < 0 || c.pass < 0 || !rooms.length) throw new Error('ログイン名簿の1行目に「ID」「社員番号」「教室1」が必要です');
  return c;
}
function splitRooms_(s) {
  return String(s || '').split(/[、,，\/\n]/).map(function (x) { return x.trim(); }).filter(String);
}
function sheetAccounts_() {
  var sh = staffSheet_();
  if (!sh) return [];
  var v = sh.getDataRange().getDisplayValues();
  var c = staffCols_(v[0] || []);
  var list = [];
  for (var r = 1; r < v.length; r++) {
    var id = String(v[r][c.id] || '').trim(), pw = String(v[r][c.pass] || '').trim();
    var rooms = [];
    c.rooms.forEach(function (i) { splitRooms_(v[r][i]).forEach(function (x) { if (rooms.indexOf(x) < 0) rooms.push(x); }); });
    if (id && pw && rooms.length) list.push({ id: id, pass: pw, rooms: rooms });
  }
  return list;
}

/** 登録の教室（例：滝尾SP）を、プルダウンの名前（例：滝尾Passion・滝尾Spirits）に直す。 */
function toChoiceNames_(rooms, choices) {
  var names = [];
  rooms.forEach(function (w) {
    var hit = w === '全教室' ? ['全教室'] : choices.filter(function (c) { return roomMatch_(w, c); });
    (hit.length ? hit : [w]).forEach(function (h) { if (names.indexOf(h) < 0) names.push(h); });
  });
  return names;
}

/**
 * ログイン名簿を作る（最初の1回だけ。エディタで実行）。
 * 今スクリプト プロパティにある人（SP_USER_…）の ID と教室を書き写すので、あとは「社員番号」の列を貼るだけ。
 */
function makeStaffSheet() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('PC2_STAFF_SHEET_ID')) { Logger.log('もうあります（教室のプルダウンを直すときは setRoomChoices）：https://docs.google.com/spreadsheets/d/' + props.getProperty('PC2_STAFF_SHEET_ID')); return; }
  // PC版の名簿を写すとき：スクリプト プロパティ PC2_STAFF_COPY_FROM に、PC版のログイン名簿のID（PC版のプロパティ PC_STAFF_SHEET_ID の値）を入れてから実行。
  // PC版の名簿はそのまま（読むだけ）。写した名簿は「成績チェック（PC版2）ログイン名簿」として別に作る（社員番号も写る）
  var from = props.getProperty('PC2_STAFF_COPY_FROM');
  if (from) {
    var copy = SpreadsheetApp.openById(String(from).trim()).copy('成績チェック（PC版2）ログイン名簿');
    props.setProperty('PC2_STAFF_SHEET_ID', copy.getId());
    props.deleteProperty('PC2_STAFF_COPY_FROM');
    Logger.log('PC版のログイン名簿を写しました（' + sheetAccounts_().length + '人）：' + copy.getUrl());
    return;
  }
  var book = SpreadsheetApp.create('成績チェック（PC版2）ログイン名簿');
  var sh = book.getSheets()[0];
  var head = ['ID', '社員番号'];
  for (var i = 1; i <= STAFF_ROOM_COLS; i++) head.push('教室' + i);
  var rows = [head];
  var all = props.getProperties();
  Object.keys(all).sort().forEach(function (k) {
    if (k.indexOf('SP_USER_') !== 0) return;
    var val = String(all[k] || ''), c = val.indexOf(',');
    if (c < 0) c = val.indexOf('，');
    var row = [k.slice(8).trim(), ''];
    row.room = c < 0 ? '' : val.slice(c + 1);
    rows.push(row);
  });
  var choices = roomChoices_();
  var width = head.length;
  rows.forEach(function (r, i) {
    if (!i) return;
    var names = toChoiceNames_(splitRooms_(r.room), choices);
    while (r.length + names.length > width) { width++; head.push('教室' + (width - 2)); }
    names.forEach(function (n) { r.push(n); });
  });
  rows = rows.map(function (r) { var x = r.slice(); while (x.length < width) x.push(''); return x; });
  sh.getRange(1, 1, rows.length, width).setNumberFormat('@').setValues(rows);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, width).setFontWeight('bold');
  sh.setColumnWidth(1, 260);
  for (var j = 3; j <= width; j++) sh.setColumnWidth(j, 190);
  props.setProperty('PC2_STAFF_SHEET_ID', book.getId());
  setRoomChoices();
  Logger.log('ログイン名簿を作りました（' + (rows.length - 1) + '人を書き写し。社員番号の列を埋めてください）：' + book.getUrl());
}

/** 教室の選択肢：「過去最高チェック（自動更新）」の中1〜中3定期テストにある教室名（＋「全教室」）。 */
function roomChoices_() {
  var raw = Kako.getRaw(), set = {};
  ['g3_tests', 'g2_tests', 'g1_tests'].forEach(function (k) {
    (raw[k] || []).slice(2).forEach(function (row) { var s = String(row[2] || '').trim(); if (s) set[s] = true; });
  });
  return ['全教室'].concat(Object.keys(set).sort());
}

/**
 * ログイン名簿の教室の列（教室1・教室2・教室3…）に、教室名のプルダウン（1マス1つ）を付ける。教室が増えたら、もう一度実行する。
 * 前の形（「教室」1列に「滝尾Passion, 滝尾Spirits」のように複数）なら、教室1・教室2…に分け直す。
 */
function setRoomChoices() {
  var sh = staffSheet_();
  if (!sh) { Logger.log('先に makeStaffSheet を実行してください'); return; }
  var choices = roomChoices_();
  var v = sh.getDataRange().getDisplayValues();
  var c = staffCols_(v[0] || []);
  // 1マスに複数入っている・古い名前（滝尾SP など）は、教室1・教室2…に1つずつ分け直す
  var per = [], width = Math.max(c.rooms.length, STAFF_ROOM_COLS);
  for (var r = 1; r < v.length; r++) {
    var rooms = [];
    c.rooms.forEach(function (i) { splitRooms_(v[r][i]).forEach(function (x) { if (rooms.indexOf(x) < 0) rooms.push(x); }); });
    var names = toChoiceNames_(rooms, choices);
    per.push(names);
    width = Math.max(width, names.length);
  }
  // 教室の列を、ID・社員番号の右に「教室1〜」として並べ直す（ほかの列はそのまま右に残す）
  var first = c.rooms[0] + 1;
  sh.getRange(1, first, sh.getMaxRows(), c.rooms.length).clearDataValidations();
  if (c.rooms.length < width) sh.insertColumnsAfter(c.rooms[c.rooms.length - 1] + 1, width - c.rooms.length);
  var block = [[]];
  for (var k = 1; k <= width; k++) block[0].push('教室' + k);
  per.forEach(function (names) { var row = names.slice(); while (row.length < width) row.push(''); block.push(row); });
  sh.getRange(1, first, block.length, width).setNumberFormat('@').setValues(block);
  sh.getRange(1, first, 1, width).setFontWeight('bold');
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(choices, true).setAllowInvalid(false)
    .setHelpText('教室を1つ選んでください。複数のときは右の列にも。全部見てよい人は「全教室」。').build();
  sh.getRange(2, first, Math.max(sh.getMaxRows() - 1, 1), width).setDataValidation(rule);
  for (var j = first; j < first + width; j++) sh.setColumnWidth(j, 190);
  Logger.log('教室のプルダウンを付けました（教室1〜教室' + width + '、選択肢' + choices.length + '個）：' + choices.join('、'));
}

/**
 * スマホ版（過去最高チェックか内申点チェック）のログインを、まとめてこのアプリに写す。
 * 1. スマホ版のエディタで exportLogins を実行し、ログに出た1行（{"SP_USER_…}）をコピーする
 *    （exportLogins は naishin-check リポジトリの tools/ にある。使い終わったら消す）
 * 2. このアプリの「スクリプト プロパティ」に、プロパティ PC2_IMPORT、値にコピーした1行を貼って保存する
 * 3. このエディタで importLogins を実行する（PC2_IMPORT は自動で消える）
 */
function importLogins() {
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty('PC2_IMPORT');
  if (!raw) { Logger.log('スクリプト プロパティ PC2_IMPORT がありません'); return; }
  var i0 = raw.indexOf('{'), i1 = raw.lastIndexOf('}');
  if (i0 >= 0 && i1 > i0) raw = raw.slice(i0, i1 + 1);
  var obj;
  try { obj = JSON.parse(raw); } catch (e) { Logger.log('PC2_IMPORT の形が違います（ログの1行をそのまま貼ってください）'); return; }
  var add = {}, n = 0;
  Object.keys(obj).forEach(function (k) {
    if (k.indexOf('SP_USER_') === 0 || k === 'SP_LOGIN_ID' || k === 'SP_LOGIN_PASS') { add[k] = String(obj[k]); if (k.indexOf('SP_USER_') === 0) n++; }
  });
  props.setProperties(add);
  props.deleteProperty('PC2_IMPORT');
  Logger.log('写したログイン：' + n + '人（今の登録：' + spAccounts_().length + '件）');
}

/** 教室名の書き方をそろえる（＋と+、空白、Passion→P、Spirits→S）。 */
function shortRoom_(s) {
  return String(s || '').replace(/＋/g, '+').replace(/\s/g, '').replace(/Passion(\+?)$/, 'P$1').replace(/Spirits$/, 'S');
}

/** ログインの教室（例：滝尾SP）が、生徒の教室（例：滝尾P）に当たるか。SP は S と P の両方、◯◯P は ◯◯P+ も。 */
function roomMatch_(want, room) {
  var w = shortRoom_(want), r = shortRoom_(room);
  if (w === r) return true;
  if (/SP$/.test(w)) { var b = w.slice(0, -2); return r === b + 'S' || r === b + 'P' || r === b + 'P+'; }
  if (/P$/.test(w) && r === w + '+') return true;
  return false;
}

function samePass_(input, want) {
  var a = String(input || ''), b = String(want || '');
  if (a === b) return true;
  var num = /^[0-9]+$/;
  return num.test(a) && num.test(b) && a.replace(/^0+/, '') === b.replace(/^0+/, '');
}

/**
 * ログインの記録。スプレッドシート「成績チェック（PC版2）ログイン記録」に1回1行で書く（パスワードは書かない）。
 * 表がなければ、最初のログイン（または selfTest）のときに自動で作る。IDはスクリプトプロパティ PC2_LOG_SHEET_ID。
 * 記録をやめるときは PC2_LOG_OFF に 1 を入れる。記録に失敗しても、ログインそのものは止めない。
 */
function logLogin_(result, id, rooms) {
  try {
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty('PC2_LOG_OFF')) return;
    var lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      var sid = props.getProperty('PC2_LOG_SHEET_ID'), book = null;
      if (sid) { try { book = SpreadsheetApp.openById(sid); } catch (e) { book = null; } }
      if (!book) {
        book = SpreadsheetApp.create('成績チェック（PC版2）ログイン記録');
        book.getSheets()[0].appendRow(['日時', '結果', '入力したID', '開いたGoogleアカウント', '見られる教室']);
        book.getSheets()[0].setFrozenRows(1);
        props.setProperty('PC2_LOG_SHEET_ID', book.getId());
      }
      var safe = function (s) { s = String(s == null ? '' : s).slice(0, 200); return /^[=+\-@]/.test(s) ? "'" + s : s; };
      book.getSheets()[0].appendRow([new Date(), result, safe(id), safe(email_()), safe((rooms || []).join('、'))]);
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    console.error('ログイン記録に失敗: ' + e);
  }
}

/**
 * ログイン。合っていれば、この後のデータ読み込みに使う「合い札」（ランダムな文字列）を返す。
 * 合い札はサーバーのキャッシュに30分だけ置き、開いたGoogleアカウントと結びつける（ほかの人のブラウザでは使えない）。
 */
function pcLogin(id, pass) {
  if (!isStaff_()) {
    logLogin_('拒否（東セミ以外のアカウント）', id);
    throw new Error('東セミのアカウントでGoogleにログインしたブラウザから開いてください');
  }
  var accounts = spAccounts_();
  if (!accounts.length) throw new Error('IDとパスワードが未設定です。教務課に連絡してください');
  var key = String(id || '').trim().toLowerCase();
  // 2026-12-05 野中さん：このブラウザでログインしている東セミのアカウントと同じIDでしか入れない（ほかの人のIDは使えない）
  var cache = CacheService.getScriptCache();
  var ck = 'pc2fail_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, key));
  var fails = Number(cache.get(ck) || 0);
  if (fails >= 5) {
    logLogin_('拒否（ロック中）', id);
    throw new Error('まちがいが続いたため、しばらくログインできません。10分ほどたってからお試しください');
  }
  var hit = null;
  accounts.forEach(function (a) { if (!hit && a.id.toLowerCase() === key && samePass_(pass, a.pass)) hit = a; });
  var other = key !== email_(); // 2026-12-05：このブラウザでログインしている東セミのアカウントと違うIDは通さない（画面には理由を出さない）
  if (!hit || other) {
    cache.put(ck, String(fails + 1), 600);
    logLogin_((other ? '拒否（ブラウザのアカウントと違うID）' : '失敗') + (fails + 1 >= 5 ? '（5回目・10分ロック）' : '（' + (fails + 1) + '回目）'), id);
    Utilities.sleep(1500);
    throw new Error('IDかパスワードが違います');
  }
  cache.remove(ck);
  logLogin_('成功', id, hit.rooms);
  var token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  cache.put('pc2tok_' + token, JSON.stringify({ id: hit.id, rooms: hit.rooms, email: email_() }), SESSION_SEC);
  var all = hit.rooms.indexOf('全教室') >= 0;
  return { token: token, id: hit.id, all: all, rooms: all ? [] : hit.rooms.map(shortRoom_), compare: compareIds_().indexOf(hit.id.toLowerCase()) >= 0 };
}

/**
 * 教室同士を比べるグラフ（教室別の比較）を見せるID（2026-12-06 野中さん：ふだんは出さない。一部のログインだけ）。
 * スクリプト プロパティ PC2_COMPARE_IDS に、IDを「,」か「、」で区切って入れる。プロパティがなければ nonaka@tosemi.in だけ。
 * 見られる生徒は、その人の教室のまま（比べるのは、その人が見られる教室どうし）。
 */
function compareIds_() {
  var v = PropertiesService.getScriptProperties().getProperty('PC2_COMPARE_IDS');
  if (v == null) return ['nonaka@tosemi.in'];
  return String(v).split(/[、,，\s]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(String);
}

/** 合い札から、ログインした人（見られる教室）を取り出す。使うたびに有効期限をのばす。 */
function session_(token) {
  if (!isStaff_()) throw new Error('東セミのアカウントでGoogleにログインしたブラウザから開いてください');
  var t = String(token || '');
  if (!/^[0-9a-f-]{60,80}$/.test(t)) throw new Error('ログインし直してください');
  var cache = CacheService.getScriptCache();
  var v = cache.get('pc2tok_' + t);
  if (!v) throw new Error('ログインの期限が切れました。ログインし直してください');
  var s = JSON.parse(v);
  if (s.email !== email_()) throw new Error('ログインし直してください');
  cache.put('pc2tok_' + t, v, SESSION_SEC);
  s.all = s.rooms.indexOf('全教室') >= 0;
  return s;
}

function pcLogout(token) {
  try { CacheService.getScriptCache().remove('pc2tok_' + String(token || '')); } catch (e) {}
  return true;
}

/** 内申点チェックのデータ（PC版の pcNaishin と同じ中身）。 */
function pcNaishin(token) {
  var s = session_(token);
  var N = Naishin;
  var data = N.getStudents();
  delete data.other;
  if (!s.all) data.students = data.students.filter(function (st) { return s.rooms.some(function (w) { return roomMatch_(w, st.room); }); });
  data.schools = {}; data.alias = {};
  Object.keys(N.PREFS).forEach(function (p) { data.schools[p] = N.getSchools(N.PREFS[p].goal); data.alias[p] = N.PREFS[p].alias; });
  data.info = { all: s.all, rooms: s.all ? [] : s.rooms.map(shortRoom_), at: Utilities.formatDate(new Date(), 'Asia/Tokyo', 'M/d H:mm') };
  return data;
}

/** 過去最高チェックのデータ（スマホ版の getRawSP と同じ中身）。 */
function pcKako(token) {
  var s = session_(token);
  var raw = Kako.getRaw();
  if (!s.all) Kako.filterForRooms(raw, s.rooms);
  raw._sp = { all: s.all, rooms: s.all ? [] : s.rooms.map(shortRoom_) };
  return raw;
}

/** 科目追加候補のデータ。計算（Logic）はサーバーで行い、見てよい教室の生徒だけを返す。 */
function pcKamoku(token) {
  var s = session_(token);
  var res = Kamoku.build();
  var rows = res.rows;
  if (!s.all) rows = rows.filter(function (r) { return (r.rooms || []).some(function (rm) { return s.rooms.some(function (w) { return roomMatch_(w, rm); }); }); });
  // クラス・Passion+の教室：選べるようにする。生徒は受講に関係なくスコアの高い順（2026-12-06 野中さん）
  var classRooms = ['かず家S', '滝尾S', '明野アクロスS', 'わさだDesakiS', 'わさだP+', '福間南P+'].filter(function (c) { return s.all || s.rooms.some(function (w) { return roomMatch_(w, c); }); });
  return { rows: rows, classRooms: classRooms, info: { all: s.all, rooms: s.all ? [] : s.rooms.map(shortRoom_) } };
}

/** エディタから実行して、権限の承認とデータ読み込みを確認する（生徒名は出さない）。 */
function selfTest() {
  Logger.log('今のアカウントは東セミのアカウントと判定：' + isStaff_());
  Logger.log('ログインの登録：' + spAccounts_().length + '件');
  logLogin_('テスト（selfTest）', '');
  Logger.log('ログイン記録の表：https://docs.google.com/spreadsheets/d/' + PropertiesService.getScriptProperties().getProperty('PC2_LOG_SHEET_ID'));
  var n = Naishin.getStudents();
  Logger.log('内申点チェック：' + n.students.length + '人');
  var k = Kako.getRaw();
  Object.keys(k).forEach(function (x) { Logger.log('過去最高チェック ' + x + '：' + k[x].length + '行'); });
  var m = Kamoku.build();
  Logger.log('科目追加候補：' + m.rows.length + '行');
}


/**
 * 内申点チェック（スマホ版）のコード.gs をそのまま包んだもの。PC版は getStudents・getSchools・PREFS だけを使う。
 * build.py で作るファイル。直接は直さない（src/ のスマホ版のコードを直して build.py を実行）。
 */
var Naishin = (function () {
/**
 * 内申点チェック（大分260点満点・宮崎135点満点・福岡45点満点）スマホ用の Webアプリ
 *
 * データ元：Googleスプレッドシート「内申点チェック（自動更新）」のタブ「中3」「中2」（同じ列の形）。
 *   1行目：時期（中1\n学年末、中2\n学年末、中3\n1学期、中3\n2学期 など）
 *   2行目：見出し（ICC生徒ID・名前・教室名・（中学校）・国語・社会・数学・理科・英語・５科合計・体育・音楽・美術・家庭科・９科合計）
 *   3行目から生徒。列は見出しの名前で探すので、時期のまとまりが増えても動きます（見出しの名前は変えないでください）。
 * 画面を開くたびに最新の値を読み込むので、スプレッドシートを更新すれば自動で反映されます。
 * 計算（①②③と合計、入力漏れ・仮の判定）は Index.html の中にあります。
 *
 * 「自分として実行」でデプロイすると、閲覧する社員はスプレッドシートの権限がなくても見られます。
 */

var SPREADSHEET_ID = '11_taqonCOus6xlzNfq-DS61OBkH59kDDEQQA5W4PcOo';
// 学年ごとのタブ（タブ名を変えたら、ここも変える）
var GRADE_SHEETS = { 中3: '中3', 中2: '中2', 中1: '中1' }; // PC版は中1も（2026-12-05）
// 生徒の志望校の列の見出し（左から順に探す）
var WISH1_HEADERS = ['第一志望校', '案1'];
var WISH2_HEADERS = ['第二志望校', '案2'];
// 県ごとの設定。中学校の列は「市町村名＋学校名」（例：大分王子、別府明豊、宮崎宮崎西附属）なので、先頭の市町村名で県を決める。
//   goal：志望校の基準点のタブ（見出し「高校名」「基準点」）。なくても動く（志望校を選ぶ欄が出ないだけ）
//   alias：志望校の略し方 → 基準点のタブの高校名。略し方が増えたら、ここに足す
// 県を足すときは、ここと画面（Index）の RULES の両方に書く
var PREFS = {
  大分: {
    cities: ['大分', '別府', '中津', '日田', '佐伯', '臼杵', '津久見', '竹田', '豊後高田', '杵築', '宇佐', '豊後大野', '由布', '国東', '姫島', '日出', '九重', '玖珠'],
    goal: '基準',
    alias: { 大工: '大分工業', 大商: '大分商業', 情科: '情報科学', 鶴工: '鶴崎工業', 鶴見丘: '別府鶴見丘', 翔青: '別府翔青', 東: '大分東' }
  },
  宮崎: {
    cities: ['宮崎', '都城', '延岡', '日南', '小林', '日向', '串間', '西都', 'えびの', '三股', '高原', '国富', '綾', '高鍋', '新富', '西米良', '木城', '川南', '都農', '門川', '諸塚', '椎葉', '美郷', '高千穂', '日之影', '五ヶ瀬'],
    goal: '基準（宮崎）',
    alias: { 大宮: '宮崎大宮', 西: '宮崎西', 宮西: '宮崎西', 南: '宮崎南', 宮南: '宮崎南', 宮商: '宮崎商業', 宮崎商: '宮崎商業', 北: '宮崎北', 宮北: '宮崎北', 宮工: '宮崎工業', 宮農: '宮崎農業' }
  },
  // 福岡は中3の2学期だけを使う（計算は画面側）
  福岡: {
    cities: ['福岡', '北九州', '久留米', '飯塚', '大牟田', '直方', '田川', '柳川', '八女', '筑後', '大川', '行橋', '豊前', '中間', '小郡', '筑紫野', '春日', '大野城', '宗像', '太宰府', '古賀', '福津', 'うきは', '宮若', '嘉麻', '朝倉', 'みやま', '糸島', '那珂川',
      '宇美', '篠栗', '志免', '須恵', '新宮', '久山', '粕屋', '芦屋', '水巻', '岡垣', '遠賀', '小竹', '鞍手', '桂川', '筑前', '東峰', '大刀洗', '大木', '広川', '香春', '添田', '糸田', '川崎', '大任', '赤村', '福智', '苅田', 'みやこ', '吉富', '上毛', '築上'],
    goal: '基準（福岡）',
    alias: {}
  }
};

// 中高一貫校（公立高校入試の内申点の対象外として外す）。過去最高チェックと同じ一覧（中学校の列と完全に一致したら外す）
var IKKAN = ['大分豊府', '大分岩田', '大分向陽', '大分大分', '宮崎日本大学', '宮崎宮崎学園', '宮崎宮崎西附属', '宮崎宮崎第一', '別府明豊', '宮崎日向学院',
  '大分豊府中', '大分岩田中', '大分向陽中', '大分中', '宮崎日本大学中', '宮崎学園中', '宮崎西高附属中', '宮崎第一中', '明豊中', '日向学院中'];

// 使う時期（1行目の文字。改行と空白は無視して比べる）。タブにない時期は、すべて未入力として扱う
var TERMS = { t11: '中1 1学期末', t12: '中1 2学期', t1: '中1学年末', t21: '中2 1学期', t22: '中2 2学期', t2: '中2学年末', t31: '中3 1学期', t32: '中3 2学期' };
var SUBJECTS = ['国語', '社会', '数学', '理科', '英語', '体育', '音楽', '美術', '家庭科'];

// 東セミのGoogleアカウント（このドメインのメールアドレス）でログインしているブラウザからだけ使える。
// デプロイの「アクセスできるユーザー」を「東セミ内の全員」にしたうえで、コードでも二重に確かめている。
var ALLOWED_DOMAIN = 'tosemi.in';

function isStaff_() {
  var email = '';
  try { email = String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (e) {}
  return email.slice(-(ALLOWED_DOMAIN.length + 1)) === '@' + ALLOWED_DOMAIN;
}

function doGet() {
  if (!isStaff_()) {
    return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:24px;line-height:1.8">東セミのアカウント（@' + ALLOWED_DOMAIN + '）でGoogleにログインしたブラウザからだけ開けます。<br>東セミのアカウントでログインし直してから、もう一度開いてください。</p>')
      .setTitle('内申点チェック')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('内申点チェック')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

var norm_ = function (s) { return String(s == null ? '' : s).replace(/[\s　]/g, ''); };

/** 教室名の書き方をそろえる（＋と+、空白、Passion→P、Spirits→S）。過去最高チェックと同じ。 */
function shortRoom_(s) {
  return String(s || '').replace(/＋/g, '+').replace(/\s/g, '').replace(/Passion(\+?)$/, 'P$1').replace(/Spirits$/, 'S');
}

/** 評定として使える値（1〜5）だけを数にする。空白・#N/A・-1 などは null（未入力）。 */
function grade_(v) {
  var t = String(v == null ? '' : v).trim();
  if (!/^[1-5]$/.test(t)) return null;
  return Number(t);
}

function isExcluded_(school) {
  return IKKAN.indexOf(norm_(school)) >= 0;
}

/** 中学校の列から県を決める（大分・宮崎・福岡、どれでもなければ空）。市町村名は長いものから比べる（豊後高田と豊後大野など）。 */
function prefOf_(school) {
  var s = norm_(school), best = '', len = 0;
  Object.keys(PREFS).forEach(function (p) {
    PREFS[p].cities.forEach(function (c) { if (c.length > len && s.indexOf(c) === 0) { best = p; len = c.length; } });
  });
  return best;
}

/**
 * 学年ごとのタブを読み、大分・宮崎・福岡の生徒（中高一貫校を除く）について、計算に必要な値だけを返す。
 * 返す形：{ students: [{ pref, grade, id, name, room, school, t1:[9], t21, t22, t2, t31, t32 }], excluded: 一貫校の人数, other: 大分・宮崎・福岡以外の学校名の先頭2文字, noSheet: [タブがない学年] }
 * 評定の並びは SUBJECTS の順（国・社・数・理・英・体・音・美・家）。未入力は null。
 */
function getStudents_() {
  var book = SpreadsheetApp.openById(SPREADSHEET_ID);
  var res = { students: [], excluded: 0, other: [], noSheet: [] };
  Object.keys(GRADE_SHEETS).forEach(function (grade) {
    var name = GRADE_SHEETS[grade];
    var sheet = name ? book.getSheetByName(name) : null;
    if (!sheet) { res.noSheet.push(grade); return; }
    readSheet_(sheet, grade, res);
  });
  return res;
}

function readSheet_(sheet, grade, res) {
  var v = sheet.getDataRange().getDisplayValues();
  if (v.length < 2) return;
  var tab = sheet.getName();
  var top = v[0], head = v[1].map(norm_);
  var col = function (name) {
    var i = head.indexOf(name);
    if (i < 0) throw new Error('タブ「' + tab + '」に見出し「' + name + '」が見つかりません');
    return i;
  };
  var cId = col('ICC生徒ID'), cName = col('名前'), cRoom = col('教室名');
  var cSchool = cRoom + 1; // 中学校の列（見出しが空のため、教室名の右隣）
  // 志望校の列（中3は「第一志望校」「第二志望校」、中2は「案1」「案2」）。なければ空
  var find = function (names) { for (var i = 0; i < names.length; i++) { var c = head.indexOf(names[i]); if (c >= 0) return c; } return -1; };
  var cWish1 = find(WISH1_HEADERS), cWish2 = find(WISH2_HEADERS);
  // 時期ごとに、9教科の列番号を探す（その時期がタブになければ null）
  var cols = {};
  Object.keys(TERMS).forEach(function (k) {
    var want = norm_(TERMS[k]);
    if (!top.some(function (x) { return norm_(x) === want; })) { cols[k] = null; return; }
    cols[k] = SUBJECTS.map(function (s) {
      for (var c = 0; c < head.length; c++) if (norm_(top[c]) === want && head[c] === s) return c;
      throw new Error('タブ「' + tab + '」の「' + TERMS[k] + '」に「' + s + '」の列が見つかりません');
    });
  });
  for (var r = 2; r < v.length; r++) {
    var row = v[r];
    var id = String(row[cId] || '').trim(), nm = String(row[cName] || '').trim();
    if (!id && !nm) continue;
    if (id.charAt(0) === '#' && !nm) continue;
    var school = String(row[cSchool] || '').trim();
    var pref = prefOf_(school);
    if (!pref) { res.other.push(norm_(school).slice(0, 2)); continue; }
    if (isExcluded_(school)) { res.excluded++; continue; }
    var s = { pref: pref, grade: grade, id: id, name: nm, room: shortRoom_(row[cRoom]), school: school,
      wish1: cWish1 >= 0 ? String(row[cWish1] || '').trim() : '', wish2: cWish2 >= 0 ? String(row[cWish2] || '').trim() : '' };
    Object.keys(cols).forEach(function (k) {
      s[k] = cols[k] ? cols[k].map(function (c) { return grade_(row[c]); }) : SUBJECTS.map(function () { return null; });
    });
    res.students.push(s);
  }
}

/**
 * 「基準」タブから、高校名と基準点（例：240点）を読む。並びはタブの順のまま。
 * 返す形：[{ name: '上野丘', score: 240 }, ...]
 */
function getSchools_(tab) {
  var sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(tab);
  if (!sheet) return [];
  var v = sheet.getDataRange().getDisplayValues();
  var cName = -1, cScore = -1, r0 = -1;
  for (var r = 0; r < v.length && r0 < 0; r++) {
    var h = v[r].map(norm_);
    if (h.indexOf('高校名') >= 0 && h.indexOf('基準点') >= 0) { cName = h.indexOf('高校名'); cScore = h.indexOf('基準点'); r0 = r; }
  }
  if (r0 < 0) return [];
  var out = [];
  for (var q = r0 + 1; q < v.length; q++) {
    var name = String(v[q][cName] || '').trim();
    var m = String(v[q][cScore] || '').replace(/[０-９]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0xFEE0); }).match(/\d+/);
    if (name && m) out.push({ name: name, score: Number(m[0]) });
  }
  return out;
}

/**
 * ログイン。IDとパスワードは、このファイルには書かない（過去最高チェックのスマホ版と同じ形）。
 * 「プロジェクトの設定」→「スクリプト プロパティ」に、1人1つ追加する。
 *   プロパティ：SP_USER_ のあとにID（例：SP_USER_xxxx@tosemi.in）
 *   値　　　　：パスワード,教室（例：1234,かず家P）。教室が複数なら「、」で区切る。全部見てよい人は「全教室」。
 */
function spAccounts_() {
  var all = PropertiesService.getScriptProperties().getProperties();
  var list = [];
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('SP_USER_') !== 0) return;
    var id = k.slice(8).trim(), val = String(all[k] || ''), c = val.indexOf(',');
    if (c < 0) c = val.indexOf('，');
    if (!id || c < 0) return;
    var pw = val.slice(0, c).trim();
    var rooms = val.slice(c + 1).split(/[、,，\/]/).map(function (x) { return x.trim(); }).filter(String);
    if (pw && rooms.length) list.push({ id: id, pass: pw, rooms: rooms });
  });
  // 過去最高チェックの古い形（SP_LOGIN_ID・SP_LOGIN_PASS）も、全教室を見られるログインとして使える
  if (all.SP_LOGIN_ID && all.SP_LOGIN_PASS) list.push({ id: String(all.SP_LOGIN_ID).trim(), pass: String(all.SP_LOGIN_PASS), rooms: ['全教室'] });
  return list;
}

/**
 * 過去最高チェック（スマホ版）のログインを、まとめてこのアプリに写す。
 * 1. 過去最高チェックのエディタで exportLogins を実行し、ログに出た1行（{"SP_USER_…}）をコピーする
 * 2. このアプリの「スクリプト プロパティ」に、プロパティ NS_IMPORT、値に1でコピーした1行を貼って保存する
 * 3. このエディタで importLogins を実行する（NS_IMPORT は自動で消える）
 * 何度実行してもよい（同じIDは上書き）。過去最高チェックで消したIDは、ここでは消えないので手で消す。
 */
function importLogins() {
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty('NS_IMPORT');
  if (!raw) { Logger.log('スクリプト プロパティ NS_IMPORT がありません'); return; }
  var obj;
  // ログからコピーしたときに前後に付いた文字（時刻・番号など）は無視して、{ から } までを読む
  var i0 = raw.indexOf('{'), i1 = raw.lastIndexOf('}');
  if (i0 >= 0 && i1 > i0) raw = raw.slice(i0, i1 + 1);
  try { obj = JSON.parse(raw); } catch (e) { Logger.log('NS_IMPORT の形が違います（ログの1行をそのまま貼ってください）'); return; }
  var add = {}, n = 0;
  Object.keys(obj).forEach(function (k) {
    if (k.indexOf('SP_USER_') === 0 || k === 'SP_LOGIN_ID' || k === 'SP_LOGIN_PASS') { add[k] = String(obj[k]); if (k.indexOf('SP_USER_') === 0) n++; }
  });
  props.setProperties(add);
  props.deleteProperty('NS_IMPORT');
  Logger.log('写したログイン：' + n + '人（今の登録：' + spAccounts_().length + '件）');
}

/** ログインの教室（例：滝尾SP）が、生徒の教室（例：滝尾P）に当たるか。SP は S と P の両方。 */
function roomMatch_(want, room) {
  var w = shortRoom_(want), r = shortRoom_(room);
  if (w === r) return true;
  if (/SP$/.test(w)) { var b = w.slice(0, -2); return r === b + 'S' || r === b + 'P' || r === b + 'P+'; }
  if (/P$/.test(w) && r === w + '+') return true; // ◯◯P は ◯◯P+ も見られる
  return false;
}

function samePass_(input, want) {
  var a = String(input || ''), b = String(want || '');
  if (a === b) return true;
  var num = /^[0-9]+$/;
  return num.test(a) && num.test(b) && a.replace(/^0+/, '') === b.replace(/^0+/, '');
}

/**
 * ログインの記録。スプレッドシート「内申点チェック ログイン記録」に1回1行で書く（パスワードは書かない）。
 * 列：日時／結果／入力したID／開いたGoogleアカウント／見られる教室
 * 表がなければ、最初のログイン（または selfTest）のときに、このApps Scriptを動かすアカウントのドライブに自動で作る。
 * 作った表のIDはスクリプトプロパティ NS_LOG_SHEET_ID に入る。記録をやめるときは NS_LOG_OFF に 1 を入れる。
 * 記録に失敗しても、ログインそのものは止めない。
 */
function logLogin_(result, id, rooms) {
  try {
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty('NS_LOG_OFF')) return;
    var email = '';
    try { email = Session.getActiveUser().getEmail() || ''; } catch (e) {}
    var lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      var sid = props.getProperty('NS_LOG_SHEET_ID'), book = null;
      if (sid) { try { book = SpreadsheetApp.openById(sid); } catch (e) { book = null; } }
      if (!book) {
        book = SpreadsheetApp.create('内申点チェック ログイン記録');
        book.getSheets()[0].appendRow(['日時', '結果', '入力したID', '開いたGoogleアカウント', '見られる教室']);
        book.getSheets()[0].setFrozenRows(1);
        props.setProperty('NS_LOG_SHEET_ID', book.getId());
      }
      var sh = book.getSheets()[0];
      // 先頭が = + - @ の文字は、式として動かないように ' を付けて文字として書く
      var safe = function (s) { s = String(s == null ? '' : s).slice(0, 200); return /^[=+\-@]/.test(s) ? "'" + s : s; };
      sh.appendRow([new Date(), result, safe(id), safe(email), safe((rooms || []).join('、'))]);
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    console.error('ログイン記録に失敗: ' + e);
  }
}

/** IDとパスワードが合っているときだけ、その人が見てよい教室の生徒を返す。 */
function getNaishinSP(id, pass) {
  if (!isStaff_()) {
    logLogin_('拒否（東セミ以外のアカウント）', id);
    throw new Error('東セミのアカウントでGoogleにログインしたブラウザから開いてください');
  }
  var accounts = spAccounts_();
  if (!accounts.length) throw new Error('IDとパスワードが未設定です。教務課に連絡してください');
  var key = String(id || '').trim().toLowerCase();
  // 5回続けて間違えると、そのIDは10分間ログインできない
  var cache = CacheService.getScriptCache();
  var ck = 'nsfail_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, key));
  var fails = Number(cache.get(ck) || 0);
  if (fails >= 5) logLogin_('拒否（ロック中）', id);
  if (fails >= 5) throw new Error('まちがいが続いたため、しばらくログインできません。10分ほどたってからお試しください');
  var hit = null;
  accounts.forEach(function (a) { if (!hit && a.id.toLowerCase() === key && samePass_(pass, a.pass)) hit = a; });
  if (!hit) {
    cache.put(ck, String(fails + 1), 600);
    logLogin_(fails + 1 >= 5 ? '失敗（5回目・10分ロック）' : '失敗（' + (fails + 1) + '回目）', id);
    Utilities.sleep(1500);
    throw new Error('IDかパスワードが違います');
  }
  cache.remove(ck);
  logLogin_('成功', id, hit.rooms);
  var data = getStudents_();
  delete data.other;
  var all = hit.rooms.indexOf('全教室') >= 0;
  if (!all) {
    data.students = data.students.filter(function (s) {
      return hit.rooms.some(function (w) { return roomMatch_(w, s.room); });
    });
  }
  data.schools = {}; data.alias = {};
  Object.keys(PREFS).forEach(function (p) { data.schools[p] = getSchools_(PREFS[p].goal); data.alias[p] = PREFS[p].alias; });
  data.info = { all: all, rooms: all ? [] : hit.rooms.map(shortRoom_), at: Utilities.formatDate(new Date(), 'Asia/Tokyo', 'M/d H:mm') };
  return data;
}

/** エディタから実行して、権限の承認とデータ読み込みを確認するための関数（生徒名は出さない）。 */
function selfTest() {
  Logger.log('今のアカウントは東セミのアカウントと判定：' + isStaff_());
  Logger.log('ログインの登録：' + spAccounts_().length + '件');
  logLogin_('テスト（selfTest）', '');
  Logger.log('ログイン記録の表：https://docs.google.com/spreadsheets/d/' + PropertiesService.getScriptProperties().getProperty('NS_LOG_SHEET_ID'));
  var d = getStudents_();
  var all = d.students;
  Object.keys(PREFS).forEach(function (p) {
    var sc = getSchools_(PREFS[p].goal), al = PREFS[p].alias;
    Logger.log(p + 'の志望校の基準点（タブ「' + PREFS[p].goal + '」）：' + JSON.stringify(sc));
    // 第一志望校のうち、基準点のタブで見つからない書き方（人数）。よく出るものは alias か基準点のタブに足す
    var names = {}; sc.forEach(function (x) { names[x.name] = true; });
    var miss = {};
    all.forEach(function (s) {
      var w = s.wish1; if (s.pref !== p || !w) return;
      w = w.split(/[\s　]+/)[0]; // 「宮崎西　普通」のような学科は外して見る（アプリでも学科は外して探す）
      if (!names[w] && !names[al[w]]) miss[w] = (miss[w] || 0) + 1;
    });
    Logger.log(p + 'の第一志望校で基準点がない書き方：' + JSON.stringify(miss));
  });
  var byPref = {}; d.students.forEach(function (s) { byPref[s.pref] = (byPref[s.pref] || 0) + 1; });
  Logger.log('県ごとの人数：' + JSON.stringify(byPref) + '（中高一貫校で外した生徒：' + d.excluded + '人）');
  if (d.noSheet.length) Logger.log('タブが未設定の学年：' + d.noSheet.join('、'));
  var rooms = {};
  d.students.forEach(function (s) { var k = s.pref + ' ' + s.grade + ' ' + s.room; rooms[k] = (rooms[k] || 0) + 1; });
  Logger.log('教室ごとの人数：' + JSON.stringify(rooms));
  var other = {};
  d.other.forEach(function (x) { other[x || '（中学校が空）'] = (other[x || '（中学校が空）'] || 0) + 1; });
  Logger.log('大分・宮崎・福岡以外として外した生徒（中学校の先頭2文字ごとの人数）：' + JSON.stringify(other));
}

  return { getStudents: getStudents_, getSchools: getSchools_, PREFS: PREFS };
})();


/**
 * 過去最高チェック（スマホ版）のコード.gs をそのまま包んだもの。PC版は getRaw・filterForRooms だけを使う。
 * build.py で作るファイル。直接は直さない（src/ のスマホ版のコードを直して build.py を実行）。
 */
var Kako = (function () {
/**
 * 定期テスト 過去最高チェック（スマホ版専用の Webアプリ）
 *
 * データ元：Googleスプレッドシート「定期テスト 過去最高チェック（自動更新）」の
 *           中3定期テスト・中2定期テスト・中1定期テスト・受講科目 の4つのタブと、生徒の名簿タブ（登録漏れチェック用）。
 * 受講科目は「受講科目」タブ（受講契約の一覧）で判断します（2026-11-26 変更。それまでは「クラス」「個別」タブの授業記録。この2つのタブは使わない）。
 *   使う行：タイプが 1（通常コース）で、授業形態が「クラス」か「個別」の行。冬期・夏期講習（タイプ4・2）と
 *   集団個別（速読・新国語など）は読まない。契約区分「体験コマ」の行も読まない。科目は「教科」の列。
 * 画面を開くたびに最新の値を読み込むので、スプレッドシートを更新すれば自動で反映されます。
 * 「自分として実行」でデプロイすると、閲覧する社員はスプレッドシートの権限がなくても見られます。
 * 判定ルール（基準点・除外する中高一貫校・Passion+生の扱いなど）は IndexSP.html の中にあります（PC版の Index から取り出したもの）。
 */

var SPREADSHEET_ID = '1GzDY43CMXQY-KdOf-tppeULUp_E1gLa54YNdzNIDaoE';

// 行数の上限なし（列だけ指定）。末尾の空行は読み込み時に取り除きます。
var SOURCES = {
  g3_tests: '中3定期テスト!A1:KN',
  g2_tests: '中2定期テスト!A1:CF',
  g1_tests: '中1定期テスト!A1:CF',
  roster: '生徒の名簿!A1:T'
};

// なくても動くタブ（登録漏れチェック用・試行）。タブを消したら、画面の「成績表への登録漏れ」が空になるだけ
var OPTIONAL_SOURCES = ['roster'];

// 受講科目は「受講科目」タブから読む。タブ名を変えたら、ここも同じ名前に直す
var CONTRACT_SHEET = '受講科目';
// 読む行：タイプ 1（通常コース）だけ。授業形態「クラス」→ class_lessons、「個別」→ kobetsu_lessons（集団個別は読まない）
var CONTRACT_TYPE = '1';
var CONTRACT_FORMS = { 'クラス': 'class_lessons', '個別': 'kobetsu_lessons' };
// 画面には、受講科目の判断に使う4つの列だけを渡す（生徒名などは渡さない）。画面は「科目」という見出しで読む
var LESSON_COLUMNS = ['校舎', '生徒ID', '学年', '科目'];
var LESSON_SOURCES = ['class_lessons', 'kobetsu_lessons'];

// 東セミのGoogleアカウント（このドメインのメールアドレス）でログインしているブラウザからだけ使える。
// デプロイの「アクセスできるユーザー」を「東セミ内の全員」にしたうえで、コードでも二重に確かめている。
var ALLOWED_DOMAIN = 'tosemi.in';

/** 開いている人が東セミのアカウントか。メールアドレスが分からない（社外・未ログイン）ときは不可。 */
function isStaff_() {
  var email = '';
  try { email = String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (e) {}
  return email.slice(-(ALLOWED_DOMAIN.length + 1)) === '@' + ALLOWED_DOMAIN;
}

// このApps Scriptはスマホ版専用。URLに ?sp=1 があってもなくても、必ずスマホ用の画面（IndexSP・ログイン画面）を表示します。
function doGet() {
  if (!isStaff_()) {
    return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:24px;line-height:1.8">東セミのアカウント（@' + ALLOWED_DOMAIN + '）でGoogleにログインしたブラウザからだけ開けます。<br>東セミのアカウントでログインし直してから、もう一度開いてください。</p>')
      .setTitle('過去最高チェック')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  return HtmlService.createHtmlOutputFromFile('IndexSP')
    .setTitle('過去最高チェック')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** 末尾の空行を取り除く。 */
function trimRows_(values) {
  var last = values.length;
  while (last > 0 && values[last - 1].join('') === '') last--;
  return values.slice(0, last);
}

/** 見出し（1行目）の名前で列を探し、指定の列だけを残す。 */
function pickColumns_(values, tab, names) {
  var head = (values[0] || []).map(function (h) { return String(h).trim(); });
  var idx = names.map(function (n) {
    var i = head.indexOf(n);
    if (i < 0) throw new Error('タブ「' + tab + '」に見出し「' + n + '」が見つかりません');
    return i;
  });
  return values.map(function (r) { return idx.map(function (i) { return r[i]; }); });
}

/**
 * タブの値（表示されている文字列）を返す。集計は画面側で行います。
 * 名前の最後に _ を付けて、画面から直接は呼べないようにしている（ログインを通った getRawSP からだけ使う）。
 */
function getRaw_() {
  var book = SpreadsheetApp.openById(SPREADSHEET_ID);
  var out = {};
  Object.keys(SOURCES).forEach(function (k) {
    var parts = SOURCES[k].split('!');
    var sheet = book.getSheetByName(parts[0]);
    if (!sheet && OPTIONAL_SOURCES.indexOf(k) >= 0) { out[k] = []; return; }
    if (!sheet) throw new Error('タブ「' + parts[0] + '」が見つかりません');
    out[k] = trimRows_(sheet.getRange(parts[1]).getDisplayValues());
  });
  var lessons = readContracts_(book);
  LESSON_SOURCES.forEach(function (k) { out[k] = lessons[k]; });
  return out;
}

/**
 * 「受講科目」タブ（受講契約の一覧）から、class_lessons・kobetsu_lessons の2つの表を作る。
 * どちらも見出しは 校舎・生徒ID・学年・科目（以前の「クラス」「個別」タブと同じ形なので、画面はそのまま使える）。
 */
function readContracts_(book) {
  var sheet = book.getSheetByName(CONTRACT_SHEET);
  if (!sheet) throw new Error('タブ「' + CONTRACT_SHEET + '」が見つかりません');
  var values = trimRows_(sheet.getDataRange().getDisplayValues());
  pickColumns_(values.slice(0, 1), CONTRACT_SHEET, ['校舎', '生徒ID', '学年', '教科', 'タイプ', '授業形態', '契約区分']); // 見出しがなければ、ここで止まる
  var head = (values[0] || []).map(function (h) { return String(h).trim(); });
  var ix = {};
  ['校舎', '生徒ID', '学年', '教科', 'タイプ', '授業形態', '契約区分'].forEach(function (n) { ix[n] = head.indexOf(n); });
  var out = {};
  LESSON_SOURCES.forEach(function (k) { out[k] = [LESSON_COLUMNS.slice()]; });
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (String(row[ix['タイプ']]).trim() !== CONTRACT_TYPE) continue;
    if (String(row[ix['契約区分']]).trim() === '体験コマ') continue;
    var k = CONTRACT_FORMS[String(row[ix['授業形態']]).trim()];
    if (!k || !String(row[ix['生徒ID']]).trim()) continue;
    out[k].push([row[ix['校舎']], row[ix['生徒ID']], row[ix['学年']], row[ix['教科']]]);
  }
  return out;
}

/**
 * スマホ用の画面（IndexSP）のログイン。IDとパスワードは、このファイルには書かない。
 * 「プロジェクトの設定」→「スクリプト プロパティ」に、1人1つ追加する。
 *   プロパティ：SP_USER_ のあとにID（例：SP_USER_xxxx@tosemi.in）
 *   値　　　　：パスワード,教室（例：1234,かず家S）。教室が複数なら「、」で区切る。全部見てよい人は「全教室」。
 * 追加・変更・削除は、プロパティを書き換えるだけですぐに反映される（新バージョンは不要）。
 * 以前の SP_LOGIN_ID・SP_LOGIN_PASS も、全教室を見られるログインとして引き続き使える。
 */
function spAccounts_() {
  var all = PropertiesService.getScriptProperties().getProperties();
  var list = [];
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('SP_USER_') !== 0) return;
    var id = k.slice(8).trim(), v = String(all[k] || ''), c = v.indexOf(',');
    if (c < 0) c = v.indexOf('，');
    if (!id || c < 0) return;
    var pw = v.slice(0, c).trim();
    var rooms = v.slice(c + 1).split(/[、,，\/]/).map(function (x) { return x.trim(); }).filter(String);
    if (pw && rooms.length) list.push({ id: id, pass: pw, rooms: rooms });
  });
  if (all.SP_LOGIN_ID && all.SP_LOGIN_PASS) list.push({ id: String(all.SP_LOGIN_ID).trim(), pass: String(all.SP_LOGIN_PASS), rooms: ['全教室'] });
  return list;
}

/** 教室名の書き方をそろえる（＋と+、空白、Passion→P、Spirits→S）。画面（Index）の shortRoom と同じ。 */
function shortRoom_(s) {
  return String(s || '').replace(/＋/g, '+').replace(/\s/g, '').replace(/Passion(\+?)$/, 'P$1').replace(/Spirits$/, 'S');
}

/**
 * 見てよい教室の生徒だけを残す（ほかの教室の生徒は、スマホに送らない）。
 * 判定は「その学年でどのテストが行われたか」を使うので、ほかの教室の生徒を外しても結果が変わらないよう、
 * テストごとに点数が1つでもあるかだけを伝える「集計用」の1行を足す（中学校を中高一貫校にして、判定の対象外にしている）。
 */
function filterForRooms_(raw, rooms) {
  var want = {};
  rooms.forEach(function (r) {
    var s = shortRoom_(r);
    want[s] = true;
    if (/SP$/.test(s)) { want[s.slice(0, -2) + 'S'] = true; want[s.slice(0, -2) + 'P'] = true; } // 滝尾SP なら 滝尾S と 滝尾P の両方
  });
  var ids = {};
  var isScore = function (c) { var t = String(c == null ? '' : c).trim(); return t !== '' && isFinite(Number(t)); };
  ['g3_tests', 'g2_tests', 'g1_tests'].forEach(function (k) {
    var v = raw[k] || [], head = v[1] || [];
    var keep = v.slice(0, 2);
    var dummy = head.map(function () { return ''; });
    dummy[1] = STUB_NAME; dummy[3] = '大分豊府';
    var blocks = [];
    for (var c = 4; c < head.length; c++) {
      if (head[c] !== '順位') continue;
      var cols = [];
      for (var q = c + 1; q < c + 7 && q < head.length; q++) {
        if ('国社数理英'.indexOf(String(head[q] || '').trim().charAt(0)) >= 0 && String(head[q] || '').trim() !== '') cols.push(q);
      }
      if (cols.length) blocks.push(cols);
    }
    for (var r = 2; r < v.length; r++) {
      var row = v[r] || [];
      if (!String(row[1] || '').trim()) continue;
      blocks.forEach(function (cols) {
        if (dummy[cols[0]] === '' && cols.some(function (q) { return isScore(row[q]); })) dummy[cols[0]] = '0';
      });
      var sid = String(row[0] || '').trim();
      if (want[shortRoom_(row[2])]) { keep.push(row); ids[sid] = true; }
      // ほかの教室の生徒は、生徒IDだけを残す（名前・教室・学校・点数は送らない）。「成績表への登録漏れ」で
      // 「どこかの教室で登録済みか」を調べるために必要。中学校を中高一貫校にして、判定の対象外にしている
      else if (sid) keep.push([sid, STUB_NAME, '', '大分豊府']);
    }
    keep.push(dummy);
    raw[k] = keep;
  });
  // 受講科目（クラス・個別の2つの表）は、残した生徒の行だけ（列は 校舎・生徒ID・学年・科目）
  LESSON_SOURCES.forEach(function (k) {
    var v = raw[k] || [];
    raw[k] = v.filter(function (row, i) { return i === 0 || ids[String(row[1] || '').trim()] === true; });
  });
  raw.roster = filterRoster_(raw.roster || [], rooms);
  return raw;
}

// 「生徒の名簿」タブの校舎名のうち、PassionとSpiritsの区別がないもの（画面 Index の ROSTER_ROOM と同じにしておく）
var ROSTER_ROOM = { '滝尾教室': '滝尾SP', '明野Spirits': '明野アクロスSP', 'わさだDesaki': 'わさだDesakiSP' };
var STUB_NAME = '（集計用）';

/** 名簿の校舎名を、画面に出す形（滝尾SP、かず家S など）にする。 */
function rosterRoom_(s) {
  var x = String(s || '').trim();
  return shortRoom_(ROSTER_ROOM[x] || x);
}

/**
 * 名簿の校舎（例：滝尾SP、かず家S、○○）が、見てよい教室（例：滝尾S）に当たるか。
 * SP は S と P の両方、種別なしはその校舎のどの教室にも当たる。画面（IndexSP）の roomHit と同じ。
 */
function roomHit_(shown, room) {
  var cut = function (x) {
    var m = String(x || '').match(/^(.*?)(SP|P\+|P|S|教室)?$/);
    return [m[1], m[2] === '教室' ? '' : (m[2] || '')];
  };
  var a = cut(shown), b = cut(shortRoom_(room));
  if (a[0] !== b[0]) return false;
  if (!a[1] || !b[1] || a[1] === b[1]) return true;
  return (a[1] === 'SP' && (b[1] === 'S' || b[1] === 'P')) || (b[1] === 'SP' && (a[1] === 'S' || a[1] === 'P'));
}

/**
 * 「生徒の名簿」タブ：見てよい教室の生徒はそのまま、ほかの教室の生徒は生徒IDだけを残す
 * （「名簿にいない生徒」で「名簿のどこかにいるか」を調べるために、IDだけは必要）。
 */
function filterRoster_(v, rooms) {
  var hi = -1;
  for (var r = 0; r < v.length && hi < 0; r++) {
    if ((v[r] || []).some(function (c) { return String(c).trim() === '生徒ID'; })) hi = r;
  }
  if (hi < 0) return [];
  var head = v[hi].map(function (h) { return String(h).trim(); });
  var starts = [];
  head.forEach(function (h, i) { if (h === '生徒ID') starts.push(i); });
  var out = v.slice(0, hi + 1).map(function (row) { return row.slice(); });
  for (var q = hi + 1; q < v.length; q++) {
    var row = (v[q] || []).slice();
    starts.forEach(function (s, bi) {
      var end = bi + 1 < starts.length ? starts[bi + 1] : head.length;
      var cRoom = head.indexOf('校舎', s);
      var shown = cRoom >= 0 && cRoom < end ? rosterRoom_(row[cRoom]) : '';
      var mine = rooms.some(function (x) { return roomHit_(shown, x); });
      if (!mine) for (var c = s + 1; c < end; c++) row[c] = '';
    });
    out.push(row);
  }
  return out;
}

/** パスワードの照合。数字だけのパスワードは、先頭の0があってもなくても合うようにする（例：0012 と 12）。 */
function samePass_(input, want) {
  var a = String(input || ''), b = String(want || '');
  if (a === b) return true;
  var num = /^[0-9]+$/;
  return num.test(a) && num.test(b) && a.replace(/^0+/, '') === b.replace(/^0+/, '');
}

/**
 * ログインの記録。スプレッドシート「過去最高チェック（スマホ版）ログイン記録」に1回1行で書く（パスワードは書かない）。
 * 列：日時／結果／入力したID／開いたGoogleアカウント／見られる教室
 * 表がなければ、最初のログインのときに、このApps Scriptを動かすアカウント（nonaka@tosemi.in）のドライブに自動で作る。
 * 作った表のIDはスクリプトプロパティ SP_LOG_SHEET_ID に入る。記録をやめるときは SP_LOG_OFF に 1 を入れる。
 * 記録に失敗しても、ログインそのものは止めない。
 */
function logLogin_(result, id, rooms) {
  try {
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty('SP_LOG_OFF')) return;
    var email = '';
    try { email = Session.getActiveUser().getEmail() || ''; } catch (e) {}
    var lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      var sid = props.getProperty('SP_LOG_SHEET_ID'), book = null;
      if (sid) { try { book = SpreadsheetApp.openById(sid); } catch (e) { book = null; } }
      if (!book) {
        book = SpreadsheetApp.create('過去最高チェック（スマホ版）ログイン記録');
        book.getSheets()[0].appendRow(['日時', '結果', '入力したID', '開いたGoogleアカウント', '見られる教室']);
        book.getSheets()[0].setFrozenRows(1);
        props.setProperty('SP_LOG_SHEET_ID', book.getId());
      }
      var sh = book.getSheets()[0];
      // 先頭が = + - @ の文字は、式として動かないように ' を付けて文字として書く
      var safe = function (s) { s = String(s == null ? '' : s).slice(0, 200); return /^[=+\-@]/.test(s) ? "'" + s : s; };
      sh.appendRow([new Date(), result, safe(id), safe(email), safe((rooms || []).join('、'))]);
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    console.error('ログイン記録に失敗: ' + e);
  }
}

/** IDとパスワードが合っているときだけ、その人が見てよい教室のデータを返す。 */
function getRawSP(id, pass) {
  if (!isStaff_()) {
    logLogin_('拒否（東セミ以外のアカウント）', id);
    throw new Error('東セミのアカウントでGoogleにログインしたブラウザから開いてください');
  }
  var accounts = spAccounts_();
  if (!accounts.length) throw new Error('スマホ用のIDとパスワードが未設定です。教務課に連絡してください');
  var key = String(id || '').trim().toLowerCase();
  // 5回続けて間違えると、そのIDは10分間ログインできない（パスワードの総当たりを防ぐ）
  var cache = CacheService.getScriptCache();
  var ck = 'spfail_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, key));
  var fails = Number(cache.get(ck) || 0);
  if (fails >= 5) {
    logLogin_('拒否（ロック中）', id);
    throw new Error('まちがいが続いたため、しばらくログインできません。10分ほどたってからお試しください');
  }
  var hit = null;
  accounts.forEach(function (a) {
    if (!hit && a.id.toLowerCase() === key && samePass_(pass, a.pass)) hit = a;
  });
  if (!hit) {
    cache.put(ck, String(fails + 1), 600);
    logLogin_(fails + 1 >= 5 ? '失敗（5回目・10分ロック）' : '失敗（' + (fails + 1) + '回目）', id);
    Utilities.sleep(1500);
    throw new Error('IDかパスワードが違います');
  }
  cache.remove(ck);
  logLogin_('成功', id, hit.rooms);
  var raw = getRaw_();
  var all = hit.rooms.indexOf('全教室') >= 0;
  if (!all) filterForRooms_(raw, hit.rooms);
  raw._sp = { all: all, rooms: all ? [] : hit.rooms.map(shortRoom_) };
  return raw;
}

/** エディタから実行して、権限の承認とデータ読み込みを確認するための関数。 */
function selfTest() {
  Logger.log('今のアカウントは東セミのアカウントと判定：' + isStaff_());
  Logger.log('スマホ用のログイン：' + spAccounts_().length + '件');
  logLogin_('テスト（selfTest）', '');
  Logger.log('ログイン記録の表：https://docs.google.com/spreadsheets/d/' + PropertiesService.getScriptProperties().getProperty('SP_LOG_SHEET_ID'));
  var raw = getRaw_();
  Object.keys(raw).forEach(function (k) {
    Logger.log(k + ': ' + raw[k].length + '行 × ' + (raw[k][0] || []).length + '列');
  });
}

  return { getRaw: getRaw_, filterForRooms: filterForRooms_ };
})();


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
