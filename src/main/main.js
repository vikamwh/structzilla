const { app, BrowserWindow, dialog, Menu, ipcMain, nativeTheme, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const Store = require('electron-store');

// Mitigations for some Linux environments missing valid XDG mime cache
try {
  if (!process.env.XDG_DATA_DIRS || process.env.XDG_DATA_DIRS.trim() === '') {
    process.env.XDG_DATA_DIRS = '/usr/local/share:/usr/share';
  }
} catch (_) {
  // ignore
}

// Reduce Chromium/Electron console verbosity and disable noisy logging
try {
  app.commandLine.appendSwitch('log-level', '3'); // warnings and errors
  app.commandLine.appendSwitch('disable-logging');
  app.commandLine.appendSwitch('noerrdialogs');
} catch (_) {
  // ignore
}

const store = new Store({
  name: 'structzilla',
  defaults: {
    settings: {
      theme: 'system',
      historySize: 10
    },
    recentFiles: []
  }
});

/** @type {BrowserWindow | null} */
let mainWindow = null;

function getThemeFromSettings() {
  const theme = store.get('settings.theme');
  if (theme === 'dark') return 'dark';
  if (theme === 'light') return 'light';
  return 'system';
}

function applyNativeTheme() {
  const t = getThemeFromSettings();
  if (t === 'system') {
    nativeTheme.themeSource = 'system';
  } else {
    nativeTheme.themeSource = t;
  }
}

function createWindow() {
  applyNativeTheme();
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'Structzilla',
    icon: getAppIcon(),
    webPreferences: {
      preload: path.join(__dirname, '../preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  buildMenu();
}

function addToRecentFiles(filePath) {
  let recent = store.get('recentFiles');
  const max = store.get('settings.historySize') || 10;
  recent = [filePath, ...recent.filter((f) => f !== filePath)].slice(0, max);
  store.set('recentFiles', recent);
  buildMenu();
}

function buildMenu() {
  const recent = store.get('recentFiles');
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Open...',
          accelerator: 'Ctrl+O',
          click: async () => {
            if (!mainWindow) return;
            const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
              properties: ['openFile', 'multiSelections'],
              filters: [
                { name: 'Data', extensions: ['json', 'yaml', 'yml'] },
                { name: 'All Files', extensions: ['*'] }
              ]
            });
            if (!canceled && filePaths?.length) {
              for (const f of filePaths) addToRecentFiles(f);
              mainWindow.webContents.send('open-files', filePaths);
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Recent Files',
          submenu: recent.length
            ? recent.map((f) => ({
                label: f,
                click: () => {
                  if (!mainWindow) return;
                  addToRecentFiles(f); // move to top as "last used"
                  mainWindow.webContents.send('open-files', [f]);
                }
              }))
            : [{ label: 'No Recent Files', enabled: false }]
        },
        { type: 'separator' },
        { role: 'close' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Reload UI',
          accelerator: 'Ctrl+R',
          click: () => { if (mainWindow) mainWindow.webContents.send('view-reload'); }
        },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Settings',
      submenu: [
        {
          label: 'Preferences...',
          accelerator: 'Ctrl+,',
          click: () => mainWindow && mainWindow.webContents.send('open-settings')
        },
        {
          label: 'Theme: System',
          type: 'radio',
          checked: getThemeFromSettings() === 'system',
          click: () => {
            store.set('settings.theme', 'system');
            applyNativeTheme();
            mainWindow && mainWindow.webContents.send('theme-changed', 'system');
            buildMenu();
          }
        },
        {
          label: 'Theme: Light',
          type: 'radio',
          checked: getThemeFromSettings() === 'light',
          click: () => {
            store.set('settings.theme', 'light');
            applyNativeTheme();
            mainWindow && mainWindow.webContents.send('theme-changed', 'light');
            buildMenu();
          }
        },
        {
          label: 'Theme: Dark',
          type: 'radio',
          checked: getThemeFromSettings() === 'dark',
          click: () => {
            store.set('settings.theme', 'dark');
            applyNativeTheme();
            mainWindow && mainWindow.webContents.send('theme-changed', 'dark');
            buildMenu();
          }
        }
      ]
    },
    {
      role: 'help',
      submenu: [
        {
          label: 'About',
          click: () => mainWindow && mainWindow.webContents.send('open-about')
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function getAppIcon() {
  try {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256' viewBox='0 0 256 256'>
  <defs>
    <linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
      <stop offset='0%' stop-color='#4f8cff'/>
      <stop offset='100%' stop-color='#1a73e8'/>
    </linearGradient>
  </defs>
  <rect x='0' y='0' width='256' height='256' rx='28' fill='url(#g)'/>
  <g fill='none' stroke='#ffffff' stroke-width='12' stroke-linecap='round' stroke-linejoin='round'>
    <rect x='48' y='48' width='160' height='160' rx='14'/>
    <path d='M80 96h96M80 128h96M80 160h64'/>
  </g>
  <circle cx='64' cy='64' r='8' fill='#ffffff'/>
  <circle cx='88' cy='64' r='8' fill='#ffffff'/>
</svg>`;
    const dataUrl = 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64');
    return nativeImage.createFromDataURL(dataUrl);
  } catch {
    return undefined;
  }
}

ipcMain.handle('read-file', async (_evt, filePath) => {
  const content = await fs.promises.readFile(filePath, 'utf8');
  return content;
});

ipcMain.handle('write-file', async (_evt, filePath, content) => {
  await fs.promises.writeFile(filePath, content, 'utf8');
  addToRecentFiles(filePath);
  return true;
});

ipcMain.handle('show-save-dialog', async (_evt, suggestedPath) => {
  if (!mainWindow) return null;
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    defaultPath: suggestedPath,
    filters: [
      { name: 'Data', extensions: ['json', 'yaml', 'yml'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });
  if (canceled) return null;
  return filePath;
});

ipcMain.handle('show-open-dialog', async () => {
  if (!mainWindow) return [];
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Data', extensions: ['json', 'yaml', 'yml'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });
  if (canceled || !filePaths?.length) return [];
  for (const f of filePaths) addToRecentFiles(f);
  return filePaths;
});

ipcMain.handle('get-settings', () => store.get('settings'));
ipcMain.handle('set-settings', (_evt, settings) => {
  store.set('settings', settings);
  applyNativeTheme();
  return store.get('settings');
});

ipcMain.handle('get-recent-files', () => store.get('recentFiles'));
ipcMain.handle('clear-recent-files', () => {
  store.set('recentFiles', []);
  buildMenu();
});

ipcMain.handle('get-version', () => app.getVersion());

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});
