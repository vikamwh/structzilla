# Testing

Dieses Projekt unterstützt Unit-Tests (Vitest) sowie E2E- und visuelle Tests (Playwright für Electron). Es wird keine CI verwendet; Ausführung erfolgt lokal auf Zuruf.

## Voraussetzungen
- Aktuelles Node.js
- Abhängigkeiten: `npm install`

## Unit-Tests (Vitest)
- Pure Logik liegt unter `src/renderer/lib/*`.
- Ausführen:
  - `npm run test` (einmalig)
  - `npm run test:watch` (watch)

## E2E-Tests (Playwright + Electron)
- Startet die Electron-App mit `E2E_TEST=1` und deaktiviert GPU.
- Ausführen:
  - `npm run e2e`
- Visual Baselines erzeugen/aktualisieren:
  - `npm run e2e:update`

## Visuelle Stabilität
- Testmodus (E2E):
  - `data-e2e="1"` deaktiviert Cursor/Animationen.
  - Fester Viewport 1280×800.
  - Theme per Hook erzwingbar (`window.__test.setTheme`).
  - Eigene HTML-Kontextmenüs nur im Testmodus (siehe unten).
- Erste Ausführung der visuellen Tests benötigt Baseline-Generierung via `e2e:update`.

## Test-Hooks (nur E2E)
- `window.__test.openFiles(paths: string[])`
- `window.__test.setTheme(theme: 'light'|'dark'|'system')`
- `window.__test.getModelValue(): string`
- `window.__test.setZoom(fontSizePx: number)`
- `window.__test.getFoldableLines(): number[]`
- `window.__test.hasAction(id: string): boolean`
- `window.__test.runAction(id: string): Promise<boolean>`
- `window.__test.reloadUI(): void`

## Kontextmenü (Test vs. Laufzeit)
- Laufzeit: Das native Monaco-Kontextmenü ist aktiv (Copy/Cut/Paste etc.) und um Structzilla-Aktionen erweitert:
  - Insert String / Insert Array / Insert Scalar
  - YAML: `: ""` (Cursor Zeilenanfang), `- ` (Cursor eine Zeile darüber für Array-Namen), `: ` (Cursor Zeilenanfang)
  - JSON: `"key": ""`, `"key": [\n  \n]`, `"key": ` (Cursor auf Key)
- E2E: Ein kleines HTML-Menü wird verwendet, um Rechtsklick-Aktionen deterministisch zu testen.

## Typ-Gutter Erwartungen
- Labels werden in einer Overlay-Spalte zwischen Zeilennummern und Code gerendert (kein Überlappen mit Code).
- YAML-Indizes erscheinen ausschließlich auf Bullet-Zeilen (`- `). Mapping-Keys (z. B. `name: "Alternate"`) haben keinen Index.
- Leere Zeilen zeigen keine Typenlabels.

## Artefakte
- Playwright speichert Screenshots/Snaps in `tests/e2e/app.spec.js-snapshots/`.
- Traces bei Fehlschlägen (retain-on-failure).

## Hinweise
- Visuelle Tests können je nach Hardware/Fonts variieren. Bei Bedarf Snapshots aktualisieren (`npm run e2e:update`) und prüfen.
