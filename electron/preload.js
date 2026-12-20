const {contextBridge, ipcRenderer} = require("electron");
contextBridge.exposeInMainWorld("api",{
  createFile: () => ipcRenderer.invoke("file:create"),
  saveFile: (filePath,content) => ipcRenderer.invoke("file:save",{filePath,content}),
  openFile: ()=> ipcRenderer.invoke("file:open"),
  saveSession: (session)=>ipcRenderer.invoke("session:save",session),
  loadSession: () =>ipcRenderer.invoke("session:load"),
  renameFile: (oldPath,newName) => ipcRenderer.invoke("file:rename", {oldPath, newName}),
  saveFileAs: (content) => ipcRenderer.invoke("file:save-as",content),
  onMenuAction: (callback) => {
    const listener = (event, action) => callback(action);
    ipcRenderer.on("menu:action", listener);
    return () => ipcRenderer.removeListener("menu:action", listener)
  },
  editCommand: (command) => ipcRenderer.send("edit:command",command),
  viewCommand: (command) => ipcRenderer.send("view:command",command),
  askSave: (name) => ipcRenderer.invoke("dialog:unsaved", name),
  loadSettings: () => ipcRenderer.invoke("settings:load"),
  saveSettings: (settings) => ipcRenderer.invoke("settings:save", settings),
  closeNow: () => ipcRenderer.send("app:close-now"),
  onBeforeClose: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("app:before-close", listener);
    return () => ipcRenderer.removeListener("app:before-close", listener);
  },
})