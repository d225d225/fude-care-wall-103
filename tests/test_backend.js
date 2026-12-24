// 測試 apps_script/Code.gs：node tests/test_backend.js
'use strict';
const path = require('path');
const assert = require('assert');
const { createGas } = require('./gas_mock');

const gas = createGas();
gas.load(path.join(__dirname, '..', 'apps_script', 'Code.gs'));
let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log('✔ ' + name); };

ok('setup 前呼叫會提示老師先設定', () => {
  assert.match(gas.get({ action: 'state' }).error, /setup/);
});
ok('沒有本機設定時 setup 會報錯', () => {
  assert.throws(() => gas.ctx.setup(), /LOCAL_SETUP/);
});

gas.ctx.LOCAL_SETUP = {
  teacherPassword: 'pw123',
  students: [{ seat: '01', name: '王品閎' }, { seat: '02', name: '吳承叡' }, { seat: '03', name: '林佑翰' }, { seat: '04', name: '李心妍' }],
};
gas.ctx.setup();
gas.ctx.setup(); // 重複執行不會重複寫入名單

const KEY_A = 'aaaaaaaaaaaaaaaa', KEY_B = 'bbbbbbbbbbbbbbbb';
const form = (seat, over) => Object.assign({
  action: 'post', seat, title: '一句話', segs: ['共拍氣球', '不存在的環節'], cults: ['看見冰山下'],
  what: 'w', and: 'a', joy: 'j', learn: 'l', frus: 'f', editKey: KEY_A,
}, over || {});

ok('名字遮罩：3 字、2 字、已遮罩不變', () => {
  assert.strictEqual(gas.ctx.maskName_('王品閎'), '王＊閎');
  assert.strictEqual(gas.ctx.maskName_('林方'), '林＊');
  assert.strictEqual(gas.ctx.maskName_('王＊閎'), '王＊閎');
});
ok('公開 state 只有遮罩姓名，沒有完整姓名', () => {
  const s = gas.get({ action: 'state' });
  assert.deepStrictEqual(s.roster.map(x => x.name), ['王＊閎', '吳＊叡', '林＊翰', '李＊妍']);
  assert.deepStrictEqual(s.posts, []);
  assert.ok(!JSON.stringify(s).includes('王品閎'));
});
ok('發表心得：不合法的標籤被過濾，回傳遮罩姓名且不含 editKey', () => {
  const r = gas.post(form('01'));
  assert.strictEqual(r.name, '王＊閎');
  assert.deepStrictEqual(r.segs, ['共拍氣球']);
  assert.ok(!('editKey' in r));
});
ok('一句話總結必填、座號必須存在、裝置識別碼必填', () => {
  assert.match(gas.post(form('02', { title: ' ' })).error, /一句話/);
  assert.match(gas.post(form('99')).error, /座號/);
  assert.match(gas.post(form('02', { editKey: 'x' })).error, /裝置/);
});
ok('state 的公開資料看不到 editKey 與完整姓名', () => {
  const s = gas.get({ action: 'state' });
  assert.strictEqual(s.posts.length, 1);
  assert.deepStrictEqual(s.postedSeats, ['01']);
  assert.ok(!JSON.stringify(s).includes(KEY_A));
  assert.ok(!JSON.stringify(s).includes('王品閎'));
});
ok('同一座號用相同 editKey 可修改，保留按讚與發表時間', () => {
  const before = gas.get({ action: 'state' }).posts[0];
  gas.post({ action: 'like', seat: '01', on: true });
  const r = gas.post(form('01', { title: '改過了' }));
  assert.strictEqual(r.title, '改過了');
  assert.strictEqual(r.likes, 1);
  assert.strictEqual(r.createdAt, before.createdAt);
  assert.strictEqual(gas.get({ action: 'state' }).posts.length, 1);
});
ok('其他裝置（不同 editKey）不能覆蓋別人的心得', () => {
  assert.match(gas.post(form('01', { editKey: KEY_B, title: '惡搞' })).error, /另一台裝置/);
  assert.strictEqual(gas.get({ action: 'state' }).posts[0].title, '改過了');
});
ok('按讚與取消讚，不會小於 0', () => {
  assert.strictEqual(gas.post({ action: 'like', seat: '01', on: true }).likes, 2);
  assert.strictEqual(gas.post({ action: 'like', seat: '01', on: false }).likes, 1);
  assert.strictEqual(gas.post({ action: 'like', seat: '01', on: false }).likes, 0);
  assert.strictEqual(gas.post({ action: 'like', seat: '01', on: false }).likes, 0);
  assert.match(gas.post({ action: 'like', seat: '04', on: true }).error, /找不到/);
});

let token = '';
ok('教師密碼錯誤會被拒絕，正確可登入', () => {
  assert.match(gas.post({ action: 'login', password: 'bad' }).error, /密碼/);
  token = gas.post({ action: 'login', password: 'pw123' }).token;
  assert.ok(token.length >= 32);
});
ok('未登入不能使用教師功能', () => {
  ['admin', 'hide', 'delete', 'reset', 'export'].forEach(a =>
    assert.match(gas.post({ action: a, seat: '01' }).error, /請先登入/));
});
ok('教師 admin 可看完整姓名與已隱藏心得', () => {
  gas.post(form('02', { editKey: KEY_B }));
  gas.post({ action: 'hide', token, seat: '02', hidden: true });
  const pub = gas.get({ action: 'state' });
  assert.deepStrictEqual(pub.posts.map(p => p.seat), ['01']);
  assert.deepStrictEqual(pub.postedSeats.sort(), ['01', '02']);
  const adm = gas.post({ action: 'admin', token });
  assert.deepStrictEqual(adm.posts.map(p => p.seat).sort(), ['01', '02']);
  assert.strictEqual(adm.posts.find(p => p.seat === '01').name, '王品閎');
  assert.strictEqual(adm.roster[1].name, '吳承叡');
  gas.post({ action: 'hide', token, seat: '02', hidden: false });
  assert.strictEqual(gas.get({ action: 'state' }).posts.length, 2);
});
ok('匯出 CSV 含完整姓名與全部名單', () => {
  const csv = gas.post({ action: 'export', token }).csv;
  const lines = csv.split('\r\n');
  assert.strictEqual(lines.length, 5);
  assert.ok(lines[1].includes('"王品閎"') && lines[1].includes('"是"'));
  assert.ok(lines[4].includes('"李心妍"') && lines[4].includes('"否"'));
});
ok('刪除後同學可以重新發表', () => {
  gas.post({ action: 'delete', token, seat: '01' });
  assert.deepStrictEqual(gas.get({ action: 'state' }).postedSeats, ['02']);
  assert.ok(!gas.post(form('01', { editKey: KEY_B })).error);
});
ok('清空後貼文歸零但名單還在', () => {
  gas.post({ action: 'reset', token });
  const s = gas.get({ action: 'state' });
  assert.deepStrictEqual([s.posts.length, s.postedSeats.length, s.roster.length], [0, 0, 4]);
  assert.ok(!gas.post(form('03')).error);
});
ok('登出後 token 失效', () => {
  gas.post({ action: 'logout', token });
  assert.match(gas.post({ action: 'admin', token }).error, /請先登入/);
});

console.log(`\n全部 ${passed} 項測試通過 ✅`);
