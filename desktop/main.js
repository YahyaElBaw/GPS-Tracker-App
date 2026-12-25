const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const { spawn } = require('node:child_process');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};

let mainWindow = null;
let staticServer = null;

function resolveRendererDir() {
  const packaged = path.join(__dirname, 'renderer');
  if (fs.existsSync(packaged)) return packaged;
  return path.resolve(__dirname, '../frontend/dist');
}

function startLocalStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || '/').split('?')[0];
      let filePath = path.join(rootDir, cleanPath === '/' ? 'index.html' : cleanPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(rootDir, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    icon: path.join(__dirname, 'build/icon.png'),
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#111528',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', false);
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const targetUrl = process.env.DESKTOP_URL;
  if (targetUrl) {
    await mainWindow.loadURL(targetUrl);
  } else {
    const rendererDir = resolveRendererDir();
    const started = await startLocalStaticServer(rendererDir);
    staticServer = started.server;
    await mainWindow.loadURL(started.url);
  }
}

ipcMain.on('window:minimize', () => mainWindow?.minimize());
ipcMain.on('window:maximize-toggle', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('window:close', () => mainWindow?.close());
ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() ?? false);
ipcMain.handle('app:get-version', () => app.getVersion());

function compareSemver(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { headers: { 'User-Agent': 'AutoTrack-Desktop', Accept: 'application/vnd.github+json' } },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          fetchJson(res.headers.location).then(resolve, reject);
          return;
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        let body = '';
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      },
    );
    req.on('error', reject);
  });
}

function downloadFileWithProgress(url, destPath, onProgress, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) {
      reject(new Error('Too many redirects'));
      return;
    }
    const req = https.get(
      url,
      { headers: { 'User-Agent': 'AutoTrack-Desktop' } },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          downloadFileWithProgress(res.headers.location, destPath, onProgress, redirects + 1).then(resolve, reject);
          return;
        }
        if (res.statusCode !== 200) {
          reject(new Error(`Download failed with HTTP ${res.statusCode}`));
          return;
        }
        const total = parseInt(res.headers['content-length'] || '0', 10);
        let downloaded = 0;
        const file = fs.createWriteStream(destPath);
        res.on('data', (chunk) => {
          downloaded += chunk.length;
          if (total > 0) {
            onProgress(Math.min(100, Math.round((downloaded / total) * 100)));
          }
        });
        res.pipe(file);
        file.on('finish', () => {
          file.close(() => resolve(destPath));
        });
        file.on('error', (err) => {
          fs.unlink(destPath, () => {});
          reject(err);
        });
      },
    );
    req.on('error', reject);
  });
}

ipcMain.handle('app:check-update', async () => {
  const currentVersion = app.getVersion();
  const data = await fetchJson('https://api.github.com/repos/YahyaElBaw/GPS-Tracker-App/releases/latest');
  const latestVersion = String(data?.tag_name || '').replace(/^v/i, '') || currentVersion;
  const updateAvailable = compareSemver(latestVersion, currentVersion) > 0;
  const assets = Array.isArray(data?.assets) ? data.assets : [];
  const exeAsset = assets.find((a) => typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.exe'));
  return {
    updateAvailable,
    currentVersion,
    latestVersion,
    downloadUrl: exeAsset?.browser_download_url || '',
    releaseUrl: data?.html_url || '',
  };
});

ipcMain.handle('app:download-and-install-update', async (_event, downloadUrl) => {
  if (
    typeof downloadUrl !== 'string' ||
    !/^https:\/\/(github\.com|objects\.githubusercontent\.com|release-assets\.githubusercontent\.com)\//i.test(downloadUrl)
  ) {
    throw new Error('URL de mise à jour invalide');
  }
  const destPath = path.join(app.getPath('temp'), 'AutoTrack-Update-Setup.exe');
  await downloadFileWithProgress(downloadUrl, destPath, (pct) => {
    mainWindow?.webContents.send('app:update-progress', pct);
  });

  const exePath = app.getPath('exe');
  const batPath = path.join(app.getPath('temp'), 'AutoTrack-Apply-Update.bat');
  const batContent = [
    '@echo off',
    'timeout /t 2 /nobreak > nul',
    `"${destPath}" /S`,
    `start "" "${exePath}"`,
    `del "%~f0"`,
  ].join('\r\n');
  fs.writeFileSync(batPath, batContent, 'utf8');

  const child = spawn('cmd.exe', ['/c', batPath], {
    detached: true,
    windowsHide: true,
    stdio: 'ignore',
  });
  child.unref();

  setTimeout(() => {
    app.quit();
  }, 400);
  return { started: true };
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
