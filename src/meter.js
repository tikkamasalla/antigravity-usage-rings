// Loaded by Antigravity's main process. Adds page.js to Antigravity's own window, never to sites opened in its browser.
if (!globalThis.__agyUsageMeter) {
  globalThis.__agyUsageMeter = true;
  const { app, webContents } = require('electron'), fs = require('fs'), path = require('path');
  const auth = process.mainModule.require('./authBootstrap.js');
  const inject = wc => {
    try {
      const u = new URL(wc.getURL());
      if (wc.getType() === 'webview' || u.hostname !== '127.0.0.1' || Number(u.port) !== Number(auth.getActiveLsPort())) return;
      wc.executeJavaScript(fs.readFileSync(path.join(__dirname, 'page.js'), 'utf8') + ';0').catch(() => {});
    } catch {}
  };
  const watch = wc => { wc.on('dom-ready', () => inject(wc)); inject(wc); };
  app.on('web-contents-created', (_, wc) => watch(wc));
  webContents.getAllWebContents().forEach(watch);
  // An app update replaces the changed file. watch.ps1 runs for 3 minutes after the app closes and puts the rings back.
  app.on('quit', () => {
    try {
      const script = path.join(__dirname, 'watch.ps1');
      if (fs.existsSync(script)) require('child_process').spawn('conhost.exe', ['--headless', 'powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Exe', process.execPath],
        { stdio: 'ignore', windowsHide: true, detached: true, cwd: require('os').tmpdir() }).unref();
    } catch {}
  });
}
