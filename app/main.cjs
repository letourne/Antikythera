const { app, BrowserWindow, Menu } = require('electron'), path = require('path');
app.setName('Antikythera Mechanism');
if (!app.requestSingleInstanceLock()) app.quit();
else {
  let win; 
  // Windows needs no menu bar. A Mac expects one, and Command-Q lives there
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([
    { role: 'appMenu' }, { label: 'View', submenu: [{ role: 'togglefullscreen' }] }, { role: 'windowMenu' }]) : null);
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    win = new BrowserWindow({ width: 1440, height: 900, minWidth: 1000, minHeight: 660, show: false, backgroundColor: '#14201f', title: 'Antikythera Mechanism', icon: path.join(__dirname, 'icon.png'), webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
    win.once('ready-to-show', () => { win.maximize(); win.show(); });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault());
    const log = process.env.ANTIKYTHERA_CHECK; // self-check used when packaging: writes a status line and a picture, then quits
    if (log) win.webContents.once('did-finish-load', () => setTimeout(async () => { const fs = require('fs'); let r; try { r = await win.webContents.executeJavaScript('JSON.stringify({date:document.querySelector("#date").textContent,gears:Object.keys(window.__app.model.gears).length,T:window.__app.S.T})'); fs.writeFileSync(log + '.png', (await win.webContents.capturePage()).toPNG()); } catch (e) { r = 'ERR ' + e; } fs.writeFileSync(log, r); app.quit(); }, 12000));
    win.loadFile(path.join(__dirname, 'index.html'));
  });
}
