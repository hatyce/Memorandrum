const newFileButton = document.getElementById("new-file");
const openButton = document.getElementById("open-file");
const  saveButton = document.getElementById("save-file");
const tabsBar = document.getElementById("tabs");
const status = document.getElementById("status");
const editor = document.getElementById("editor");
let tabs = [];
let activeIndex = -1;
function fileName(filePath){
  return filePath.split(/[\\/]/).pop();
}
function isDirty(tab){
  return tab.content !== tab.savedContent;
}
function persistSession(){
  window.api.saveSession({
    filePaths: tabs.map((tab) => tab.filePath),
    activePath: tabs[activeIndex]?.filePath ?? null,
  })
}
function renderTabs(){
  tabsBar.innerHTML = "";
  tabs.forEach((tab,index) =>{
    const selectButton = document.createElement("button");
    selectButton.textContent = fileName(tab.filePath) + (isDirty(tab) ? " *" : "");
    selectButton.disabled = index === activeIndex;
    selectButton.addEventListener("click", () => {
      activeIndex = index;
      renderTabs();
      renderEditor();
       persistSession();
    });
    const closeButton = document.createElement("button");
    closeButton.textContent = "x";
    closeButton.addEventListener("click", () => closeTab(index));
    tabsBar.appendChild(selectButton);
    tabsBar.appendChild(closeButton);
  })
}
function renderEditor(){
  const active = tabs[activeIndex];
  if(active){
    editor.disabled = false;
    editor.value = active.content;
    status.textContent ="Editing: "+active.filePath;
  }else{
    editor.disabled = true;
    editor.value = "";
    status.textContent = "No file opened"
  }
}
function openTab(filePath, content){
  const existing = tabs.findIndex((tab) => tab.filePath ===filePath);
  if(existing !== -1){
    activeIndex = existing;
  }else{
    tabs.push({filePath,content,savedContent: content});
    activeIndex = tabs.length -1
  }
  renderTabs();
  renderEditor();
   persistSession();
}
function closeTab(index){
  const tab = tabs[index];
if(isDirty(tab) && !confirm(fileName(tab.filePath) + " has unsaved changes.Close anyway?")){
  return;
}
tabs.splice(index,1);
if(index < activeIndex){
  activeIndex--;
}else if(index === activeIndex){
  activeIndex = Math.min(activeIndex, tabs.length -1)
}
renderTabs();
renderEditor();
 persistSession();
}
editor.addEventListener("input", () => {
  if(activeIndex === -1) return ;
  tabs[activeIndex].content = editor.value;
  renderTabs();
});
newFileButton.addEventListener("click", async () => {
  const filePath = await window.api.createFile();
  if(filePath) openTab(filePath, "");
});
openButton.addEventListener("click", async () => {
  const result = await window.api.openFile();
  if(result) openTab(result.filePath,result.content)
});
saveButton.addEventListener("click", async () => {
  const active = tabs[activeIndex];
  if(!active) return;
  await window.api.saveFile(active.filePath, active.content);
  active.savedContent = active.content;
  renderTabs();
  status.textContent = "Saved: " + active.filePath;
});
async function restoreSession(){
  const session = await window.api.loadSession();
  tabs = session.tabs.map((tab) => ({...tab, savedContent: tab.content}));
  activeIndex = session.activeIndex;
  renderTabs();
  renderEditor();
}
restoreSession();