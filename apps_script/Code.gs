/**
 * 永平高中 103 班｜福德護理之家關懷活動 心得分享牆 — Google Apps Script 後端
 *
 * 資料：Google 試算表（「貼文」「名單」兩個分頁）。
 * 學生名單與教師密碼不放在這個檔案（這個檔案會公開在 GitHub），
 * 由另一個只存在老師電腦上的「本機設定.local.gs」在第一次執行 setup() 時寫入。
 * 試算表「名單」存完整姓名（只有老師看得到）；公開 API 一律回傳遮罩後的姓名。
 *
 * 部署步驟見 README.md。改完這個檔案後要「部署 → 管理部署作業 → 編輯 → 版本：新版本」。
 */

var POST_HEADERS = ['seat', 'title', 'segs', 'cults', 'what', 'and', 'joy', 'learn', 'frus',
  'likes', 'hidden', 'createdAt', 'updatedAt', 'editKey'];
var ROSTER_HEADERS = ['seat', 'name'];
var SEGS = ['相見歡＆交換禮物', '爺孫共舞：舞動聖誕', '共拍氣球', '彈力帶上肢運動', '愛的膚慰（按摩）', '牽起彼此的手'];
var CULTS = ['看見冰山下', '打破刻板印象', '不同，不等於錯', '放下「我以為的正常」', '原來我們不一樣', '共創屬於我們的時刻'];

// ==================== 第一次設定（在編輯器選 setup 按「執行」） ====================
function setup() {
  var props = PropertiesService.getScriptProperties();
  var local = (typeof LOCAL_SETUP !== 'undefined') ? LOCAL_SETUP : null;
  if (!local) throw new Error('找不到 LOCAL_SETUP：請先把「本機設定.local.gs」也貼進這個專案');

  var ssId = props.getProperty('SHEET_ID');
  var ss = ssId ? SpreadsheetApp.openById(ssId) : SpreadsheetApp.create('103班 福德關懷活動心得牆｜資料');
  props.setProperty('SHEET_ID', ss.getId());
  var posts = ss.getSheetByName('貼文') || ss.insertSheet('貼文');
  if (posts.getLastRow() === 0) posts.appendRow(POST_HEADERS);
  var roster = ss.getSheetByName('名單') || ss.insertSheet('名單');
  if (roster.getLastRow() <= 1) {
    var rows = [ROSTER_HEADERS];
    local.students.forEach(function (s) { rows.push(txt([s.seat, s.name])); });
    roster.getRange(1, 1, rows.length, 2).setValues(rows);
  }
  var extra = ss.getSheetByName('工作表1') || ss.getSheetByName('Sheet1');
  if (extra && ss.getSheets().length > 2) ss.deleteSheet(extra);

  props.setProperty('TEACHER_PASSWORD', String(local.teacherPassword));
  Logger.log('✅ 設定完成！試算表：' + ss.getUrl());
  return ss.getUrl();
}

