# AGENTS.md

Kurzer Arbeitskontext für KI-Agenten in BengtsToolBox. Diese Datei gilt für das gesamte Repository. Lies nur die Dokumente und Quellbereiche, die für die konkrete Aufgabe nötig sind.

## Schnellorientierung

BengtsToolBox ist eine deutsche React-/TypeScript-SPA für kleine Spiele-, Gruppen- und Turnierwerkzeuge. Vite baut die Anwendung, Firebase Hosting liefert sie aus, und Firestore synchronisiert App-Zustände nach anonymer Anmeldung. Ohne vollständige Firebase-Konfiguration verwenden die gemeinsamen Hooks LocalStorage.

```text
src/app/                  Router, Lazy Routes, globale Provider
src/apps/registry.ts      Metadaten und Loader regulärer Dashboard-Apps
src/apps/<app-id>/        UI, Hook, Typen und Fachlogik eines Features
src/apps/shared/          Wirklich appübergreifende App-Bausteine
src/components/layout/    Shell und Dashboard
src/components/ui/        Generische UI-Primitiven
src/lib/firebase/         Client, kanonische Pfade, Sync-Hooks, lokaler Cache
src/styles/               Globale Styles und Design-Tokens
docs/                     Dauerhafte Architektur-, Entwicklungs- und Betriebsdoku
```

## Lokaler Dev-Server

- BengtsToolBox immer auf Port `5180` öffnen und starten, zum Beispiel mit `npm run dev -- --host 127.0.0.1 --port 5180 --strictPort`. Nicht auf den Vite-Standardport `5173` ausweichen, damit die App nicht mit anderen lokalen Projekten konkurriert.
- Falls ein Hintergrundstart Standardausgabe oder Fehlerausgabe in Dateien umleitet, diese ausschließlich unter `logs/` ablegen und das Verzeichnis bei Bedarf anlegen. Keine Laufzeit-Logs im Repository-Root erzeugen.
- Automatisierte Abläufe (Playwright, Szenenaufnahmen, Screenshot- oder Klickskripte) dürfen nie echtes Firebase erreichen. Ein Server, der nur für solche Abläufe gestartet wird, läuft im lokalen Modus mit leeren `VITE_FIREBASE_*`-Werten; ein Server auf `5180` gilt als möglicherweise mit `.env.local` verbunden. Die Browsertests starten dafür immer frisch ihren eigenen lokalen Server auf `5288` (keine Wiederverwendung laufender Server), importieren `test` aus `tests/browser/browserApp.ts` und sperren produktive Firebase-Hosts; eigene Skripte sperren diese Hosts ebenso per `context.route`.

## Kontext gezielt laden

Diese kompakte Repository-Anleitung immer zuerst lesen. Danach nur die Quellen und Abschnitte laden, die für die konkrete Aufgabe nötig sind; die kanonischen Dokumente nicht standardmäßig vollständig lesen. Überschriften zunächst mit `rg -n '^#{1,6} ' <datei>` ermitteln und die Lektüre auf die betroffenen Abschnitte begrenzen.

| Aufgabe | Danach gezielt lesen |
| --- | --- |
| kleine Änderung in einer App | betroffene Page, Hook, Typen und bei Bedarf genau die zugehörige App-Spezifikation in `docs/specs.md` |
| neue reguläre App | relevante Produktanforderungen sowie Abschnitt 7.2 in `docs/specs.md`, `src/apps/registry.ts` und eine ähnliche App |
| Persistenz, Lobby oder Firebase-Sync | betroffene Teile von Abschnitt 4 in `docs/specs.md` und die direkten Infrastrukturdateien |
| Modulplatzierung, Schnittstellen, Importregeln oder Architekturänderung | betroffene Teile der Abschnitte 6 und 7 in `docs/specs.md` |
| Hosting, Actions, Umgebungsvariablen oder Sicherheit | betroffene Teile der Abschnitte 9 und 10 in `docs/specs.md`, Workflows und Firebase-Konfiguration |
| bestehende oder schwer reversible Architekturentscheidung | Abschnitt 6.4 in `docs/specs.md` sowie vorhandene einschlägige Entscheidungsdokumente; derzeit gibt es kein separates ADR-Verzeichnis |
| neue oder umzubenennende Datei | `docs/file-naming-conventions.md` |
| Projektüberblick oder öffentliche Beschreibung | `README.md` |

Bei breiten, projektübergreifenden Änderungen die Lektüre auf alle betroffenen Abschnitte und nur nötigenfalls auf vollständige Dokumente erweitern. Nicht vorsorglich alle Apps, Datensätze oder Guides laden. Der aktuelle Code ist für Implementierungsdetails maßgeblich; Markdown beschreibt stabile Grenzen und Arbeitsabläufe.

