# Design Overview

Structzilla delivers a focused YAML/JSON editing experience, prioritizing readability, structure awareness, and multi-file workflows.

## Goals

- Provide a clear, text-first editor with folding and type hints.
- Keep UI simple: a tab strip, minimal header, context menu, and settings dialog.
- Cross-platform support (Linux, macOS, Windows) and reproducible builds.

## Architecture

- Electron Main Process
  - Creates a single-window app, manages native menus and dialogs.
  - Persists settings and recent files using `electron-store`.
  - Exposes IPC handlers for file system operations and settings.

- Preload
  - Bridges safe APIs (`window.api`) for the renderer.

- Renderer
  - Monaco editor instance with configurable options and custom line-number rendering to display types.
  - Tab management using Monaco models; each tab holds its own model and metadata.
  - Context menu actions insert structure scaffolds appropriate to YAML/JSON.
  - Settings dialog for theme and history size.

## Type Gutter Strategy

- MVP: heuristic per-line type detection to label lines as `object`, `array`, `string`, `number`, `boolean`, `null`, and for YAML, `include`, `anchor`, `alias`.
- Next: build a map of AST node ranges → line numbers using `yaml` (CST) and `jsonc-parser` to display precise types and array indices like `[0]`, `[1]`.

## Theming

- Use Electron `nativeTheme` for system integration and a `data-theme` attribute to switch CSS variables.

## Zoom

- Implemented as editor font size changes via Ctrl + mouse wheel; clamped between 8–40px.

## Packaging

- electron-builder configuration provides cross-platform targets; for test, Linux AppImage.


## Updates (Current Implementation Details)

- Type gutter is rendered by a custom overlay lane between the line numbers and the code area. The overlay respects Monaco `layoutInfo` and adds padding so labels never overlap the code text.
- YAML indices appear only on bullet lines (`- `). Mapping keys (e.g., `name: "Alternate"`) are never labeled as array items. AST item offsets are adjusted to the bullet line when values begin on the following line. Offset→line mapping is robust across LF/CRLF via a `lineStarts` table + binary search.
- The app theme (light/dark/system) drives both CSS variables and the Monaco theme (`vs`/`vs-dark`).
- Context menu strategy:
  - Runtime: extend Monaco’s native context menu with Structzilla actions (Insert String/Array/Scalar).
  - Tests: a small HTML context menu is exposed only in E2E mode for deterministic clicks.
- Folding icons are drawn in the code area and toggle via Monaco commands. The fold predicate considers YAML `:` lines or bullets with deeper subsequent indentation, and JSON opening `{`/`[` lines.
