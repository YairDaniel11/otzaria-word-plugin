const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '../src/js/app.js'), 'utf8');

function editor({ platform = 'android', saveAsMode = 'document-copy', commit, uploadStatus = 204, failure } = {}) {
  const calls = [];
  const notices = [];
  const uploads = [];
  let uploadedSize = 0;
  const document = {
    documentElement: { style: { setProperty() {} } },
    addEventListener() {},
    getElementById(id) { return id === 'doc-title' ? { value: 'חידושי תורה' } : null; },
    createElement(tag) {
      assert.notEqual(tag, 'a', 'exports must wait for host saving, never click a download link');
      return { querySelectorAll: () => [], childNodes: [{ nodeType: 3, textContent: 'שלום עולם' }] };
    },
  };
  const context = vm.createContext({
    document, window: { addEventListener() {} }, localStorage: { getItem: () => null },
    Blob, TextEncoder, Uint8Array, Uint32Array, DataView, URL,
    setTimeout, clearTimeout, setInterval, clearInterval,
    Otzaria: { async call(method, args) {
      calls.push({ method, args });
      if (failure?.method === method) return { success: false, error: { code: failure.code } };
      let data;
      if (method === 'app.getInfo') data = { platform };
      else if (method === 'fs.beginBinaryWrite') data = { writeToken: 'write-1', uploadUrl: 'http://127.0.0.1:1234/w/1', maxBytes: 1000000, saveAsMode };
      else if (method === 'fs.commitUserFileWrite') data = commit ? await commit(args) : { cancelled: false, name: args.suggestedName, size: uploadedSize };
      else if (method === 'fs.abortBinaryWrite') data = true;
      else throw new Error(`Unexpected method ${method}`);
      return { success: true, data };
    } },
    async fetch(url, options) {
      uploads.push({ url, options });
      uploadedSize = options.body.size;
      return { ok: uploadStatus >= 200 && uploadStatus < 300, status: uploadStatus };
    },
  });
  vm.runInContext(source, context);
  context.notify = message => notices.push(message);
  context._getDocHTML = () => '<p>שלום עולם</p>';
  context._getDocText = () => 'שלום עולם';
  context._htmlToOoxml = () => '<w:p><w:r><w:t>שלום עולם</w:t></w:r></w:p>';
  return { context, calls, notices, uploads };
}

test('DOCX waits for host completion and reports the actual saved name', async () => {
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const app = editor({ commit: () => pending });
  const exporting = app.context.exportDocx();
  await new Promise(setImmediate);
  assert.ok(app.calls.some(call => call.method === 'fs.commitUserFileWrite'));
  assert.ok(!app.notices.some(message => message.includes('נשמר')));
  const blob = app.uploads[0].options.body;
  assert.equal(app.uploads[0].options.method, 'PUT');
  assert.equal(blob.type, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  assert.ok(Buffer.from(await blob.arrayBuffer()).includes(Buffer.from('שלום עולם')));
  finish({ cancelled: false, name: 'עותק (2).docx', size: blob.size });
  assert.equal(await exporting, true);
  assert.deepEqual(app.notices.filter(message => message.includes('נשמר')), ['✓ עותק (2).docx נשמר']);
});

test('Otzaria TXT exports Hebrew through the same acknowledged byte transfer', async () => {
  const app = editor();
  assert.equal(await app.context.exportOtzaria(), true);
  assert.equal(await app.uploads[0].options.body.text(), '<h1>חידושי תורה</h1>\nשלום עולם');
  const request = app.calls.find(call => call.method === 'fs.commitUserFileWrite');
  assert.equal(request.args.extension, 'txt');
});

for (const format of ['html', 'txt', 'docx']) {
  test(`Save As ${format} does not report success after cancellation`, async () => {
    const app = editor({ commit: () => ({ cancelled: true }) });
    let save;
    app.context.makeDlg = () => ({
      querySelector(selector) {
        if (selector === '#sas-name') return { value: 'שם חדש', focus() {} };
        if (selector.startsWith('input')) return { value: format };
        return {};
      },
      remove() {},
    });
    app.context.addDlgBtn = (_, label, action) => { if (label === 'שמור') save = action; };
    app.context.schedSave = () => {};
    app.context.saveDocAs();
    assert.equal(await save(), false);
    assert.equal(app.uploads.length, 1);
    assert.ok(app.notices.includes('שמירת הקובץ בוטלה'));
    assert.ok(!app.notices.some(message => message.includes('נשמר')));
  });
}

test('upload failure aborts the ticket and never opens the save dialog', async () => {
  const app = editor({ uploadStatus: 413 });
  assert.equal(await app.context.exportDocx(), false);
  assert.ok(!app.calls.some(call => call.method === 'fs.commitUserFileWrite'));
  assert.equal(app.calls.at(-1).method, 'fs.abortBinaryWrite');
  assert.ok(!app.notices.some(message => message.includes('נשמר')));
});

for (const method of ['fs.beginBinaryWrite', 'fs.commitUserFileWrite']) {
  test(`permission denial from ${method} preserves the editor and reports no success`, async () => {
    const app = editor({ failure: { method, code: 'error.permission_denied' } });
    assert.equal(await app.context.exportDocx(), false);
    assert.ok(app.notices.some(message => message.includes('לא אושרה')));
    assert.ok(!app.notices.some(message => message.includes('נשמר')));
    assert.equal(app.context._getDocHTML(), '<p>שלום עולם</p>');
    if (method === 'fs.commitUserFileWrite') assert.equal(app.calls.at(-1).method, 'fs.abortBinaryWrite');
  });
}

test('Android with an old host aborts before upload and asks for the host update', async () => {
  const app = editor({ saveAsMode: null });
  assert.equal(await app.context.exportDocx(), false);
  assert.equal(app.uploads.length, 0);
  assert.equal(app.calls.at(-1).method, 'fs.abortBinaryWrite');
  assert.ok(app.notices.some(message => message.includes('עדכן')));
});

test('Windows hosts with the original binary API remain supported', async () => {
  const app = editor({ platform: 'windows', saveAsMode: null });
  assert.equal(await app.context.exportDocx(), true);
  assert.ok(app.notices.some(message => message.includes('נשמר')));
});

test('duplicate export clicks do not create overlapping uploads', async () => {
  let finish;
  const app = editor({ commit: () => new Promise(resolve => { finish = resolve; }) });
  const first = app.context.exportDocx();
  await new Promise(setImmediate);
  assert.equal(await app.context.exportOtzaria(), false);
  assert.equal(app.uploads.length, 1);
  finish({ cancelled: true });
  assert.equal(await first, false);
});

test('provider failure and malformed success cannot produce a saved notification', async () => {
  for (const commit of [
    () => { throw new Error('provider failed'); },
    () => ({ cancelled: false }),
    () => ({ cancelled: false, name: 'x.docx', size: 0 }),
  ]) {
    const app = editor({ commit });
    assert.equal(await app.context.exportDocx(), false);
    assert.ok(!app.notices.some(message => message.includes('נשמר')));
  }
});

test('empty TXT is explained before starting an upload the host cannot accept', async () => {
  const app = editor();
  assert.equal(await app.context._dlBlob('', 'text/plain;charset=utf-8', 'ריק.txt'), false);
  assert.equal(app.calls.length, 0);
  assert.equal(app.uploads.length, 0);
  assert.ok(app.notices.some(message => message.includes('המסמך ריק')));
});
