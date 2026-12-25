// Runs with Antigravity's own built-in Node: ELECTRON_RUN_AS_NODE=1 Antigravity.exe tool.js <status|patch|undo|live PID>
// Exit codes: 0 done, 1 error, 3 the app is open so its file is locked.
process.noAsar = true;
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const exe = process.execPath, asar = path.join(path.dirname(exe), 'resources', 'app.asar'), MAIN = 'dist/main.js';
const LINE = "\n;try{require(process.env.LOCALAPPDATA+'/antigravity-usage-rings/meter.js')}catch(e){console.warn('usage rings not loaded',e)}\n";

function read() {
  const b = fs.readFileSync(asar), n = b.readUInt32LE(12);
  return { head: JSON.parse(b.toString('utf8', 16, 16 + n)), data: b.subarray(8 + b.readUInt32LE(4)) };
}
const entry = (head, name) => name.split('/').reduce((d, p) => d?.files?.[p], head);
function get({ head, data }, name) {
  const e = entry(head, name); if (!e || e.unpacked) throw Error(name + ' not found. This Antigravity version is not supported.');
  return data.subarray(Number(e.offset), Number(e.offset) + e.size);
}
function write(file, { head, data }, name, content) {
  const sha = b => crypto.createHash('sha256').update(b).digest('hex'), size = 4194304, blocks = [];
  for (let i = 0; i < content.length; i += size) blocks.push(sha(content.subarray(i, i + size)));
  Object.assign(entry(head, name), { size: content.length, offset: String(data.length), integrity: { algorithm: 'SHA256', hash: sha(content), blockSize: size, blocks } });
  const h = Buffer.from(JSON.stringify(head)), padded = Math.ceil(h.length / 4) * 4, top = Buffer.alloc(16 + padded);
  [4, padded + 8, padded + 4, h.length].forEach((v, i) => top.writeUInt32LE(v, i * 4)); h.copy(top, 16);
  fs.writeFileSync(file, Buffer.concat([top, data, content]));
}
// Electron keeps its security switches in the exe. With the archive check on, a changed app would not start, so leave it alone.
function fuse(i) {
  const b = fs.readFileSync(exe), at = b.indexOf('dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX');
  return at < 0 || i >= b[at + 33] ? null : String.fromCharCode(b[at + 34 + i]);
}
function edit(on) {
  const a = read(), text = get(a, MAIN).toString('utf8'), has = text.includes(LINE);
  if (has === on) return 'already done';
  if (on && fuse(4) !== '0') throw Error('This Antigravity version checks its files for changes, so the rings cannot be added.');
  const next = Buffer.from(on ? text + LINE : text.replace(LINE, '')), tmp = asar + '.rings-tmp', pkg = Buffer.from(get(a, 'package.json'));
  try {
    write(tmp, a, MAIN, next);
    const old = fs.readFileSync(tmp), n = old.readUInt32LE(12), check = { head: JSON.parse(old.toString('utf8', 16, 16 + n)), data: old.subarray(8 + old.readUInt32LE(4)) };
    if (!get(check, MAIN).equals(next) || !get(check, 'package.json').equals(pkg)) throw Error('The changed file did not verify. Nothing was replaced.');
    fs.renameSync(tmp, asar);                                // Windows refuses this while the app is open
  } finally { fs.rmSync(tmp, { force: true }); }
  return 'done';
}
async function live(pid) {
  const url = 'http://127.0.0.1:9229/json/list', list = () => fetch(url, { signal: AbortSignal.timeout(1000) }).then(r => r.json()).catch(() => null);
  if (await list()) throw Error('Port 9229 is in use by another program.');
  process._debugProcess(pid);
  let t; for (let i = 0; i < 40 && !t; i++) { await new Promise(r => setTimeout(r, 250)); t = (await list())?.[0]; }
  if (!t) throw Error('The running app did not answer.');
  const w = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { w.onopen = r; w.onerror = () => j(Error('Could not connect to the running app.')); });
  const file = path.join(__dirname, 'meter.js');
  const expression = `(()=>{if(process.pid!==${pid})return 'wrong process';const q=process.mainModule.require;let o='done';try{q(${JSON.stringify(file)})}catch(e){o=String(e)}setTimeout(()=>q('inspector').close(),300);return o})()`;
  const r = await new Promise(r => { w.onmessage = m => r(JSON.parse(m.data).result?.result?.value); w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true } })); });
  if (r !== 'done') throw Error(r || 'The running app refused the change.');
  return r;
}
(async () => {
  const [cmd, arg] = process.argv.slice(2);
  try {
    if (cmd === 'status') console.log(get(read(), MAIN).includes(LINE) ? 'installed' : 'not installed');
    else if (cmd === 'patch' || cmd === 'undo') console.log(edit(cmd === 'patch'));
    else if (cmd === 'live') console.log(await live(Number(arg)));
    else throw Error('Use: status, patch, undo or live PID');
    process.exit(0);
  } catch (e) { console.log(e.message); process.exit(['EBUSY', 'EPERM', 'EACCES'].includes(e.code) ? 3 : 1); }
})();
