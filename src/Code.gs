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
