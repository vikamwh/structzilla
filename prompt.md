## Grundsätze
- chat Sprache deutsch
- Sprache in Dateien und Dateinamen ist englisch

## Aufgabe
Erstelle einen Editor für YAML und JSON Files.
- Toolname: Structzilla
- es soll einen Editor geben in dem man die Datei textuell bearbeiten kann.
- Es soll möglich sein, Objekte einzuklappen/auszuklappen (Code Folding)
- ganz links (linke Spalte) soll die Zeilennummer stehen.
- rechts von der Zeilennummer  soll der Datentyp stehen (date/ineger/array etc) 
  - bei den array Elementen soll vor dem typ noch er index stehen ([0] [1] [2] ...)
- Es soll ein Dark Mode und Light Mode unterstützt werden. Der Mode soll einstellbar sein (dark/light/systemvorgabe)
- erstelle ein einfaches demo.yaml und demo.json das alle Möglichkeiten ausschöpft, auch includes, Aliase & Anker. Erstelle auch notwendige include files.
- es soll eine File History der letzten geöffneten files geben und soll unter dem file Menü als weiteren Eintrag sichtbar sein
  - diese Liste soll chronologisch sortiert sein. Die zuletzt verwendete Datei oben.
- Es soll möglich sein, dass man mit strg+Mausrad die Ansicht vergrößern kann.
- Es soll möglich sein, mit mehreren Dateien gleichzeitig zu arbeiten. Baue ein Tab-Layout ein. Jede Datei in einem eigenen Tab.
- es soll ein Einstellungs-Dialog geben.
  - Darkmode einstellung (default: system)
  - File History-Größe (defaul: 10)
- Sprache im Tool (Menü etc.) ist englisch
- Per rechter Maustaste soll ein Menü kommen
  - insert Array, insert String etc.
    - für YAML gilt:
    - zur eindeutigen Darstellung habe verwende ich >Text< für den Text
      - Beispiel >"Demo"< bedeutet den Text "Demo". die >< sind also nur zur Abgrenzung.
    - bei einem String soll automatisch folgender Text erstellt werden: >: ""< und der Cursor soll am Anfang stehen (wo dann der String-Name eingegeben werden muss)
    - bei einem Array soll bereits ein Eintrag mit einem >- < auf entsprechender Ebene erstellt werden
      - Der Cursor soll eine Zeile darüber stehen, wo der Array-Name eingetragen werden muss
    - für boolean datum u.ä. mache einen gnerischen insert Befehl (denke einen passenden Namen aus)
      - Es macht keinen Sinn hier inster date zu verwenden, denn der Datenty hängt letztendlich von der Eingabe ab.
    - für JSON soll ein äquivalentes Verhalten implementiert werden.

- Verwende Javascript und Electron.
- Erstelle eine native Anwendung für Linux (binary), macOS und Windows (exe)
 - notwendige Bibliotheken wie z.b. yaml sollen in dem ausführbaren Endprodukt bereits enthalten sein.
 - für Test-Zwecke soll ausschließlich eine ausführbare Datei für Linux gebaut werden, noch keine .deb files o.ä.
 - baue einen vollständigen Release nur auf Anweisung 
 - verwende ESLint um den code zu prüfen
 - 
- Erstelle eine Projektstruktur und überlege ein Design
- lege ein lokales git repo an
  - checke notwendige Dateien in das repo ein
  - mache keinen push
- dokumentiere deine Arbeit gründlich
  - unterscheide zwischen History-Dokumentation und Dokumentation vom aktuellen Ist-Stand (Stand der Implementierung, ausführliches Design etc.)
  - Alle Dokumentationen im Ordner docu