## Projektbezogene Skills

Für dieses Repository sind die versionierten Fassungen unter `.agents/skills` maßgeblich, auch wenn gleichnamige Skills im privaten Codex-Ordner vorhanden sind. Änderungen für das Projekt werden hier gepflegt; eine automatische Synchronisierung mit privaten Kopien findet nicht statt.

- [Visual A/B Review](.agents/skills/visual-ab-review/SKILL.md): sichtbare Varianten oder vollständige Abläufe als temporäre HTML-Vergleichsseite mit Auswahl und Ergebnis-Prompt vorlegen. Die Werkzeuge und Formatbeispiele liegen im selben Skill-Ordner. Die aktuelle Fassung legt die Bedeutung von A/B und die Verwendung getrennter Stände nach dem Auftrag fest.
- [Audit Last Change](.agents/skills/audit-last-change/SKILL.md): auf Wunsch den fertigen, zum Auftrag gehörenden Diff vor Commit oder Push auf sichere Vereinfachungen und belegbare Performance-Verbesserungen prüfen.

Die [Projektkonfiguration](visual-review.config.mjs) enthält Triathlon-Beispieldaten und Aufnahmeszenen. Für andere Apps werden die benötigten Szenen im selben Einstieg ergänzt. `mobile` und `desktop` sind Vergleichsansichten; die weiteren Ansichten decken die Prüfmatrix unter „Verifikation“ und die Triathlon-Layoutwechsel ab. Für einen vollständigen Review die erforderlichen Ansichten ausdrücklich mit `--views` auswählen und weitere betroffene Breakpoints ergänzen; ohne diese Option nimmt `scenes.mjs` nur `defaultView` auf.

Die Projektregeln zu Port, Prüfbreiten, Zuständen und Kennzeichnung gelten zusätzlich zum Skill. Aufnahmen, Vergleichsseiten und temporäre Stände bleiben außerhalb des Repositorys. Die Werkzeuge werden aus der Projektwurzel über `.agents/skills/visual-ab-review/scenes.mjs` beziehungsweise `.agents/skills/visual-ab-review/build.py` aufgerufen. `scenes.mjs` verwendet das vorhandene Playwright aus den Projektabhängigkeiten; `build.py` benötigt Python, für Pixelranking und Bildkomprimierung optional Pillow.

## Architekturregeln

- Reguläre Dashboard-Apps genau einmal in `src/apps/registry.ts` registrieren. Dashboard, Standardroute und Lazy Loading entstehen daraus.
- Bewusst versteckte oder anders strukturierte Bereiche dürfen explizite Routen besitzen. Aktuell gilt dies für `/schlag-den-raab`.
- Firestore-Pfade ausschließlich in `src/lib/firebase/paths.ts` definieren; keine Pfadstrings in Pages oder Feature-Hooks duplizieren.
- Dokumentzustand über `useFirestoreDoc`, geordnete Mengen über `useFirestoreCollection` synchronisieren.
- Keine app-eigenen Firebase-Clients, Auth-Flows oder LocalStorage-Fallbacks erstellen.
- UI in der Page, Zustand und Aktionen im Feature-Hook, komplexe pure Fachlogik außerhalb von React halten.
- Wiederverwendung beginnt feature-lokal. Erst tatsächlich von mehreren Apps genutzten Code nach `src/apps/shared` oder `src/components/ui` verschieben.
- Bestehende Design-Tokens, Lucide Icons und gemeinsame UI-Komponenten bevorzugen. Mobile Nutzung, Lade-, Leer- und Fehlerzustände mitdenken.
- Oberflächen standardmäßig kompakt und ohne erklärende Untertitel gestalten. Untertitel nur ergänzen, wenn sie ausdrücklich gewünscht oder für einen notwendigen Status beziehungsweise Fehler unverzichtbar sind.

## Kommentare

- Nur Werkzeuganweisungen, Gründe für nicht offensichtlichen Code (Plattform- und Bibliothekseigenheiten, Kopplungen ohne Compilerprüfung, Formelquellen) und was der Typ nicht sagt (`null`, Fehlen, Einheiten). Kein Nacherzählen des Codes, keine UI-Beschreibungen, keine Regeln aus `docs/specs.md`, keine Änderungsgeschichte.

## Typischer Änderungsweg

