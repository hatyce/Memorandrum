import "./styles.css";
import { useState, useEffect, useRef } from "react";
import MenuBar from"./MenuBar";
import FindBar from "./FindBar";

// A hidden copy of the text, styled like the textarea, tells us where a character sits on screen.
function scrollToIndex(editor, index) {
  const style = getComputedStyle(editor);
  const mirror = document.createElement("div");
  for (const name of ["fontFamily", "fontSize", "lineHeight", "letterSpacing", "tabSize",
    "paddingTop", "paddingRight", "paddingBottom", "paddingLeft"]) {
    mirror.style[name] = style[name];
  }
  mirror.style.position = "absolute";
  mirror.style.visibility = "hidden";
  mirror.style.boxSizing = "border-box";
  mirror.style.width = editor.clientWidth + "px";
  mirror.style.whiteSpace = editor.wrap === "off" ? "pre" : "pre-wrap";
  mirror.style.overflowWrap = "break-word";
  mirror.textContent = editor.value.slice(0, index);
  const marker = document.createElement("span");
  marker.textContent = ".";
  mirror.appendChild(marker);
  document.body.appendChild(mirror);
  const { offsetTop, offsetLeft, offsetHeight } = marker;
  document.body.removeChild(mirror);

  if (offsetTop < editor.scrollTop || offsetTop + offsetHeight > editor.scrollTop + editor.clientHeight) {
    editor.scrollTop = Math.max(0, offsetTop - editor.clientHeight / 2);
  }
  if (offsetLeft < editor.scrollLeft || offsetLeft > editor.scrollLeft + editor.clientWidth - 40) {
    editor.scrollLeft = Math.max(0, offsetLeft - editor.clientWidth / 2);
  }
}

function findMatches(text, query, matchCase) {
  if (!query) return [];
  const haystack = matchCase ? text : text.toLowerCase();
  const needle = matchCase ? query : query.toLowerCase();
  const starts = [];
  let from = 0;
  while (true) {
    const at = haystack.indexOf(needle, from);
    if (at === -1) break;
    starts.push(at);
    from = at + needle.length;
  }
  return starts;
}
let nextId = 1;

function makeTab(filePath, content) {
  return { id: nextId++, filePath, content, savedContent: content };
}

function fileName(filePath) {
  return filePath.split(/[\\/]/).pop();
}

function tabName(tab) {
  return tab.filePath ? fileName(tab.filePath) : "Untitled";
}

