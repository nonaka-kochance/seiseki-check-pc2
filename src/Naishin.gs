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