## Testkonzept (Unit + GUI)

  - Keine CI einrichten. Du führst Die Tests bei Bedarf aus.

  Ziele

  - Unit-Tests für Logik (YAML/JSON Typbestimmung, Array-Indizes, Ext-Erkennung).
  - E2E-Tests mit echter Electron-App (Playwright).
  - Visuelle Regression (Screenshots) zentraler GUI-Zustände (Light/Dark, Tabs, Kontextmenü, Settings, Folding, Zoom).

  Testmodus

  - Füge process.env.E2E_TEST=1 hinzu; deaktiviere Animationen/Transitions, setze deterministische Editor-Optionen (fixe Monospace-Font, keine Ligaturen, stabiler
    Cursorstil), erzwinge Theme (light/dark) via Hook/IPC, fixiere Fenster/Viewport (z. B. 1280×800) und unterstütze ELECTRON_DISABLE_GPU=1.
  - Implementiere window.__test Hooks: openFiles(paths), setTheme(theme), getModelValue(), setZoom(px), optional toggleFold(line).
  - Ergänze stabile Marker: data-testid für Header-Buttons, #tabs, .tab, #editor, #context-menu, #settings-dialog.

  Unit-Tests

  - Extrahiere pure Logik nach src/renderer/lib/* (z. B. guessYamlType, indexForYamlArrayLine, JSON-Typ-Heuristik, detectLanguageByExt, Helper).
  - Richte Vitest ein; Script npm run test.
  - Optionale Erweiterungen: Property-based (fast-check), Mutation-Testing (Stryker), IPC-Schema-Checks (zod).

  E2E + Visuelle Tests

  - Nutze Playwright für Electron (_electron.launch({ args: ['.'] })), greife erstes Fenster.
  - Funktionale Szenarien: App startet (Titel/Toolbar sichtbar), Demo-Datei via Test-Hook öffnen (Tab sichtbar, Inhalt geladen), Rechtsklick → Kontextmenü → „Insert
    String“ verändert Model, Settings öffnen und Theme wechseln (data-theme ändert sich), Zoom per Ctrl+Wheel oder Hook, File-History nach Save sichtbar.
  - Visuelle Szenen mit Baselines (fester Viewport): light-initial.png, dark-initial.png, tabs-two-files.png, context-menu.png, settings-dialog.png, folding-
    collapsed.png, folding-expanded.png, zoom-120.png.
  - Lege Baselines im Repo unter tests/__screenshots__ ab; biete Update-Script.

  Stabilität Visueller Tests

  - Blende Cursor/Selektionen aus, warte auf Idle-Zustände, nutze deterministische Fonts; setze Masken/Toleranzen bei variierenden Bereichen.
  - Dokumentiere optionalen Einsatz von xvfb-run lokal; keine CI-Ausführung.

  npm-Skripte

  - test: führt Unit-Tests aus (Vitest).
  - e2e: führt Playwright E2E inkl. visueller Assertions aus.
  - e2e:update: aktualisiert Screenshot-Baselines.
  - Optional e2e:trace: E2E mit Trace-Aufzeichnung bei Fehlern.

  Dokumentation

  - Erstelle docu/TESTING.md: Setup, Ausführung (Unit/E2E), Baseline-Update, Troubleshooting, Stabilitätsrichtlinien.

  Ablauf/Erwartung

  - Implementiere Testmodus, Hooks und data-testid; extrahiere Logik; lege Unit- und E2E-Tests inkl. Screenshots an; ergänze npm-Skripte und docu/TESTING.md.
  - erstelle die Tests. Alle Tests sollen automatisiert ausgeführt werden können. Umfassende Testabdeckung.
  - Frage vor Netzwerk-/Start-/Build-Aktionen explizit nach Zustimmung.
  - Führe Tests lokal aus, fasse Ergebnisse kurz zusammen und nenne relevante Artefakt-Pfade (Screenshots, Traces).

  - verwende für GUI Tests Playwright
  - baue ein performantes Logging ein das man bei Bedarf aktivieren kann. Nutze das Logging bei Bedarf auch für Tests.
  - schreibe umfassende Tests. Teste jedes Feature ausgiebig.