function isDirty(tab) {
  return tab.content !== tab.savedContent;
}
const DEFAULT_FONT = 15;
const MIN_FONT = 8;
const MAX_FONT = 40;
export default function App(){
 const [tabs, setTabs] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [renamingPath, setRenamingPath] = useState(null);
  const [newName, setNewName] = useState("");
  const [renameError, setRenameError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const active = tabs[activeIndex];
   const [settings, setSettings] = useState({ wordWrap: true, fontSize: DEFAULT_FONT });
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  const editorRef = useRef(null);

  useEffect(() => {
    async function restoreSettings() {
      setSettings(await window.api.loadSettings());
      setSettingsLoaded(true);
    }
    restoreSettings();
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    window.api.saveSettings(settings);
  }, [settingsLoaded, settings]);

  function toggleWrap() {
    setSettings((s) => ({ ...s, wordWrap: !s.wordWrap }));
  }

  function changeFont(delta) {
    setSettings((s) => ({ ...s, fontSize: Math.min(MAX_FONT, Math.max(MIN_FONT, s.fontSize + delta)) }));
  }

  function resetFont() {
    setSettings((s) => ({ ...s, fontSize: DEFAULT_FONT }));
  }

  function updateCursor() {
    const editor = editorRef.current;
    if (!editor) return;
    const lines = editor.value.slice(0, editor.selectionStart).split("\n");
    setCursor({ line: lines.length, col: lines[lines.length - 1].length + 1 });
  }

  useEffect(() => {
    updateCursor();
  }, [active ? active.id : null]);

  useEffect(() => {
    async function restore() {
      const session = await window.api.loadSession();
      if (session.tabs.length === 0) {
        setTabs([makeTab(null, "")]);
        setActiveIndex(0);
      } else {
        setTabs(session.tabs.map((tab) => makeTab(tab.filePath, tab.content)));
        setActiveIndex(session.activeIndex);
      }
      setLoaded(true);
    }
    restore();
  }, []);

  const pathsKey = JSON.stringify(tabs.filter((tab) => tab.filePath).map((tab) => tab.filePath));
  const activePath = active ? active.filePath : null;

  useEffect(() => {
    if (!loaded) return;
    window.api.saveSession({ filePaths: JSON.parse(pathsKey), activePath });
  }, [loaded, pathsKey, activePath]);

  function newTab() {
    setTabs([...tabs, makeTab(null, "")]);
    setActiveIndex(tabs.length);
  }

  function openTab(filePath, content) {
    const existing = tabs.findIndex((tab) => tab.filePath === filePath);
    if (existing !== -1) {
      setActiveIndex(existing);
    } else {
      setTabs([...tabs, makeTab(filePath, content)]);
      setActiveIndex(tabs.length);
    }
  }

   async function closeTab(index) {
    const tab = tabs[index];
    if (isDirty(tab)) {
      const choice = await window.api.askSave(tabName(tab));
      if (choice === "cancel") return;
      if (choice === "save" && !(await saveTab(tab))) return;
    }
    setTabs((current) => current.filter((t) => t.id !== tab.id));
    if (index < activeIndex) {
      setActiveIndex(activeIndex - 1);
    } else if (index === activeIndex) {
      setActiveIndex(Math.min(activeIndex, tabs.length - 2));
    }
  }

  async function requestClose() {
    for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      if (!isDirty(tab)) continue;
      setActiveIndex(i);
      const choice = await window.api.askSave(tabName(tab));
      if (choice === "cancel") return;
      if (choice === "save" && !(await saveTab(tab))) return;
    }
    window.api.closeNow();
  }

  function updateContent(text) {
    setTabs(tabs.map((tab, i) => (i === activeIndex ? { ...tab, content: text } : tab)));
  }

  async function openFile() {
    const result = await window.api.openFile();
    if (result) openTab(result.filePath, result.content);
  }

  async function saveTab(tab) {
    const { id, filePath, content } = tab;
    let savedPath = filePath;
    if (filePath) {
      await window.api.saveFile(filePath, content);
    } else {
      savedPath = await window.api.saveFileAs(content);
      if (!savedPath) return false;
    }
    setTabs((current) =>
      current.map((t) => (t.id === id ? { ...t, filePath: savedPath, savedContent: content } : t))
    );
    return true;
  }

  async function saveFile() {
    if (active) await saveTab(active);
  }
  async function saveFileAs() {
    if (!active) return;
    const { id, content } = active;
    const savedPath = await window.api.saveFileAs(content);
    if (!savedPath) return;
    setTabs((current) =>
      current.map((tab) => (tab.id === id ? { ...tab, filePath: savedPath, savedContent: content } : tab))
    );
  }
  function startRename() {
    if (!active || !active.filePath) return;
    setRenamingPath(active.filePath);
    setNewName(fileName(active.filePath));
    setRenameError("");
  }

  async function confirmRename() {
    const oldPath = renamingPath;
    const result = await window.api.renameFile(oldPath, newName);
    if (result.error) {
      setRenameError(result.error);
      return;
    }
    setTabs((current) =>
      current.map((tab) => (tab.filePath === oldPath ? { ...tab, filePath: result.filePath } : tab))
    );
    setRenamingPath(null);
  }
 const menuHandlers = useRef({});

  useEffect(() => {
    menuHandlers.current = {
      "new-tab": newTab,
      "open": openFile,
      "save": saveFile,
      "save-as": saveFileAs,
      "rename": startRename,
      "close-tab": () => {
        if (active) closeTab(activeIndex);
      },
      "before-close": requestClose,
      "find": openFind,
      "find-next": () => stepMatch(1),
      "find-prev": () => stepMatch(-1),
      "toggle-wrap": toggleWrap,
      "font-larger": () => changeFont(1),
      "font-smaller": () => changeFont(-1),
      "font-reset": resetFont,
    };
  });

  useEffect(() => {
    return window.api.onMenuAction((action) => {
      const handler = menuHandlers.current[action];
      if (handler) handler();
    });
  }, []);
  useEffect(() => {
    return window.api.onBeforeClose(() => menuHandlers.current["before-close"]());
  }, []);
const menus = [
    {
      label: "File",
      items: [
        { label: "New Tab", shortcut: "Ctrl+N", action: newTab },
        { label: "Open...", shortcut: "Ctrl+O", action: openFile },
        { separator: true },
        { label: "Save", shortcut: "Ctrl+S", action: saveFile, disabled: !active },
        { label: "Save As...", shortcut: "Ctrl+Shift+S", action: saveFileAs, disabled: !active },
        { label: "Rename...", action: startRename, disabled: !active || !active.filePath },
        { separator: true },
        { label: "Close Tab", shortcut: "Ctrl+W", action: () => closeTab(activeIndex), disabled: !active },
        { label: "Exit", action: () => window.close() },
      ],
    },
    {
      label: "Edit",
      items: [
        { label: "Undo", shortcut: "Ctrl+Z", action: () => window.api.editCommand("undo") },
        { label: "Redo", shortcut: "Ctrl+Y", action: () => window.api.editCommand("redo") },
        { separator: true },
        { label: "Cut", shortcut: "Ctrl+X", action: () => window.api.editCommand("cut") },
        { label: "Copy", shortcut: "Ctrl+C", action: () => window.api.editCommand("copy") },
        { label: "Paste", shortcut: "Ctrl+V", action: () => window.api.editCommand("paste") },
        { separator: true },
        { label: "Select All", shortcut: "Ctrl+A", action: () => window.api.editCommand("selectAll") },
        { separator: true },
        { label: "Find...", shortcut: "Ctrl+F", action: openFind, disabled: !active },
        { label: "Find Next", shortcut: "F3", action: () => stepMatch(1), disabled: !findOpen },
        { label: "Find Previous", shortcut: "Shift+F3", action: () => stepMatch(-1), disabled: !findOpen },
      ],
    },
        {
      label: "View",
      items: [
        { label: "Word Wrap", shortcut: "Alt+Z", action: toggleWrap, checked: settings.wordWrap },
        { separator: true },
        { label: "Larger Font", shortcut: "Ctrl+Plus", action: () => changeFont(1) },
        { label: "Smaller Font", shortcut: "Ctrl+-", action: () => changeFont(-1) },
        { label: "Default Font Size", shortcut: "Ctrl+0", action: resetFont },
        { separator: true },
        { label: "Developer Tools", shortcut: "Ctrl+Shift+I", action: () => window.api.viewCommand("devtools") },
      ],
    },
  ];
return (
    <div className="app">
      <div className="title-bar">
        {tabs.map((tab, index) => (
          <div
            key={tab.id}
            className={"tab" + (index === activeIndex ? " active" : "")}
            title={tab.filePath || "Untitled"}
            onClick={() => setActiveIndex(index)}
          >
            <span className="tab-title">{tabName(tab)}</span>
            {isDirty(tab) && <span className="tab-dirty">●</span>}
            <button
              className="tab-close"
              onClick={(e) => {
                e.stopPropagation();
                closeTab(index);
              }}
            >
              ×
            </button>
          </div>
        ))}
        <button className="new-tab" onClick={newTab}>+</button>
      </div>

      <MenuBar menus={menus} />

      {renamingPath && (
        <div className="rename-bar">
          <span>Rename {fileName(renamingPath)} to:</span>
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") confirmRename();
              if (e.key === "Escape") setRenamingPath(null);
            }}
          />
          <button onClick={confirmRename}>OK</button>
          <button onClick={() => setRenamingPath(null)}>Cancel</button>
          {renameError && <span className="rename-error">{renameError}</span>}
        </div>
      )}

       {findOpen && (
        <FindBar
          inputRef={findInputRef}
          query={findText}
          matchCase={matchCase}
          count={matches.length}
          current={findIndex}
          onQueryChange={(q) => runSearch(q, matchCase)}
          onToggleCase={() => runSearch(findText, !matchCase)}
          onNext={() => stepMatch(1)}
          onPrev={() => stepMatch(-1)}
          onClose={closeFind}
        />
      )}
       <textarea
        ref={editorRef}
        className="editor"
        style={{ fontSize: settings.fontSize + "px" }}
        wrap={settings.wordWrap ? "soft" : "off"}
        disabled={!active}
        value={active ? active.content : ""}
        onChange={(e) => {
          updateContent(e.target.value);
          updateCursor();
        }}
        onSelect={updateCursor}
      />

      <div className="status-bar">
        <span className="status-path">
          {active
            ? active.filePath
              ? active.filePath
              : "Untitled (not saved yet)"
            : "No file opened"}
        </span>
        <span className="status-info">
          <span>Ln {cursor.line}, Col {cursor.col}</span>
          <span>{active ? active.content.replace(/\r/g, "").length : 0} characters</span>
          <span>{Math.round((settings.fontSize / DEFAULT_FONT) * 100)}%</span>
        </span>
      </div>
    </div>
  );
}