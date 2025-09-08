# Structzilla

Structzilla is a desktop YAML/JSON editor built with Electron and JavaScript. It provides text editing with code folding, line-number type annotations, tabs for multiple files, recent file history, zoom with Ctrl + mouse wheel, a settings dialog (theme and history size), and a context menu with structure insert helpers.

This document describes the current state of the implementation and usage.

## Features (Current State)

- Text editor powered by Monaco with folding support.
- Tabs: open multiple files simultaneously, switch via tab bar.
- Line number gutter shows per-line type hints; YAML array items include a computed index like `[0]`.
- Dark/Light/System theme selection with Electron native theme integration.
- Editor theme is synchronized with app theme (Monaco `vs`/`vs-dark`).
- File history stored locally and exposed under File → Recent Files.
- Ctrl + mouse wheel zoom to change editor font size.
- Context menu integrated into Monaco’s native context menu with Structzilla actions:
  - Insert String / Insert Array / Insert Scalar
  - YAML: `: ""` (cursor at line start), `- ` (cursor one line above for array name), `: ` (cursor at line start)
  - JSON: `"key": ""`, `"key": [\n  \n]`, `"key": ` (cursor at key)
- Settings dialog to change theme (default: system) and history size (default: 10).
- Demo files under `resources/demo` including YAML anchors/aliases and custom `!include` examples.

## Notable Notes

- YAML/JSON type hints currently use heuristics. For production, prefer AST-based mapping using `yaml` (CST) and `jsonc-parser` ranges.
- Right-of-line-number display is implemented via a custom overlay gutter positioned between line numbers and the code area; spacing is enforced to avoid overlap.
- YAML array indices are shown only on actual bullet lines (lines beginning with `- `). Mapping keys (e.g., `name: "Alternate"`) never display an array index.
- YAML sequence item offsets from the AST are adjusted to the bullet line when values begin on the next line (e.g., `- &anchor` + nested mapping).
- The include syntax in the demo (`!include`) is illustrative; no resolver is implemented.

## Run (Development)

1. Install dependencies: `npm install`
2. Start the app: `npm run dev`

## Build (Linux test executable)

- Create Linux build: `npm run build` (uses electron-builder with AppImage target by default)

## Build (Windows)

- Create Windows build (installer): `npm run build:win`
  - Produces NSIS installer under `dist/` (e.g., `Structzilla Setup x.y.z.exe`).
  
- Create Windows portable (no installer): `npm run build:win:portable`
  - Produces a single portable `.exe` under `dist/` (no Setup).
  - No native modules are used, so no extra toolchain is required beyond Node.js and `npm install`.
  - Optional: code signing can be configured via electron-builder if needed (not required for local builds).

## Project Structure

- `src/main` – Electron main process (window creation, menus, IPC, settings/theme)  
- `src/preload.js` – Safe IPC bridge (`window.api`)  
- `src/renderer` – UI (tabs, editor, context menu, settings dialog)  
- `resources/demo` – Example YAML/JSON and include files  
- `docu` – Documentation

## Roadmap

- Replace heuristic type detection with AST-based mapping for precise types and array indices.
- Add YAML language services for richer folding, validation, and hover info.
- Implement include resolution (`!include`) preview/navigation.
- Add undo-safe insert commands aware of current indentation and context.
