const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    frame: false, // 去掉顶部窗口（无边框）
    icon: path.join(__dirname, '../public/icon.ico'), // 设置窗口图标
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false
    }
  });

  if (!app.isPackaged) {
    // 开发环境：加载本地开发服务器
    win.loadURL('http://localhost:5173');
    win.webContents.openDevTools();
  } else {
    // 生产环境：使用 app.getAppPath() 获取正确的应用路径
    // electron-packager 打包后，app.getAppPath() 返回 resources/app 目录
    const distPath = path.join(app.getAppPath(), 'dist', 'index.html');
    win.loadFile(distPath);
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