// ==================== 網址進入點 ====================
function doGet(e) { return route_((e && e.parameter) || {}); }
function doPost(e) {
  var b = {};
  try { b = JSON.parse(e.postData.contents); } catch (err) { return json_({ error: '資料格式錯誤' }); }
  return route_(b);
}
function route_(b) {
  var fn = ACTIONS[b.action];
  if (!fn) return json_({ error: '未知的動作' });
  try { return json_(fn(b)); }
  catch (err) { return json_({ error: String((err && err.message) || err) }); }
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// ==================== 小工具 ====================
function props_() { return PropertiesService.getScriptProperties(); }
function sheet_(name) {
  var id = props_().getProperty('SHEET_ID');
  if (!id) throw new Error('後端尚未設定，請老師先執行 setup()');
  return SpreadsheetApp.openById(id).getSheetByName(name);
}
// 寫進試算表的字串前面加 ' ，避免 01 變成 1、日期被自動轉換、= 開頭被當公式
function txt(arr) { return arr.map(function (v) { return (v === '' || v == null) ? '' : "'" + String(v); }); }
// 名字遮罩：王品閎 → 王＊閎、歐陽小芬 → 歐＊＊芬、林方 → 林＊（已遮罩的不會再變）
function maskName_(n) {
  var c = Array.from(String(n || '').trim());
  if (c.length <= 1) return c.join('');
  if (c.length === 2) return c[0] + '＊';
  return c[0] + new Array(c.length - 1).join('＊') + c[c.length - 1];
}
function clean_(s, max) { return String(s == null ? '' : s).trim().slice(0, max); }
function pick_(arr, allowed) {
  var out = [];
  (arr instanceof Array ? arr : []).forEach(function (v) { if (allowed.indexOf(v) >= 0 && out.indexOf(v) < 0) out.push(v); });
  return out;
}
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function normSeat_(s) {
  s = String(s == null ? '' : s).trim();
  return /^\d$/.test(s) ? '0' + s : s;
}
function readRoster_() {
  var v = sheet_('名單').getDataRange().getValues();
  var out = [];
  for (var i = 1; i < v.length; i++) {
    var seat = normSeat_(v[i][0]), name = String(v[i][1] || '').trim();
    if (seat && name) out.push({ seat: seat, name: name });
  }
  out.sort(function (a, b) { return Number(a.seat) - Number(b.seat); });
  return out;
}
function rowToPost_(r) {
  var o = {};
  POST_HEADERS.forEach(function (h, i) { o[h] = String(r[i] == null ? '' : r[i]); });
  return {
    seat: normSeat_(o.seat), title: o.title,
    segs: o.segs ? o.segs.split('|') : [], cults: o.cults ? o.cults.split('|') : [],
    what: o.what, and: o['and'], joy: o.joy, learn: o.learn, frus: o.frus,
    likes: Number(o.likes) || 0, hidden: o.hidden === 'true',
    createdAt: o.createdAt, updatedAt: o.updatedAt
  };
}
function readPosts_() {
  var v = sheet_('貼文').getDataRange().getValues();
  var out = [];
  for (var i = 1; i < v.length; i++) if (v[i][0] !== '' && v[i][0] != null) out.push(rowToPost_(v[i]));
  return out;
}
function byNewest_(a, b) { return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0; }
function findPostRow_(sh, seat) {
  var all = sh.getDataRange().getValues();
  for (var i = 1; i < all.length; i++) if (normSeat_(all[i][0]) === seat) return { row: i + 1, values: all[i] };
  return null;
}
function nameMap_(masked) {
  var m = {};
  readRoster_().forEach(function (s) { m[s.seat] = masked ? maskName_(s.name) : s.name; });
  return m;
}
function withName_(p, names) { p.name = names[p.seat] || ''; return p; }
function requireTeacher_(b) {
  if (!b.token || !CacheService.getScriptCache().get('t_' + b.token)) throw new Error('請先登入教師管理');
}
function postRow_(p, editKey) {
  return txt([p.seat, p.title, p.segs.join('|'), p.cults.join('|'), p.what, p.and, p.joy, p.learn, p.frus,
    p.likes, p.hidden ? 'true' : 'false', p.createdAt, p.updatedAt, editKey]);
}

// ==================== 動作 ====================
var ACTIONS = {
  // 公開：全班名單（遮罩姓名）、已公開的心得、所有已打卡座號
  state: function () {
    var names = nameMap_(true);
    var all = readPosts_();
    return {
      roster: readRoster_().map(function (s) { return { seat: s.seat, name: maskName_(s.name) }; }),
      postedSeats: all.map(function (p) { return p.seat; }),
      posts: all.filter(function (p) { return !p.hidden; }).sort(byNewest_).map(function (p) { return withName_(p, names); })
    };
  },

  // 發表／修改：同一座號只有一則，修改需要原裝置的 editKey
  post: function (b) {
    var seat = normSeat_(b.seat), names = nameMap_(true);
    if (!names[seat]) throw new Error('請選擇座號姓名');
    var title = clean_(b.title, 40);
    if (!title) throw new Error('請填寫一句話總結');
    var editKey = clean_(b.editKey, 64);
    if (editKey.length < 8) throw new Error('裝置識別碼不正確，請重新整理網頁再試一次');
    var p = {
      seat: seat, title: title, segs: pick_(b.segs, SEGS), cults: pick_(b.cults, CULTS),
      what: clean_(b.what, 600), and: clean_(b.and, 600), joy: clean_(b.joy, 400),
      learn: clean_(b.learn, 400), frus: clean_(b.frus, 400), likes: 0, hidden: false,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    return withLock_(function () {
      var sh = sheet_('貼文');
      var f = findPostRow_(sh, seat);
      if (f) {
        if (String(f.values[13]) !== editKey) throw new Error('這則心得是在另一台裝置發表的，要修改請找老師協助');
        var old = rowToPost_(f.values);
        p.likes = old.likes; p.hidden = old.hidden; p.createdAt = old.createdAt;
        sh.getRange(f.row, 1, 1, POST_HEADERS.length).setValues([postRow_(p, editKey)]);
      } else {
        sh.appendRow(postRow_(p, editKey));
      }
      return withName_(p, names);
    });
  },

  like: function (b) {
    var seat = normSeat_(b.seat);
    return withLock_(function () {
      var sh = sheet_('貼文');
      var f = findPostRow_(sh, seat);
      if (!f) throw new Error('找不到這則心得');
      var p = rowToPost_(f.values);
      if (p.hidden) throw new Error('找不到這則心得');
      p.likes = Math.max(0, p.likes + (b.on ? 1 : -1));
      sh.getRange(f.row, 10, 1, 1).setValues([txt([p.likes])]);
      return { seat: seat, likes: p.likes };
    });
  },

  login: function (b) {
    var pwd = props_().getProperty('TEACHER_PASSWORD');
    if (!pwd || String(b.password || '') !== pwd) throw new Error('密碼不正確');
    var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    CacheService.getScriptCache().put('t_' + token, '1', 21600); // 6 小時有效
    return { token: token };
  },

  logout: function (b) {
    if (b.token) CacheService.getScriptCache().remove('t_' + b.token);
    return { ok: true };
  },

  // 教師：完整姓名、含已隱藏的全部心得
  admin: function (b) {
    requireTeacher_(b);
    var names = nameMap_(false);
    return {
      roster: readRoster_(),
      posts: readPosts_().sort(byNewest_).map(function (p) { return withName_(p, names); })
    };
  },

  hide: function (b) {
    requireTeacher_(b);
    var seat = normSeat_(b.seat);
    return withLock_(function () {
      var sh = sheet_('貼文');
      var f = findPostRow_(sh, seat);
      if (!f) throw new Error('找不到這則心得');
      sh.getRange(f.row, 11, 1, 1).setValues([txt([b.hidden ? 'true' : 'false'])]);
      return { seat: seat, hidden: !!b.hidden };
    });
  },

  'delete': function (b) {
    requireTeacher_(b);
    var seat = normSeat_(b.seat);
    return withLock_(function () {
      var sh = sheet_('貼文');
      var f = findPostRow_(sh, seat);
      if (!f) throw new Error('找不到這則心得');
      sh.deleteRow(f.row);
      return { ok: true };
    });
  },

  reset: function (b) {
    requireTeacher_(b);
    return withLock_(function () {
      var sh = sheet_('貼文');
      sh.clearContents();
      sh.appendRow(POST_HEADERS);
      return { ok: true };
    });
  },

  'export': function (b) {
    requireTeacher_(b);
    var roster = readRoster_(), posts = {};
    readPosts_().forEach(function (p) { posts[p.seat] = p; });
    var fmt = function (iso) { return iso ? Utilities.formatDate(new Date(iso), 'Asia/Taipei', 'yyyy/MM/dd HH:mm') : ''; };
    var rows = [['座號', '姓名', '是否繳交', '一句話總結', '活動環節標籤', '跨文化視角標籤', 'What', 'And',
      'So What-最大的快樂', 'So What-最大的學習', 'So What-挫折與克服', '按讚數', '前台狀態', '發表時間']];
    roster.forEach(function (s) {
      var p = posts[s.seat];
      if (!p) { rows.push([s.seat, s.name, '否', '', '', '', '', '', '', '', '', '', '', '']); return; }
      rows.push([s.seat, s.name, '是', p.title, p.segs.join('、'), p.cults.join('、'), p.what, p.and,
        p.joy, p.learn, p.frus, p.likes, p.hidden ? '隱藏' : '公開', fmt(p.createdAt)]);
    });
    var csv = rows.map(function (r) {
      return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\r\n');
    return { csv: csv };
  }
};
