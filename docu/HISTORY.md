# History Log

This document tracks development steps and decisions as the project evolves.

## 0.1.0 (Initial Scaffolding)

- Initialize Electron app structure with main, preload, and renderer code.
- Add Monaco-based editor shell with tabs and simple type gutter.
- Implement settings dialog (theme, history size) and menu wiring.
- Implement recent files with Electron menu integration.
- Add context menu (Insert String/Array/Scalar) with basic templates for YAML/JSON.
- Provide demo YAML/JSON files, including anchors/aliases and illustrative `!include` entries.
- Prepare build configuration for Linux AppImage (electron-builder).

## Post 0.1.0 Updates

- Type gutter overlay refined: enforced spacing between labels and code; YAML indices only on bullet lines; robust offset→line mapping (LF/CRLF) and bullet-line adjustment for sequence items.
- Monaco theme synchronized with app theme (`vs`/`vs-dark`) for reliable dark mode.
- View → Reload UI implemented: refreshes overlays/maps without clearing editor contents or changing theme.
- Context menu strategy updated:
  - Runtime: extend Monaco’s native context menu with Structzilla actions (Insert String/Array/Scalar).
  - E2E: deterministic HTML context menu only in test mode.
- Folding icons rendered in the code area; foldable predicate improved (YAML/JSON).
- Tests expanded: additional hooks (`getFoldableLines`, `hasAction`, `runAction`, `reloadUI`), new E2E scenarios, visual snapshots updated.
