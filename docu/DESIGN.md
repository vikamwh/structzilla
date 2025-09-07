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

