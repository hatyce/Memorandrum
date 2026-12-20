# Memorandrum

A simple Notepad-style desktop app for Windows, built with Electron, React and Vite.

## Features

- Multiple files in browser-style tabs, with a `+` button for a new blank tab
- Open, Save, Save As and Rename from the File menu
- "Save changes?" prompt when closing a tab or the app
- Reopens your last tabs on startup
- Edit menu (undo, redo, cut, copy, paste, select all)
- Status bar with line, column and character count
- Word wrap and font size, remembered between launches
- Find (`Ctrl+F`, `F3`, `Shift+F3`)

## Requirements

- [Node.js](https://nodejs.org/) 20 or newer
- npm

## Getting started

```bash
git clone https://github.com/hatyce/Memorandrum.git
cd Memorandrum
npm install
npm start
```

`npm start` builds the React app with Vite into `dist/` and then launches Electron.

## Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+N` | New tab |
| `Ctrl+O` | Open file |
| `Ctrl+S` | Save |
| `Ctrl+Shift+S` | Save As |
| `Ctrl+W` | Close tab |
| `Ctrl+F` | Find |
| `F3` / `Shift+F3` | Next / previous match |
| `Alt+Z` | Toggle word wrap |
| `Ctrl+Plus` / `Ctrl+-` / `Ctrl+0` | Larger / smaller / default font |

## Project structure

```
electron/
  main.js       Main process: window, file access, dialogs, menu, settings
  preload.js    Safe bridge that exposes window.api to the page
src/
  main.jsx      React entry point
  App.jsx       Tabs, editor, state
  MenuBar.jsx   File / Edit / View menu bar
  FindBar.jsx   Find bar
  styles.css    Styling
index.html      Page loaded by Vite
```

## Where data is stored

Open tabs and settings are saved as `session.json` and `settings.json` in `%APPDATA%\memo-randrum`. Your notes are plain `.txt` files wherever you save them.

## Roadmap

- Dark / light theme
- Rich text (font size, bold, headings)
- Windows installer (`electron-builder`)

## License

ISC
