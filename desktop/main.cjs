const { app, BrowserWindow } = require('electron');
const path = require('path');
const http = require('http');
const fs = require('fs');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};

// Minimal static file server rooted at the packaged `public` folder.
// The Expo web export's index.html references assets with absolute paths
// (e.g. /_expo/static/...), so loading it via file:// would break; serving
// over http makes those paths resolve correctly.
function createStaticServer(root) {
  const rootDir = path.resolve(root);
  return http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      res.end('Method not allowed');
      return;
    }

    let urlPath;
    try {
      urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    } catch {
      res.writeHead(400);
      res.end('Bad request');
      return;
    }
    if (urlPath.includes('\0')) {
      res.writeHead(400);
      res.end('Bad request');
      return;
    }
    if (urlPath.endsWith('/')) urlPath += 'index.html';

    // Resolve inside root and refuse anything that escapes it (e.g. "/../secret"
    // or an encoded traversal), so the local server can only ever serve the web export.
    const filePath = path.resolve(rootDir, urlPath.replace(/^\/+/, ''));
    const relative = path.relative(rootDir, filePath);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.end(data);
    });
  });
}

function createWindow(port) {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    // Start hidden so the user never sees a white flash while the local
    // server is still warming up or the page is parsing.
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  // Remove the default menu bar (File / Edit / View / ...) on Windows & Linux.
  win.removeMenu();

  win.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('Desktop window failed to load:', errorCode, errorDescription);
  });

  win.webContents.on('did-finish-load', () => {
    win.show();
    win.focus();
  });

  win.loadURL(`http://127.0.0.1:${port}/`);
}

app.whenReady().then(async () => {
  const root = path.join(__dirname, 'public');
  const server = createStaticServer(root);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    // Bind to loopback on an ephemeral port: never expose the export to the LAN,
    // and never fail to start because another process already owns a fixed port.
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  createWindow(port);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
