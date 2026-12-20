const {app,BrowserWindow, ipcMain, dialog, Menu} = require("electron");
const path = require("node:path");
const fs= require("node:fs/promises");
let forceClose = false;

function createWindow(){
forceClose = false;
const win = new BrowserWindow({
  width:900,
  height:600,
  titleBarStyle: "hidden",
  titleBarOverlay:{color:"#e5e7eb",symbolColor:"#111827",height:40},
  webPreferences:{
    preload: path.join(__dirname, "preload.js")
  }
});
win.on("close", (event) => {
  if (forceClose) return;
  event.preventDefault();
  win.webContents.send("app:before-close");
});
win.loadFile(path.join(__dirname,"..","dist","index.html"));
}

ipcMain.handle("dialog:unsaved", async (event, name) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const { response } = await dialog.showMessageBox(win, {
    type: "warning",
    title: "Memorandrum",
    message: `Do you want to save changes to ${name}?`,
    buttons: ["Save", "Don't Save", "Cancel"],
    defaultId: 0,
    cancelId: 2,
  });
  return ["save", "discard", "cancel"][response];
});

ipcMain.on("app:close-now", (event) => {
  forceClose = true;
  BrowserWindow.fromWebContents(event.sender).close();
});
ipcMain.handle("file:create", async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const {canceled, filePath} = await dialog.showSaveDialog(win,{
    title:" Create new File",
    defaultPath: "untitled.txt",
    filters: [{name: "Text Files", extensions:["txt"]}]
  });
  if(canceled) return null;
  await fs.writeFile(filePath, "","utf-8");
  return filePath;
});
ipcMain.handle("file:save", async (event,{filePath,content})=>{
  await fs.writeFile(filePath,content,"utf-8");
  return true;
});
ipcMain.handle("file:save-as", async (event, content) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const {canceled, filePath} = await dialog.showSaveDialog(win, {
    title: "Save as",
    defaultPath: "untitled.txt",
    filters: [{name:"Text Files", extensions: ["txt"]}],
  });
  if(canceled) return null;
  await fs.writeFile(filePath, content, "utf-8");
  return filePath;
});
ipcMain.handle("file:open", async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const {canceled, filePaths} = await dialog.showOpenDialog(win, {
    title: "Open file",
    properties: ["openFile"],
    filters: [{name:"Text Files", extensions: ["txt"]}],
  });
  if(canceled) return null;

  const filePath = filePaths[0];
  const content = await fs.readFile(filePath, "utf-8");
  return {filePath, content};
});
const sessionFile = () => path.join(app.getPath("userData"), "session.json");

ipcMain.handle("session:save", async (event, session) => {
  await fs.writeFile(sessionFile(), JSON.stringify(session), "utf-8");
});

ipcMain.handle("session:load", async () => {
  let session;
  try {
    session = JSON.parse(await fs.readFile(sessionFile(), "utf-8"));
  } catch {
    return { tabs: [], activeIndex: -1 };
  }

  const tabs = [];
  for (const filePath of session.filePaths ?? []) {
    try {
      tabs.push({ filePath, content: await fs.readFile(filePath, "utf-8") });
    } catch {
      // the file was deleted or moved, so skip it
    }
  }

  const activeIndex = tabs.findIndex((tab) => tab.filePath === session.activePath);
  return { tabs, activeIndex: activeIndex !== -1 ? activeIndex : tabs.length - 1 };
});
ipcMain.handle("file:rename",async (event, {oldPath, newName}) => {
  const name = newName.trim();
  if(!name || /[<>:"/\\|?*]/.test(name)){
    return {error: "Invalid file name"}
  }
  const newPath = path.join(path.dirname(oldPath), name);
  const sameFile = newPath.toLowerCase() === oldPath.toLowerCase();
  if(!sameFile){
    try{
      await fs.access(newPath);
      return {error: "A file with that name already exists"}
    } catch{}
  }
  try {
    await fs.rename(oldPath,newPath);
    return {filePath: newPath}
  }catch(error){
    return {error:error.message}
  }
});
const EDIT_COMMANDS = ["undo", "redo", "cut", "copy", "paste", "selectAll"];

ipcMain.on("edit:command", (event, command) => {
  if (EDIT_COMMANDS.includes(command)) event.sender[command]();
});

ipcMain.on("view:command", (event, command) => {
  const contents = event.sender;
  if (command === "zoom-in") contents.setZoomLevel(contents.getZoomLevel() + 0.5);
  if (command === "zoom-out") contents.setZoomLevel(contents.getZoomLevel() - 0.5);
  if (command === "zoom-reset") contents.setZoomLevel(0);
  if (command === "devtools") event.sender.toggleDevTools();
});

const DEFAULT_SETTINGS = { wordWrap: true, fontSize: 15 };
const settingsFile = () => path.join(app.getPath("userData"), "settings.json");

function cleanSettings(raw) {
  const settings = { ...DEFAULT_SETTINGS };
  if (typeof raw?.wordWrap === "boolean") settings.wordWrap = raw.wordWrap;
  if (Number.isFinite(raw?.fontSize)) {
    settings.fontSize = Math.min(40, Math.max(8, Math.round(raw.fontSize)));
  }
  return settings;
}

ipcMain.handle("settings:load", async () => {
  try {
    return cleanSettings(JSON.parse(await fs.readFile(settingsFile(), "utf-8")));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
});

ipcMain.handle("settings:save", async (event, settings) => {
  await fs.writeFile(settingsFile(), JSON.stringify(cleanSettings(settings)), "utf-8");
});
function sendMenuAction(action) {
  return (menuItem, browserWindow) => {
    if (browserWindow) browserWindow.webContents.send("menu:action", action);
  };
}

function buildMenu() {
  const template = [
    {
      label: "File",
      submenu: [
        { label: "New Tab", accelerator: "CmdOrCtrl+N", click: sendMenuAction("new-tab") },
        { label: "Open...", accelerator: "CmdOrCtrl+O", click: sendMenuAction("open") },
        { type: "separator" },
        { label: "Save", accelerator: "CmdOrCtrl+S", click: sendMenuAction("save") },
        { label: "Save As...", accelerator: "CmdOrCtrl+Shift+S", click: sendMenuAction("save-as") },
        { label: "Rename...", click: sendMenuAction("rename") },
        { type: "separator" },
        { label: "Close Tab", accelerator: "CmdOrCtrl+W", click: sendMenuAction("close-tab") },
        { role: "quit" },
      ],
    },
    { role: "editMenu" },
        {
      label: "View",
      submenu: [
        { label: "Word Wrap", accelerator: "Alt+Z", click: sendMenuAction("toggle-wrap") },
        { type: "separator" },
        { label: "Larger Font", accelerator: "CmdOrCtrl+Plus", click: sendMenuAction("font-larger") },
        { label: "Larger Font (no Shift)", accelerator: "CmdOrCtrl+=", visible: false, click: sendMenuAction("font-larger") },
        { label: "Smaller Font", accelerator: "CmdOrCtrl+-", click: sendMenuAction("font-smaller") },
        { label: "Default Font Size", accelerator: "CmdOrCtrl+0", click: sendMenuAction("font-reset") },
        { type: "separator" },
        { role: "toggleDevTools" },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  buildMenu();
  createWindow();
});

app.on("window-all-closed",() => {
  if(process.platform !== "darwin") app.quit();
})