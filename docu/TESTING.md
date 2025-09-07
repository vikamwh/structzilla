# Testing

Dieses Projekt unterstützt Unit-Tests (Vitest) sowie E2E- und visuelle Tests (Playwright für Electron). Es wird keine CI verwendet; Ausführung erfolgt lokal auf Zuruf.

## Voraussetzungen
- Node.js aktuell
- Abhängigkeiten installieren (nur nach Freigabe): `npm install`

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
- Erste Ausführung der visuellen Tests benötigt Baseline-Generierung via `e2e:update`.

## Test-Hooks (nur E2E)
- `window.__test.openFiles(paths: string[])`
- `window.__test.setTheme(theme: 'light'|'dark'|'system')`
- `window.__test.getModelValue(): string`
- `window.__test.setZoom(fontSizePx: number)`

## Artefakte
- Playwright speichert Screenshots/Snaps in `tests/e2e/__screenshots__` (automatisch).
- Traces bei Fehlschlägen (retain-on-failure).

## Hinweise
- Die visuellen Tests können auf anderer Hardware/Fonts Unterschiede zeigen. Bei Bedarf Snapshots aktualisieren (`e2e:update`) und prüfen.