1. Arbeitsbaum mit `git status --short` prüfen und fremde Änderungen bewahren.
2. Betroffene Dateien und direkte Abhängigkeiten mit `rg` beziehungsweise `rg --files` finden.
3. Eine ähnliche bestehende App als Muster wählen.
4. Kleine, klar begrenzte Änderungen vornehmen; keine zweite Architektur oder parallele Registry einführen.
5. Dokumentation nur aktualisieren, wenn sich dauerhafter Projektkontext ändert. Veränderliche Fachregeln gehören in verständlichen, testbaren Code statt in lange Markdown-Duplikate.
6. Passend zum Risiko verifizieren.

## Verifikation

### Tests gezielt pflegen

- Vor neuen Tests bestehende Abdeckung suchen. Dasselbe Verhalten im bestehenden Szenario erweitern oder mit fachlich unterschiedlichen Eingaben parametrisieren; unabhängige Fehlerfälle getrennt lassen.
- Einmalige Datei-/Codeentfernungen und erledigte Datenreparaturen brauchen keine dauerhaften Abwesenheits- oder Fixture-Selbsttests. Laufende Löschfunktionen, Schutz vor Datenverlust und Migrationen noch möglicher Speicherstände bleiben Regressionstests.
- Unmarkierte Browserfälle laufen bei 320 und 1440 Pixel; nur Fälle mit eigenen Layoutzweigen zwischen diesen Breiten erhalten `@layout` und laufen zusätzlich bei 390 und 768. Größenunabhängige Fälle laufen mit `@desktop` einmal, reine Touchfälle erhalten `@touch`. Keine Screenshot-Vorschauen ohne eigenen Prüfzweck hinzufügen.
- Für angeforderte UI-/Screenshot-Reviews eine Prüfmatrix in CSS-Pixeln verwenden: Smartphone 320, 360, 375, 390, 393, 412, 430 und 440; Tablet 768, 820 und 1024; Desktop 1280, 1440 und 1920. Betroffene Layoutwechsel zusätzlich unmittelbar unter und über dem Breakpoint prüfen. Das erweitert nicht automatisch die reguläre Browser-Test-Suite.
- In solchen Vorschauen relevante Zustände und getrennte Ansichten (zum Beispiel Spieler, Spielleitung und Presenter) zeigen; Ist-Stand, Beispieldaten und Layoutentwürfe ausdrücklich kennzeichnen. Seitliches Überlaufen, lange Namen, Fehlerzustände und Lesbarkeit prüfen.
- Testschichten und Messregeln stehen in [Abschnitt 7.4 der Spezifikation](docs/specs.md#74-testsystem).

Mindestens für Codeänderungen:

```powershell
npm run check
```

`npm run check` bündelt Lint, Dokumentationscheck, Kern-Tests und Build und dauert lokal unter einer Minute. Lokal laufen Browsertests nur gezielt für die betroffene App, etwa `npm run test:browser -- tests/browser/triathlon-tracker.spec.ts`, oder mit `npm run test:browser:affected` für alle von Commits und Arbeitsbaum gegenüber `origin/main` betroffenen Specs. CI wählt die betroffenen Specs ebenso aus und verteilt sie auf drei Shards; Änderungen an gemeinsamer Infrastruktur starten dort die volle Suite.

Bei Firebase- oder Sync-Änderungen zusätzlich lokalen Modus ohne `.env.local`, Realtime-Sync in zwei Fenstern, Persistenz nach Reload sowie Auth-, Rules- und Netzwerkfehler prüfen.

`npm run docs:check` prüft lokale Markdown-Links und den bestätigten Gleichstand von `docs/specs.md` und `docs/specs.html`; `npm test` sichert zusätzlich die Registry-Routen gegen beide Fassungen ab. Nach der manuellen Aktualisierung der HTML-Lesefassung den neuen Stand mit `npm run docs:acknowledge` bestätigen. `docs/ui-elements.html` bettet die Live-Demos als gebautes Bundle ein; nach Änderungen an gezeigten Komponenten, Styles oder Übersetzungen `npm run docs:ui-catalog` ausführen, sonst schlägt `docs:check` fehl. `dist/`, `node_modules/`, Logs und `.env.local` weder bearbeiten noch committen.

## Maßgebliche Dokumente

- `README.md`: GitHub-Landingpage, App-Übersicht und Einstieg
- `docs/specs.md`: zentrale Produkt- und Systemspezifikation einschließlich Entwicklungs- und Betriebsvertrag
- `docs/specs.html`: responsive Lesefassung derselben Spezifikation
- `docs/file-naming-conventions.md`: verbindliche Konvention für neue und umbenannte Dateien

Wenn diese Dateien dem Code widersprechen, zuerst den aktuellen Laufzeitpfad verifizieren und die Dokumentation im selben Änderungssatz korrigieren.
