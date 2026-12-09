# BengtsToolBox – Produkt- und Systemspezifikation

> **Stand:** 5. Oktober 2026
> **Status:** aus dem aktuellen Laufzeitcode rekonstruiert  
> **Geltungsbereich:** gesamtes Repository

Diese Datei ist die einzige fachliche Produkt- und Systemspezifikation von BengtsToolBox. Sie vereint Produktumfang, fachliches Ist-Verhalten, Architekturregeln, Entwicklungsvertrag und Betrieb für alle Apps. Die HTML-Lesefassung wird aus diesem Vertrag nachgeführt; separate App-Spezifikationen werden nicht gepflegt. Der aktuelle Code bleibt für Implementierungsdetails maßgeblich. Abweichungen zwischen Code und dieser Datei müssen im selben Änderungssatz behoben werden.

Die visuell aufbereitete Lesefassung steht in [`specs.html`](specs.html).

## 1. Produktauftrag

BengtsToolBox ist ein deutsch- und englischsprachiger App-Hub für private Spieleabende, Gruppen, Quizrunden und kleine Turniere. Die Anwendung stellt mehrere unabhängige Werkzeuge in einer gemeinsamen responsiven React-SPA bereit.

### 1.1 Ziele

- Werkzeuge ohne Konto- oder Einrichtungsdialog direkt nutzbar machen.
- Gemeinsame Zustände auf mehreren Geräten in Echtzeit synchronisieren, wenn Firebase konfiguriert ist.
- Dieselben Werkzeuge ohne Firebase lokal im Browser nutzbar halten.
- Bedienoberflächen für Mobilgeräte, Desktop und Presenter-/Beameransichten bereitstellen.
- Neue reguläre Apps über eine einzige Registry in Dashboard, Routing und Lazy Loading integrieren.
- Fachlogik, Darstellung und Persistenz so trennen, dass Änderungen lokal nachvollziehbar bleiben.

### 1.2 Bewusste Grenzen

- Es gibt keinen Application Server und keine Cloud Functions; Hosting, Anonymous Auth, Firestore und die Realtime Database des Live-Buzzers bleiben im Spark-Tarif nutzbar. Ein Abrechnungskonto darf nicht verknüpft werden. Einzige Ausnahme ist der zustandslose KI-Proxy für Codenames als eigenes Vercel-Projekt (Abschnitt 9.6); er speichert nichts und kennt keine Firebase-Zugangsdaten.
- Es gibt keine persönlichen Konten, appübergreifenden Besitzerrollen oder Mandanten. Live-Buzzer bindet ausschließlich seine Rundensteuerung an eine Host-UID.
- Anonymous Auth identifiziert eine Browsersitzung. Abgesehen von der Host-UID des Live-Buzzers entstehen daraus keine fachlichen Rollen.
- LocalStorage ist Fallback und Cache, keine vollständige Offline-Synchronisation oder Konfliktauflösung.
- Die Anwendung ist in der aktuellen Sicherheitskonfiguration für einen privaten Hub gedacht, nicht für sensible oder mandantengetrennte Daten.
- Der Abend-Hub `Schlag den XYZ` besitzt nur eine clientseitige Zugangsschranke; sie ist keine Sicherheitsgrenze.
- Öffentliche Lobbys besitzen keine Rollen: alle anonym authentifizierten Geräte dürfen ihren gemeinsamen App-Zustand bearbeiten.

## 2. Produktlandkarte und Routen

Das Dashboard unter `/` zeigt die elf Apps des Haupt-Hubs. Die Registry in `src/apps/registry.ts` ist die einzige Quelle für Metadaten, Routen und Lazy Loader aller regulären Apps; Apps mit `hub: 'evening'` erscheinen stattdessen im PIN-geschützten Abend-Hub `Schlag den XYZ` unter `/schlag-den-raab`, dessen Hub-Seite explizit geroutet ist.

| Bereich | Route | Registrierung | Kernzweck |
| --- | --- | --- | --- |
| Dashboard | `/` | Shell/Router | Einstieg, QR-Code und App-Kacheln |
| Glücksrad | `/apps/decision-wheel` | Registry | Gewichtete Zufallsauswahl |
| Coinflip | `/apps/coinflip` | Registry | Münzwurf mit Verlauf |
| Fortschritts-Dashboard | `/apps/progress-dashboard` | Registry | Ereignisbasierte Punktestände und Zeitverlauf |
| Scoreboard | `/apps/scoreboard` | Registry | Personen-, Team- und Änderungswertung |
| Live-Buzzer | `/apps/live-buzzer` | Registry | Transaktionssicherer Quiz-Buzzer |
| Kostümwettbewerb | `/apps/voting` | Registry | Anonyme QR-Abstimmung mit Auswertung und Archiv |
| Sushi Map | `/apps/sushi` | Registry | Besuchte Länder und Bundesländer |
| Random Number Generator | `/apps/randomizer` | Registry | Zufällige Ganzzahl in einem Bereich |
| SK Anderten Turnier-App | `/apps/swiss-tournaments` | Registry | Swiss-, Rundenturnier-, Hand-and-Brain- und Mario-Kart-Turniere |
| Nächste Frage | `/apps/next-question` | Registry | Quizkarten mit verdeckter Antwort |
| Triathlon-Tracker | `/apps/triathlon-tracker` | Registry | Bestleistungen, Trainingsplanung und Leistungsentwicklung |
| Abendstand | `/schlag-den-raab/abendstand` | Registry | Zwei-Personen-Abendwertung im Abend-Hub |
| Codenames | `/schlag-den-raab/codenames` | Registry | Wortratespiel mit KI-Hinweisgeber im Abend-Hub |
| Abend-Hub „Schlag den XYZ“ | `/schlag-den-raab` | explizite Sonderroute | PIN-geschützter zweiter App-Hub |
| Lobbys | `/lobbies` | explizite Sonderroute | Öffentliche Räume erstellen und betreten |
| Lobby-Dashboard | `/lobbies/:lobbyId` | explizite Sonderroute | Alle regulären Apps innerhalb eines isolierten Raums |
| Lobby-App | `/lobbies/:lobbyId/apps/:appId` | Registry plus Lobby-Kontext | App-Zustand einer Lobby |
| Lobby-Verwaltung | `/lobby-admin` | explizite Sonderroute | PIN-geschützte Übersicht, Gerätehistorie und Löschung |
| Link-Sammlung | `/links` | explizite Sonderroute | Versteckte, nummerierte Linkliste in Gruppen |

Alle App-Seiten werden lazy geladen. Das Dashboard stößt das Vorladen einer App bei Fokus, Hover oder Touch an. Firebase Hosting muss unbekannte Pfade auf `/index.html` umschreiben, damit direkte App-URLs funktionieren.

## 3. Globale Produktanforderungen

### 3.1 Shell und Navigation

- Die Shell zeigt Branding, die Hauptnavigation (App Hub, `Schlag den XYZ`, Lobbys) und ein Menü mit Sprache („Englisch“/„Deutsch“) und Farbschema („Dark mode“/„Light mode“). Die Lobby-Verwaltung ist als sekundäre Aktion im Kopf der Lobby-Seite erreichbar.
- Ab 768 px steht die Hauptnavigation als Pill mit gleitender Markierung mittig in der Kopfzeile. Darunter liegt sie als Icon-Leiste fest am unteren Rand; der Kopf trägt links Marke oder Zurück-Pill und rechts die Insel aus Seitenaktionen und Menü. Apps markieren den Eintrag ihres Hubs, App-Seiten also „App Hub“.
- Das Farbschema (hell/dunkel) gilt global für Shell, Dashboard und alle Apps. Ohne gespeicherte Wahl startet es hell; eine Auswahl wird unter `bengtstoolbox.colorScheme` gespeichert und als Klasse `dark` auf `document.documentElement` gesetzt. Ein Inline-Skript in `index.html` setzt sie vor dem ersten Rendern. Der Wechsel liegt im Menü. Farben laufen über die Tokens in `src/styles/globals.css`; Druckausgaben bleiben hell.
- Jede reguläre App erhält Titel, Beschreibung, Status, Icon, URL und Lazy Loader ausschließlich über die Registry.
- Sonderrouten dürfen nur verwendet werden, wenn ein Bereich bewusst nicht als normale Dashboard-App erscheint.

### 3.2 Sprache und Formatierung

- Unterstützte Sprachen sind Deutsch (`de-DE`) und Englisch (`en-GB`).
- Deutsch ist die Standardsprache.
- Die Auswahl wird unter `bengtstoolbox.language` in LocalStorage gespeichert und auf `document.documentElement.lang` gespiegelt.
- Beide Übersetzungskataloge müssen dieselben flachen Keys enthalten.
- Sichtbare UI-Texte, ARIA-Texte, Dialoge, Toasts und Empty/Error States laufen über `useI18n()`.
- Gespeicherte Eigennamen und fachliche Benutzereingaben werden nicht übersetzt.
- Datum, Uhrzeit und Zahlen werden über `Intl` mit der aktiven Locale formatiert.

### 3.3 Presenter-Modus

- Apps mit zuschauerrelevanter Ausgabe verwenden den gemeinsamen `PresenterLauncher`.
- Der Presenter ist ein read-only Fullscreen-Overlay; die normale Page bleibt die Steuerfläche.
- Ein einzelner View startet direkt, mehrere Views werden zuerst in einem Auswahlfenster angeboten.
- Der Modus versucht Browser-Fullscreen, bleibt aber als Overlay nutzbar, wenn Fullscreen blockiert wird.
- Escape beziehungsweise der sichtbare Beenden-Button schließen den Presenter und stellen den Fokus wieder her. Der Dialog hält den Tastaturfokus im Presenter und sperrt die Bedienung des Hintergrunds.
- Presenter verwenden aktuell: Glücksrad, Coinflip, Fortschritts-Dashboard, Scoreboard, Live-Buzzer, Sushi Map, Randomizer und Turnier-App.

### 3.4 UX und Barrierefreiheit

- Der erste Screen einer App zeigt das Werkzeug und keine Marketing-Landingpage.
- Die Oberfläche muss ab 320 Pixel Breite ohne unkontrolliertes horizontales Seiten-Scrolling funktionieren; fachlich breite Tabellen dürfen einen eigenen Scrollcontainer besitzen.
- Icon-only Buttons brauchen einen zugänglichen Namen.
- Formfelder brauchen sichtbare oder programmatisch verknüpfte Labels.
- Lade-, Leer-, Fehler- und lokaler Modus müssen verständlich darstellbar sein.
- Destruktive Aktionen benötigen eine angemessene Bestätigung.
- Farbe darf nie der einzige Informationsträger sein.
- Frei wählbare App-Farben verwenden den gemeinsamen Farbkreis. Pointer-Bewegungen zeigen eine lokale Vorschau; Loslassen beziehungsweise ein Pfeiltastenschritt übergibt den kanonischen `#RRGGBB`-Wert direkt an die App. Ein separater Bestätigungsbutton ist nicht erforderlich.
- Seiten-Reiter (`Tabs`) sind Unterstrich-Reiter: Alle Labels bleiben sichtbar, der aktive Reiter ist fett mit Unterstrich in der Primärfarbe, und bei Platzmangel scrollt die Reiterzeile mit Maskenverlauf und hält den aktiven Reiter sichtbar. Reiter mit Icon (Turnier, Triathlon) teilen sich unter 768 px die Zeile gleich breit mit dem Icon über dem Label, ab 768 px steht das Icon neben dem Label. Icon-Varianten segmentierter Auswahlen zeigen unter 430 px nur das aktive Label, ab 430 px alle Labels. Die Gesamtbreite bleibt beim Wechsel stabil; die kompakte Variante reserviert den längsten Namen. Zugängliche Namen und ein nach Größenänderungen ausgerichteter Auswahlindikator bleiben erhalten. Datum und Uhrzeit verwenden die gemeinsamen Picker und bleiben per Tastatur eingebbar.
- Auswahlfelder unterscheiden sich durch eine dezente Fläche und ein Listenfilter-Icon von Texteingaben. Team Gelb verwendet eine eigene gelbe Teamfarbe.
- Aufklappbereiche teilen eine rechts angeordnete Chevron-Anzeige, die den geöffneten Zustand durch Drehung kennzeichnet. Auf Seitenebene sind sie Akkordeon-Abschnitte (`DisclosureSection`) ohne Karte: eine Linie darüber, dann Schaltzeile und Inhalt.
- Tastaturfokus verwendet eine klare Kontur. Dialog-Schließen besitzt 44 px Bedienfläche mobil und 36 px ab 640 px.
- Globale Typografie verwendet Manrope Variable und semantische `type-*`-Rollen aus `src/styles/globals.css`; Feldlabels und kleine Hinweise teilen 12/16 px, Abschnitts- und Dialogtitel 20/24 px.
- Oberflächen bleiben standardmäßig kompakt und verzichten auf erklärende Untertitel. Untertitel werden nur auf ausdrücklichen Produktwunsch oder für notwendige Status- und Fehlermeldungen ergänzt.
- Gemeinsame App-Bausteine: Jede App beginnt mit `AppPageHeader`: In der Shell steht eine Zurück-Pill mit Pfeil, Icon und Titel (wo er nicht passt, optional als `shortTitle`), die gemeinsam zum Hub führt; Seitenaktionen (mobil als Icon-Buttons) stehen rechts, unter 768 px in der Insel vor dem Menü, die beim Wechsel mit ihnen wächst und schrumpft. Die eine Primäraktion einer Seite legt `ShellLeadAction` unter 768 px als gefüllten runden Knopf vor die Insel; ab 768 px bleibt sie als Button in der Seite. Die `h1` bleibt für Screenreader in der Seite, der Status als Textzeile, nie als Button-Attrappe. Hubs zeigen links die Marke. Unter `sm` liegt der Presenter im Menü. Der Kopf blendet beim Herunterscrollen aus und beim Hochscrollen oder Shift+Tab wieder ein; angeheftete Elemente richten sich über `--shell-offset` danach. Unter 768 px hat der Kopf keine eigene Fläche: Der Inhalt läuft unter den schwebenden Pillen durch, auf Hubs verschwindet beim Scrollen die Marke, und nur über angehefteten Elementen bleibt ein Streifen in Seitenfarbe. Mit Maus oder Touchpad ist die Scrollbar schmal, und ihr Streifen bleibt immer frei, damit Seiten beim Wechsel nicht seitlich springen. Browserverhalten: Zurück schließt zuerst den obersten Dialog, Zurück und Vorwärts stellen die Scrollposition auch nach nachladendem Inhalt wieder her, und der Tab-Titel nennt App oder Hub. Strg/⌘+S sendet das Formular des vordersten Dialogs ab, Strg/⌘+Z löst „Rückgängig“ des sichtbaren Toasts aus (`undoToast`), eigene Feldmeldungen ersetzen die Sprechblase des Browsers, und `ContextMenuArea` öffnet Zeilenaktionen per Rechtsklick oder Langdrücken. Zahlenfelder zeigen keine Pfeile, Autofill behält die Feldfläche, und Glücksrad, Buzzer und Presenter halten den Bildschirm wach und laden beim Herunterziehen nicht neu. Hinweise, lokaler Modus und Sync-Fehler verwenden `Notice` (Icon und ein Satz auf weicher Tönung, ohne Rand), Ranglisten `RankRow`, Leerzustände `EmptyState` ohne Kasten.
- Toasts erscheinen einzeln oben rechts unter der Kopfzeile (mobil über die volle Breite), vollflächig getönt: Erfolg dunkelgrün, Fehler dunkelrot, sonst in der Primärfarbe. Aktionen wie „Rückgängig“ sind getönte Knöpfe; ein Schließen-Kreuz und Wischen beenden sie vorzeitig.
- Die Markenpalette folgt CoRe: Navy `#003049` als Primärfarbe, Hellblau, Creme und Grau als Flächen und Orange als Akzent, nie als Kachelfläche; Text in Orange nutzt die dunklere Stufe `--brand-accent-strong`. Die App-Hubs zeigen Apps als randlose Poster in diesen Flächentönen mit Icon, Illustration und Titel.
- Ein Rahmen pro Ebene: Seitenabschnitte stehen ohne Karte direkt auf dem Seitengrund, mit `AppSection`-Überschrift oder, als einziger Inhalt eines Reiters, ganz ohne Überschrift. Tabellen und Verlaufslisten tragen ihren eigenen Rahmen; Bühnen wie Münze oder Würfelergebnis sind weiße, gerahmte Flächen. Karten bleiben für Objekte (Spieler-, Fragekarten), Kennzahlkacheln, Ausschnitte wie die Sushi-Karte und Gruppen wie Turnierrunden. Löschen ist im Ruhezustand ein ruhiger Icon-Button, Rot erscheint erst in der Bestätigung. Kompakte Farbwähler sind runde Farbpunkte.

## 4. Persistenz- und Synchronisationsvertrag

### 4.1 Betriebsarten

Die Firebase-Initialisierung gilt als vollständig, wenn mindestens API-Key, Auth-Domain, Projekt-ID und App-ID vorhanden sind.

**Realtime-Modus:**

1. Der Client meldet sich anonym an.
2. `useFirestoreDoc` oder `useFirestoreCollection` abonniert Firestore einschließlich Pending-Metadaten.
3. Schreibaktionen werden als geordnete optimistische Reducer auf den letzten bestätigten Stand angewendet und zusätzlich im LocalStorage-Cache gesichert.
4. Danach wird Firestore mit `updatedAt: serverTimestamp()` geschrieben. Gewöhnliche Writes verwenden Firestores Offline-Queue, Netzwerk-Retry und Reconnect. Änderungen an gemeinsam gespeicherten Listen lesen dagegen den aktuellen Serverstand in einer Transaktion und benötigen eine Verbindung.
5. Snapshots ohne `hasPendingWrites` aktualisieren die bestätigte Basis; bestätigte Schreibvorgänge übernehmen ihre eigene Mutation in Aktionsreihenfolge. Eine Snapshot-Bestätigung entfernt keine anderen ausstehenden Mutationen. Pending-Snapshots halten `isPending` aktiv.
6. Eine definitive Auth-, Rules- oder Schreibablehnung entfernt nur die betroffene Mutation, berechnet jüngere Mutationen auf der bestätigten Basis neu und fordert über einen sichtbaren Fehler zur erneuten fachlichen Aktion auf. Die Anwendung startet keinen automatischen Retry.
7. Ein fehlendes Cache-Dokument belegt keine serverseitige Abwesenheit. Defaults werden erst nach einem bestätigten Server-Snapshot angelegt; Dokumente prüfen die Abwesenheit zusätzlich in einer Transaktion. Leere Offline-Snapshots lassen vorhandene lokale Daten sichtbar. `hasServerSnapshot` trennt diese Lesebereitschaft von der Freigabe automatischer Einrichtung.

**Lokaler Modus:**

- Fehlt die Konfiguration, liefern dieselben Hooks Daten ausschließlich aus LocalStorage.
- Die lokale User-ID wird einmal erzeugt und unter `app-hub:local-user-id` gespeichert.
- Storage-Lese-, Schreib-, Lösch-, Serialisierungs- und ID-Fehler werfen nicht. Fachliche Schreibfehler rollen den optimistischen Zustand sofort zurück.
- Es gibt keine geräteübergreifende Synchronisation.

### 4.2 Gemeinsame Interfaces

| Bedarf | Interface | Verhalten |
| --- | --- | --- |
| einzelner Dokumentzustand | `useFirestoreDoc<T>` | `data`, `save`, `merge`, Loading, Pending, typisierter Fehler und Realtime-Flag |
| geordnete Elemente | `useFirestoreCollection<T>` | Setzen, Mergen, einzeln oder gesammelt Löschen, Sammelspeichern und Leeren; Pending, typisierter Fehler und Standardreihenfolge `position` |
| Nutzerkennung | `useAnonymousSession` | Firebase UID oder für den Seitenlauf stabile lokale Fallback-ID sowie typisierter Fehler |
| Lobby-Verzeichnis | `useLobbyDirectory` | Öffentliche Liste, Default-Lobby und transaktionssichere Erstellung |
| Aktive Lobby | `useActiveLobby` | Lobby aus dem Route-Kontext; außerhalb immer `default` |
| Live-Buzzer-Zustand | `useRealtimeDatabaseDoc<T>` | Realtime-Abonnement, lokaler Cache, verbindungsabhängige Transaktionen und typisierte Fehler; keine Firestore-Offline-Queue |

LocalStorage-Schlüssel beginnen mit `app-hub:doc:`, `app-hub:collection:` beziehungsweise für Live-Buzzer mit `app-hub:realtime:` und enthalten den vollständigen kanonischen Pfad.

`merge`, `mergeItem` und `saveItems` akzeptieren neben festen Werten pure Updater. Im Realtime-Modus werden diese in einer Transaktion auf den aktuellen Serverstand angewendet, im lokalen Modus auf den lokalen Zustand. Listen-Updater verwenden stabile IDs und müssen bereits angewendete Aktionen ohne Duplikate oder Umordnung erkennen. Fehlende Dokumente beziehungsweise Collection-Elemente werden durch einen Updater-Merge nicht neu angelegt. Pfade und gespeichertes Datenformat bleiben unverändert.

Erwartete Persistenzfehler verwenden einen nicht werfenden Rückgabewert. Auch der Fehlerzustand im Hook enthält dieselbe `SyncError`-Instanz:

```ts
type SyncResult<T = void> =
  | { ok: true; value: T; error: null }
  | { ok: false; value: T; error: SyncError }
```

`SyncError` trägt stabile Felder für `source`, `operation`, `code` und `retryable`; Oberflächen übersetzen ausschließlich den Code und zeigen keine rohen Firebase-Texte. Fehler werden je Quelle gehalten. Ein erfolgreicher Remote-Write löscht deshalb keinen weiterhin bestehenden Storage-Fehler, und ein bestätigter Snapshot löst nur den Snapshotfehler.

### 4.3 Kanonische Firestore-Pfade

Nur Live-Buzzer nutzt zusätzlich Realtime Database: `live-buzzer/lobbies/{lobbyId}` enthält Zustand und Spieler, `live-buzzer/clock/{uid}/{connectionId}` private Uhrmessungen. Die Pfade stehen ebenfalls in `src/lib/firebase/paths.ts`, der Transport in `useRealtimeDatabaseDoc`. Es gibt keine eigene Firebase-Initialisierung oder Anmeldung. Ein noch leerer Buzzer-Bereich übernimmt bestehende Firestore-Daten einmalig, ohne die Originale zu löschen; danach gibt es keine parallelen Firestore-Writes. Die übrigen Apps und ihre Firestore-Struktur bleiben unverändert. Fehlende Realtime-Konfiguration und Zugriffsfehler werden angezeigt und lösen keinen stillen lokalen Fallback aus.

Firestore-Pfade dürfen nur in `src/lib/firebase/paths.ts` definiert werden.

| App | Dokumente | Collections |
| --- | --- | --- |
| Randomizer | `apps/randomizer/state/default` | – |
| Glücksrad | `apps/decision-wheel/state/default` | – |
| Coinflip | `apps/coinflip/state/default` | – |
| Nächste Frage | `apps/next-question/state/default` | – |
| Abendstand | `apps/schlag-den-raab/sessions/default/state/default` | – |
| Live-Buzzer, nur Quelle der einmaligen Übernahme | `apps/live-buzzer/sessions/default/state/default` | `.../players` |
| Scoreboard | `apps/scoreboard/sessions/default/state/default` | `.../players`, `.../teams`, `.../scorings`, `.../events` |
| Fortschritts-Dashboard | `apps/progress-dashboard/sessions/default/state/default` | `.../players`, `.../datasets` |
| Kostümwettbewerb | `apps/voting/sessions/default/state/default` | `.../people`, `.../rounds`, `.../ballots` |
| Sushi Map | `apps/territory-map/sessions/default/state/default` | `.../players`, `.../datasets` |
| Turnier-App | `apps/swiss-tournaments/sessions/default/state/default` | `.../tournaments` |
| Triathlon-Tracker | `apps/triathlon-tracker/sessions/default/state/default` | `.../planned-trainings`, `.../actual-trainings` |
| Codenames | `apps/codenames/state/default` | – |
| Link-Sammlung | `apps/link-collection/state/default` | – |

Alle Hooks verwenden außerhalb eines Lobby-Kontexts weiterhin `default`. In einer Lobby kapseln sie ihre Daten unter `lobbies/{lobbyId}/apps/{appId}/...`; Metadaten liegen in `lobbies/{lobbyId}`, Gerätezugriffe in `lobbies/{lobbyId}/devices/{uid}`. Beim Anlegen einer Lobby werden keine App-Daten aus der globalen oder einer anderen Lobby kopiert; beim ersten Öffnen entsteht ausschließlich der spezifizierte Erstzustand der jeweiligen App. Die globale Lobby behält bewusst alle bestehenden `apps/...`-Pfade und benötigt keine Datenmigration.

### 4.4 Öffentliche Lobbys

- Firebase Anonymous Auth ist die Geräteidentität; es gibt keine Konten, Passwörter, Besitzer- oder Teilnehmerrollen.
- Lobbycodes bestehen aus sechs Großbuchstaben/Ziffern ohne `0`, `O`, `1` und `I`. Eine Firestore-Transaktion verhindert Kollisionen.
- Lobby- und Gerätenamen sind auf 60 beziehungsweise 40 Zeichen begrenzt.
- Jedes Gerät darf ausschließlich `devices/{request.auth.uid}` schreiben. Erster und letzter Zugriff werden gespeichert; `lastSeenAt` wird clientseitig höchstens alle fünf Minuten aktualisiert.
- Alle authentifizierten Geräte dürfen eine aktive Lobby sowie ihre App-Zustände lesen und bearbeiten. Die Gerätehistorie ist technisch ebenfalls für authentifizierte Clients lesbar, wird aber nur hinter der clientseitigen Verwaltungs-PIN angezeigt.
- `default` ist sichtbar und nicht löschbar. Benutzerdefinierte Lobbys werden beim Entfernen mit einem Löschmarker dauerhaft deaktiviert; ihre Unterdaten bleiben gespeichert, sind durch Rules aber nicht mehr les- oder beschreibbar und ihr Code wird nicht wiederverwendet.
- Ohne Firebase bleiben die globalen Apps lokal nutzbar; Lobby-Liste, Erstellung und Verwaltung melden die fehlende Konfiguration.

### 4.5 Konsistenz und Fehler

- Schreibvorgänge sind lokal optimistisch. Der Mutationskoordinator hält den letzten serverbestätigten Snapshot und rebaset überlappende Mutationen deterministisch.
- Ein fehlerhafter LocalStorage-Cache verhindert im Realtime-Modus nicht den Remote-Write, bleibt aber sichtbar. Im lokalen Modus führt derselbe Fehler zum sofortigen Rollback.
- `SyncBatch` und `commitSyncBatch(stage)` bilden gezielte Mehrspeicher-Aktionen ab. Der Stage-Callback ist synchron; die optimistische Änderung beginnt erst nach dem Firestore-Limit- und lokalen Serialisierungs-Preflight.
- Realtime-Batches verwenden genau einen authentifizierten Firestore-`writeBatch`, bei Updatern stattdessen eine Transaktion mit allen Lesezugriffen vor den Writes. Sie scheitern oberhalb von 500 Writes vor der optimistischen Änderung und werden nicht in nichtatomare Teilbatches zerlegt.
- Im lokalen Modus werden die bisherigen Raw-Werte gesichert. Bei Teilfehlern werden sie bestmöglich kompensiert und anschließend erneut eingelesen; ein gescheiterter Ausgleich wird als `rollback-failed` sichtbar.
- Batches werden nur für erkannte Fachinvarianten eingesetzt: Scoreboard-Lebenszyklus und abhängige Team-/Archivdaten, Turnier-Lebenszyklus samt aktivem Nachfolger, Archivieren und Zurücksetzen im Fortschritts-Dashboard sowie denormalisierte Spieleränderungen der Sushi Map. Andere Schreibfolgen bleiben sequenziell und prüfen jedes `SyncResult`.
- Der Live-Buzzer erfasst Buzzes parallel je Spieler in Realtime Database und entscheidet das Endergebnis transaktional. Rundenwechsel verwenden einen Updater auf dem aktuellen Serverstand.
- Ereignislisten im Fortschritts-Dashboard und der Sushi Map sowie Optionen und Verläufe von Glücksrad, Coinflip und Randomizer werden auf dem aktuellen Serverstand geändert. Das Fortschritts-Dashboard archiviert und leert den aktuellen Datensatz atomar mit dessen neuesten Server-Ereignissen. Diese Aktionen benötigen im Realtime-Modus Internet; Offline-Lesen und der rein lokale Modus bleiben erhalten.
- Auth-, Rules-, Netzwerk-, Snapshot- und Storagefehler werden als `SyncError` an das jeweilige Feature weitergereicht.
- Features dürfen keine eigenen Firebase-Apps, Auth-Flows oder separaten LocalStorage-Fallbacks einführen.

## 5. App-Spezifikationen

### 5.1 Glücksrad

**Zweck:** Optionen verwalten und proportional zu einem Gewicht zufällig auswählen.

- Initial existieren drei Optionen mit Gewicht `1` und Farben aus der globalen Palette.
- Optionen können hinzugefügt, umbenannt, eingefärbt, gewichtet und entfernt werden.
- Gewichte werden auf ganze Zahlen gerundet und sind mindestens `1`.
- Leere Anzeigetexte fallen auf `Option {n}` zurück.
- Die Gewinnchance entspricht `Gewicht / Summe aller Gewichte`.
- Das Drehergebnis wird vor der Animation erzeugt und nach dem visuellen Abschluss gespeichert.
- Eine Drehung dauert 4,4 Sekunden plus 150 Millisekunden Settle-Zeit.
- Letztes Ergebnis und maximal fünf Verlaufseinträge werden gespeichert.
- Der Verlauf kann gelöscht; alle Optionen können auf die drei Beispiele zurückgesetzt werden.
- Der Presenter zeigt Rad, Ergebnis und Verlaufsumfang.

### 5.2 Coinflip

**Zweck:** fairer Zwei-Seiten-Münzwurf mit sichtbarer Animation.

- Seiten sind `Kopf` und `Zahl`.
- Wenn verfügbar, wird `crypto.getRandomValues` verwendet; andernfalls `Math.random`.
- Die Münze absolviert sechs volle Rotationen; die Animation dauert 1,7 Sekunden plus 120 Millisekunden Settle-Zeit.
- Ergebnis, Zeitstempel, letztes Ergebnis und maximal zehn Verlaufseinträge werden gespeichert.
- Der Verlauf kann vollständig zurückgesetzt werden.
- Der Presenter zeigt das letzte Ergebnis und die fünf neuesten Verlaufseinträge.

### 5.3 Random Number Generator

**Zweck:** zufällige Ganzzahl in einem frei wählbaren inklusiven Bereich.

- Standardbereich ist `1` bis `6`.
- Eingaben werden auf Ganzzahlen abgerundet; ungültige Werte fallen auf `1` beziehungsweise `6` zurück.
- Vertauschte Grenzen werden automatisch als kleinere und größere Grenze gespeichert.
- Die Ziehung ist inklusiv: Minimum und Maximum können beide auftreten.
- Die Zufallsquelle ist `Math.random`.
- Letztes Ergebnis und maximal fünf Verlaufseinträge werden gespeichert.
- Der Verlauf kann gelöscht werden, ohne den Bereich zurückzusetzen.
- Der Presenter zeigt Bereich, letztes Ergebnis und Verlauf.

### 5.4 Nächste Frage

**Zweck:** Quizkarten nacheinander präsentieren, ohne die Antwort vorzeitig zu zeigen.

- Der statische NDJSON-Datensatz enthält 5.044 Fragen in zehn Kategorien.
- Jede Frage benötigt ID, Kategorie, Frage und Antwort; ungültige Datensätze verhindern das Laden.
- Ausgeliefert werden nur diese vier Felder; weitere Metadaten bleiben in der Quelldatei.
- Der Katalog wird beim Öffnen der App als gehashtes NDJSON-Asset geladen und langfristig per HTTP sowie für die laufende Sitzung im Speicher gecacht. Ohne Service Worker bleibt Offline-Nutzung nach einem erfolgreichen Abruf best-effort; ein nicht verfügbarer Katalog zeigt einen wiederholbaren Fehlerzustand.
- Gespeichert werden Kartenposition und Sichtbarkeit der Antwort, nicht der Fragenkatalog.
- Vor und Zurück laufen zyklisch über Anfang und Ende des Katalogs.
- Ein direkter Sprung verwendet eine 1-basierte Kartennummer und begrenzt sie auf den gültigen Bereich.
- Jeder Kartenwechsel verbirgt die Antwort wieder.
- Die primäre Aktion zeigt zuerst die Antwort und wechselt beim nächsten Auslösen zur folgenden Frage.
- Pfeil links wechselt zurück; Pfeil rechts führt die primäre Aktion aus. Andere editierbare Felder und Tastenkombinationen mit Modifiern bleiben von diesen Shortcuts ausgenommen.

### 5.5 Scoreboard

**Zweck:** Personen und Teams während eines Spieleabends bewerten.

- Der erste Start erzeugt ein direkt nutzbares Einzel-Scoring mit zwei Spielern sowie zwei vorbereiteten Teams. Spieler-, Team-, Scoring- und Ereignis-IDs sind stabil und nicht aus Namen oder Positionen abgeleitet.
- Ein Scoring wertet entweder Spieler oder Teams. Die Wertungsart bleibt auch nach Buchungen ohne Punktverlust umschaltbar.
- Im Teammodus können Punkte direkt auf Teams oder auf einzelne Spieler gebucht werden. Alle Spielerpunkte zählen zum aktuell zugeordneten Team, auch nach späterer Zuordnung oder einem Teamwechsel. Ohne Team bleiben sie nur persönlich gespeichert. Direkte Teambuchungen bleiben als nicht personengebundene Korrekturen beim jeweiligen Team.
- Scores sind ganze Zahlen und dürfen negativ werden. Änderungen um `0` sowie Dezimalwerte werden blockiert.
- Jede erfolgreiche Buchung ist ein eigenes Collection-Dokument mit Scoring, Ziel-ID, Zieltyp, Name/Farbe als Snapshot, optional gutgeschriebener Team-ID, Delta und Clientzeit. Scores und Verlauf werden ausschließlich daraus abgeleitet.
- Die Eingabereihenfolge bleibt stabil. Die Spielerliste gruppiert nach fester Teamreihenfolge, sortiert innerhalb der Teams nach persönlichem Score und führt nicht zugeordnete Spieler zuletzt. Ranglisten sortieren nach Score und vergeben geteilte Ränge nach `1, 1, 3`; ab drei Zielen zeigt die UI zusätzlich relative Rangbalken mit Nullachse.
- Namen, Farben und Teamzuordnungen bleiben editierbar. Bewertete Score-Ziele können im aktiven Scoring nicht gelöscht werden; Einzel- und Teamwertung behalten jeweils mindestens zwei Ziele.
- Der vollständige Verlauf ist vollbreit und eingeklappt. Die jüngste Buchung kann im Verlauf sowie neben der Wertungsart rückgängig gemacht werden.
- „Archivieren und neu starten“ friert Spieler, Teams und Ereignisse des alten Scorings ein und startet mit derselben Aufstellung bei `0`. Archive zeigen auch die persönlichen Spielerpunkte, werten Teams anhand der eingefrorenen Aufstellung und sind umbenennbar, lesbar und samt Ereignissen löschbar.
- Automatische Scoringnamen verwenden den lokalen Starttag ohne Uhrzeit. Mehrere Scorings desselben Tages werden appweit chronologisch mit römischen Suffixen nummeriert; manuelle Namen bleiben unverändert.
- Der Presenter ist read-only und zeigt bei zwei Zielen eine große Gegenüberstellung, ab drei Zielen die Rangansicht.
- Schema-Version `2` ist ein bewusster destruktiver Schnitt: Ein erkannter Altbestand wird im aktuellen Datenraum atomar durch Initial-State, Spieler, Teams und Scoring ersetzt; alte Ereignisse werden geleert. Ein bereits gültiger V2-Bestand wird beim Öffnen erhalten.

### 5.6 Live-Buzzer

**Zweck:** mehrere Geräte als Quiz-Buzzer mit eindeutiger automatischer Gewinnerermittlung verwenden.

- Nur Live-Buzzer nutzt zusätzlich Realtime Database unter `live-buzzer/lobbies/{lobbyId}`. Bestehende Firestore-Buzzer-Daten werden einmalig kopiert; Originale und andere Apps bleiben unverändert. Kein allgemeiner Cutover.
- Der Einstieg fragt Namen, optional Team Blau/Gelb/Rot und Spielen oder Spielleitung ab. Danach erscheinen Rollenauswahl und Namensfeld nur noch über das Profil; das Rundenboard zeigt Ergebnis, kompakte Teamspalten und eigenen Buzzer. Der Verlauf ist einklappbar.
- Genau ein ausdrücklich gewähltes Gerät beansprucht die freie Spielleitung atomar über seine anonyme Firebase-Auth-UID, unabhängig von der Beitrittsreihenfolge. Realtime-Regeln verhindern Übernahme oder Löschen der belegten Host-UID und beschränken Rundenfreigabe, Sperre und globalen Uhrabgleich auf diese UID. Die Rolle bleibt bei Reload im selben Browser erhalten; es gibt keinen PIN oder Gerätewechsel.
- Die Spielleitung spielt zunächst nicht mit. „Auch mitspielen“ aktiviert ihren eigenen Spieler und erfordert einen neuen globalen Uhrabgleich. Andere Teilnehmer spielen; solange die Leitung noch frei ist, können sie diese auch nach dem Einstieg über ihr Profil beanspruchen.
- Vor der ersten Freigabe startet die Spielleitung den gemeinsamen Uhrabgleich. Aktive Geräte messen drei Server-Timestamps; die kürzeste Messung verankert ihre monotone Zeit an der geschätzten Serverzeit. Alle aktiven Teilnehmer müssen den aktuellen Abgleich bestätigen, bevor eine neue Runde freigegeben wird. Neue Spieler und Rückkehrer ohne Messung innerhalb der letzten 90 Sekunden warten auf einen neuen, ausdrücklich gestarteten globalen Abgleich. Innerhalb einer freigegebenen Abgleichgeneration erfolgen regelmäßige Messungen und Erneuerung nach Verbindungswechsel.
- Jede neue Runde besitzt eine eindeutige Kennung und eine erhöhte Rundennummer. Touch/Maus erfasst den Buzz beim Drücken, Tastatur bei Enter/Leertaste. Pro aktivem Spieler wird höchstens ein Buzz gespeichert. Der eigene Button sperrt während des Sendens und nach erfolgreicher Registrierung; bei Speicher- oder Netzwerkfehler kann erneut gedrückt werden.
- Im Firebase-Modus schreibt jeder Spieler seinen Buzz transaktional in einen eigenen Eintrag unter `state/buzzes/{playerId}`. Serverregeln prüfen Auth-UID, aktive Teilnahme, Rundenkennung, Abgleichgeneration und Server-Eingangszeit. Alte Rundenzustände und Einträge bleiben nach Reload lesbar.
- Ab dem ersten Server-Eingang gilt ein festes Sammelfenster von 800 ms. Verbundene Clients legen den Startzeitpunkt gemeinsam fest und entscheiden anschließend transaktional einmalig anhand der frühesten geschätzten Druckzeit unter den rechtzeitig eingegangenen Buzzes. Exakt gleiche Schätzungen entscheidet die Player-ID deterministisch. Der Sieger wird ohne vorläufigen Sieger, Unsicherheitswarnung oder manuelle Bestätigung angezeigt und nicht mehr geändert.
- Der Wettbewerb ist nach Ablauf des Sammelfensters gesperrt; die Anzeige folgt beim Empfang des Endergebnisses. Noch nicht erfasste Spieler können anschließend nachbuzzern. Nach dem Fenster eingegangene Buzzes stehen unter einer einzigen Trennlinie „Nach Sperre“ und können nicht gewinnen, auch wenn die Ergebnisübermittlung selbst verzögert ist. Nur Rang 1 erhält „Sieger“.
- Unterschiedliche Mobilfunklatenzen und asymmetrische Verbindungen verhindern eine garantierte physische Reihenfolge bei knappen Buzzes. Das Verfahren entscheidet automatisch mit geschätzten Druckzeiten und vertraut den Clients; es ist keine manipulationssichere Wettkampfwertung.
- Lokal wird der globale Abgleichschritt zur Freigabe ebenfalls durchlaufen, aber keine Serveruhr gemessen und kein zweites Gerät synchronisiert. Ein deutlicher Hinweis bleibt sichtbar. Maximal fünf entschiedene Runden bleiben im Verlauf; Leeren erhält das aktuelle Ergebnis und die Rundennummer. Sound und Presenter sind reine UI-Zustände.
- Spark erlaubt insgesamt 100 gleichzeitige Realtime-Database-Verbindungen inklusive Tabs, Zuschauern und Spielleitung. Vier Lobbys mit jeweils 20 Spielern plus Spielleitung passen in dieses Verbindungslimit; Speicher- und Übertragungskontingente gelten zusätzlich. Kontingentüberschreitung aktiviert keine kostenpflichtige Subscription.

### 5.7 Fortschritts-Dashboard

**Zweck:** wiederkehrende Ereignisse pro Person erfassen und als Stand sowie Zeitreihe darstellen.

- Initial existieren fünf Personen mit stabiler Position, Farbe und Standardereignis `Bier`.
- Ereignistypen sind Plus, Minus, Wein, Bier, Schnaps und Trichter.
- Wein, Bier und Trichter zählen standardmäßig `1`; Schnaps zählt `0,5`.
- Events speichern Personensnapshot, Farbe, Delta, Icon, Zeit und Position.
- Der Score wird chronologisch aus Events berechnet und niemals unter `0` abgesenkt.
- Namen, Farben und Standard-Getränkeicon einer Person sind editierbar.
- Das Entfernen einer Person löscht vorhandene Events nicht; Archive können Personen daraus rekonstruieren.
- Eventzeit, Icon und Wert können korrigiert; Events können gelöscht werden.
- Ein Datensatz besitzt Name, Diagrammtitel, Einheit, Status und Events.
- Änderungen der Einheit aktualisieren einen noch automatisch abgeleiteten Diagrammtitel mit.
- „Archivieren und neu starten“ kopiert den aktiven Datensatz mit Datumsnamen ins Archiv und erzeugt einen leeren aktiven Datensatz. Mehrere Archive desselben lokalen Tages erhalten chronologische römische Suffixe; manuelle Namen bleiben unverändert.
- Archive können umbenannt und gelöscht werden; ihre ganze Kopfzeile klappt Diagramm und Rangliste mit Podiumsfarben auf.
- Die aktive Seite zeigt das interaktive Zeitdiagramm ohne eigene Box auf der Seite; es zeichnet in Pixeln der tatsächlichen Breite mit runden Achsenwerten und vollen oder halben Uhrzeiten. Die Rangliste steht ab Desktop-Breite daneben, sonst darunter; dort bleibt das Diagramm angeheftet, solange die Rangliste läuft. Podiumsfarben erscheinen nur auf Plätzen mit Punkten.
- Die Führung steht im Seitenkopf neben dem Presenter; ohne Punkte führt niemand.
- Eingetragen wird über einen zentralen Knopf, unter der Rangliste beziehungsweise mobil fest am unteren Rand. Der Dialog wählt bewusst ohne Vorauswahl Person, Getränk und Menge (Mengen ¼, ½, 1, 2 und 3); das gewählte Getränk wird als Standard der Person gespeichert.
- Personen, Farben und Einheit werden in einem eingeklappten Bereich verwaltet.
- Der Presenter zeigt Stand, Führung, Eventzahl und Gesamtscore.

### 5.8 Sushi Map

**Zweck:** Sushi-Besuche in Weltländern und deutschen Bundesländern Personen zuordnen.

- Kartenräume sind Weltkarte mit 244 Territorien und Deutschlandkarte mit 16 Bundesländern. England, Nordirland, Schottland und Wales sind eigenständige Weltterritorien; das Vereinigte Königreich ist nicht zusätzlich auswählbar.
- Initial existieren Bengt, Paul und `Sushi-Tourist 3` mit unterschiedlichen Farben.
- Die ersten drei Personen der sortierten Spielerliste können unabhängig von Positionslücken nicht entfernt werden; weitere Touristen sind anleg- und löschbar. Farben bleiben für alle Personen änderbar.
- Je Lobby existiert genau ein veränderlicher Event-Datensatz mit der festen Dokument-ID `dataset-current`; es gibt weder Archive noch weitere aktive Datensätze.
- Eine bestätigte leere Datensatz-Collection erzeugt genau diesen leeren `dataset-current`. Während der initiale Snapshot lädt, fehlschlägt oder das Dokument fehlt, bleiben Claims, Events und Spieleränderungen gesperrt; ein lokaler Ersatzdatensatz wird niemals gespeichert.
- Vorhandene Welt-Events mit der früheren Territoriums-ID `gb` werden nach dem Laden des jeweiligen Lobby-Datensatzes einmalig zu England (`gb-eng`) migriert. Bis zum erfolgreichen Migrationsschreibvorgang bleiben Datensatzänderungen gesperrt.
- Ein Besuch speichert Karte, Territorium, Personensnapshot, Farbe, Zeit und Position als Event.
- Ein Bundesland-Besuch legt für dieselbe Person mit demselben Zeitpunkt zusätzlich einen Welt-Besuch für Deutschland (`de`) an, sofern diese Person an diesem Tag noch keinen hat; das gilt beim Eintragen und beim Korrigieren eines Bundesland-Events. Die Ableitung wirkt nur in diese Richtung, „Unbesucht“ und Löschen bleiben kartenlokal.
- Der aktuelle Claim eines Territoriums stammt aus dessen jüngstem lokalen Kalendertag.
- Mehrere Personen können am selben jüngsten Tag gemeinsame Owner desselben Territoriums sein.
- Gemeinsame Owner werden in stabiler Reihenfolge durch adaptive diagonale Farbstreifen dargestellt. Pro Territorium passt mindestens ein vollständiger Owner-Zyklus; sichtbare Einzelstreifen sind höchstens etwa drei Pixel breit.
- „Unbesucht“ löscht alle Events des jüngsten Claim-Tages dieses Territoriums, nicht die ältere Historie.
- Eventdatum, Person und Territorium können korrigiert; einzelne Events können gelöscht werden.
- Namens- und bestätigte Farbänderungen aktualisieren die Events von `dataset-current`.
- Die Rangliste zählt pro Person alle aktuell gehaltenen Welt- und Deutschland-Claims.
- Zehn Achievements werden für alle Personen aus der Besuchshistorie abgeleitet, unter anderem Afrika, Deutschland, Nordics, Balkan, Amerika, Pazifik, Microstates, Japan und Berlin.
- Im globalen Datenraum verlangt jede Änderung die Bearbeitungs-PIN (siehe [Abschnitt 10](#10-sicherheitsgrenze)): Besuche eintragen, korrigieren oder löschen sowie Touristen anlegen, umbenennen, umfärben und entfernen; der Bearbeitungsmodus der Rangliste fragt sie beim Öffnen ab. Ansehen, Karte, Achievements, Rangliste und Presenter bleiben frei. Anlage von Startdaten und die `gb`-Migration laufen ohne PIN. Lobby-Datensätze sind nicht geschützt.
- Die Punktzahl ist initial ausgeklappt, die Achievements sind initial eingeklappt; beide Zustände und die aktive Karte werden je Lobby im App-State synchronisiert. Ohne Freischaltung wirken diese Ansichtswechsel im globalen Datenraum nur lokal.
- Die Karte unterstützt Tastaturauswahl, Pointer-Drag sowie stufenlosen Pinch-, Mausrad- und Trackpad-Zoom zwischen `1` und `1024`; die Zoomknöpfe springen zur nächsten Zweierpotenz. In der Übersicht scrollt ein Finger die Seite und laufendes Seitenscrollen über der Karte bleibt Seitenscrollen. Welt- und Deutschlandkarte teilen dieselbe Kartenhöhe.
- Der Presenter zeigt aktive Karte, Claims, Legende und Rangliste.

### 5.9 SK Anderten Turnier-App

**Zweck:** kleine Turniere mit Paarungsgenerierung, Ergebnissen, Rangliste, Archiv und Export verwalten.

#### Gemeinsames Turniermodell

- Formate sind `Swiss`, `Round Robin`, `Hand and Brain` und `Mario Kart`.
- Spieler besitzen Namen, optionales Rating, initialen Seed, Status und Eintrittsrunde.
- Statuswerte sind aktiv, inaktiv und zurückgezogen. Zwischen allen drei Werten kann frei gewechselt werden; nur aktive Spieler werden neu ausgelost. Overrides können ab einer bestimmten Runde gelten.
- Seeding nach Rating sortiert absteigend. Der Modus „zufällig“ verwendet aktuell eine stabile Hash-Reihenfolge aus Name und Rating.
- Eine Runde ist `draft` oder `completed`. Bei Mario Kart können mehrere Draft-Runden als aktive Lobbys parallel bestehen; die übrigen Formate verändern nur die jüngste Draft-Runde.
- Eine Runde kann erst abgeschlossen werden, wenn alle Pairings vollständig gewertet sind.
- Neue aktive Turniere archivieren alle vorher aktiven Turniere.
- Reset archiviert eine Kopie und setzt Runden, Fortschritt und Spielerstatus des aktiven Turniers zurück.
- Automatische Turniernamen verwenden den lokalen Starttag ohne Uhrzeit. Mehrere Turniere desselben Tages werden formatübergreifend chronologisch mit römischen Suffixen nummeriert; manuelle Namen bleiben unverändert.
- Turniere und Archive können als Ranglisten-CSV exportiert und über die Druckansicht als PDF ausgegeben werden.
- Der Presenter zeigt die aktuelle Rangliste.

#### Ergebnisse und Rangfolge

- Standardresultate sind `1-0`, `0-1`, `½-½` und kampflose Siege.
- Bye-Wertungen sind `1`, `0,5` oder `0` und werden nur in der Übersicht eingestellt. Eine Änderung gilt ab der laufenden Draft-Runde und passt deren vorhandene Byes unmittelbar an; abgeschlossene Runden behalten ihre Bye-Wertung.
- Eine Draft-Runde beeinflusst die Rangliste erst ab dem ersten eingetragenen Partieergebnis. Automatische Bye-Wertungen allein aktivieren sie nicht; danach wird die gesamte Runde einschließlich offener Pairings und Byes berücksichtigt.
- Nicht-Mario-Kart-Rangfolge: Punkte, Buchholz, Sonneborn-Berger, Siege, direkter Vergleich, initialer Seed.
- Mario-Kart-Rangfolge: Turnierpunkte, Siege, bessere Durchschnittsplatzierung und direkter Vergleich. Vollständig gleiche sportliche Werte teilen sich den Rang nach `1, 1, 3`; Seed und Name stabilisieren nur die Anzeige.
- Ergebniskorrekturen dürfen eine noch ungewertete aktuelle Draft-Runde neu generieren; die UI muss davor warnen.
- Manuell fixierte Pairings bleiben bei einer Regenerierung erhalten, solange sie gültig sind. Mario-Kart-Fixierungen beziehen sich stattdessen auf eine noch nicht erzeugte zukünftige Lobby.

#### Swiss

- Runde 1 paart obere gegen untere Seed-Hälfte.
- Spätere Runden bilden Scoregruppen, verwenden bei Bedarf Floater und minimieren Punktdifferenzen.
- Wiederholungen werden vermieden, solange eine vollständige wiederholungsfreie Paarung existiert. Eine separate vollständige Paarungssuche sichert dies unabhängig von der begrenzten Scoregruppenoptimierung ab.
- Ist das nicht möglich, wird ein Vereins-Fallback mit harter Warnung erzeugt.
- Bei ungerader Spielerzahl erhält eine Person ein Bye. Bevorzugt werden wenige bisherige Härten, niedriger Score und niedriger Seed; die Policy kann Neueinsteiger schützen.
- Farben werden auf Wechsel, Serien von drei gleichen Farben und Gesamtdifferenz optimiert.

#### Round Robin

- Der Grundplan verwendet das Berger-System; bei ungerader Spielerzahl entsteht ein Dummy-Slot mit Bye.
- Ein oder mehrere Durchgänge sind möglich; Folgedurchgänge invertieren Farben.
- Die geplante Rundenzahl ergibt sich aus aktiven Spielern und Durchgängen. Danach können flexibel einzelne zusätzliche Runden oder weitere vollständige Durchgänge gespielt werden.
- Spieleränderungen werden durch Reparatur-Pairings ergänzt; bis 16 Spieler kann eine begrenzte exakte Suche verwendet werden.
- Innerhalb eines Durchgangs wird jedes Paar höchstens einmal angesetzt; beim Weiterspielen erhöht sich die Zielzahl der Begegnungen entsprechend.

#### Hand and Brain

- Ein vollständiges Brett besteht aus vier verschiedenen Personen: je Hand und Brain auf Weiß und Schwarz.
- Der Generator gruppiert vorrangig nach Score und optimiert Teampaarungen, Rollenwechsel und Farbausgleich.
- Wiederholte Team-gegen-Team-Konstellationen sind harte Warnungen; wiederholte Partner oder Rollen sind Hinweise.
- Restklassen werden behandelt: bei Rest `1` oder `3` entsteht ein Bye, bei Rest `2` zusätzlich eine Einzelpartie.
- Bye und Einzelpartie werden gemeinsam als Härten fair verteilt.

#### Mario Kart

##### Fachbegriffe

| Begriff | Bedeutung |
| --- | --- |
| Wertungsrunde | Fachlicher Durchlauf, in dem jeder teilnahmeberechtigte Fahrer höchstens eine Wertung erhält. Eine Wertungsrunde kann sich über mehrere Lobbys erstrecken. |
| Lobby | Ein einzelnes Mario-Kart-Rennen mit genau vier Fahrern. Die Bezeichnung `2.1` meint die erste Lobby mit offenen Wertungen für Wertungsrunde 2. |
| Wertung | Zuordnung einer Lobbyteilnahme zu genau einer Wertungsrunde. Nur abgeschlossene Wertungen beeinflussen Turnierpunkte, Siege und Durchschnittsplatz. |
| Füller | Fahrer, der eine nicht volle Lobby ergänzt und dessen Ergebnis bereits einer späteren Wertungsrunde zugerechnet wird. |
| Extra | Fahrer, dessen Teilnahme derzeit keiner Wertungsrunde zugeordnet ist. Das Ergebnis bleibt ungewertet, bis eine spätere Bonus-Wertungsrunde es gegebenenfalls übernimmt. |
| Aktive Lobby | Ausgeloste, noch nicht vollständig gewertete Lobby. Ihre Fahrer sind für weitere aktive Lobbys reserviert. |
| Geschlossene Lobby | Lobby mit vier gültigen, eindeutigen Platzierungen. Sie reserviert keine Fahrer mehr und kann kontrolliert korrigiert werden. |

- Eine technische Runde entspricht genau einer Lobby mit exakt vier Fahrern. Die fachliche Wertungsrunde und die laufende Lobby werden als `Lobby 2.1` dargestellt.
- „Neue Lobby“ erzeugt pro Klick genau eine Aufstellung. Mehrere Lobbys dürfen aktiv sein, aber kein Fahrer darf gleichzeitig in zwei aktiven Lobbys sitzen.
- Aktive Wertungszuweisungen werden bereits für weitere Auslosungen berücksichtigt, beeinflussen Turnierpunkte, Siege und Durchschnittsplatz aber erst nach dem Abschluss.
- Die Auswahl priorisiert die älteste offene Wertungsrunde, ähnliche Turnierpunkte, wenige Gegnerwiederholungen, faire Füllereinsätze und ähnliche Durchschnittsplätze. Der Seed entscheidet nur die letzte deterministische Sortierung.
- Fehlen Fahrer für eine volle Lobby, werden Fahrer mit ihrer Wertung für die nächste geplante Wertungsrunde vorgezogen. Diese Füller werden dort nicht erneut eingeplant.
- Genau eine zukünftige Lobby kann mit zwei bis vier eindeutigen Fahrern fixiert werden. Die ausgewählten Fahrer warten aufeinander, bis sie aktiv und nicht anderweitig reserviert sind; andere Lobbys können währenddessen weiterlaufen. Freie Plätze werden regulär ergänzt. Fixierte Fahrer erhalten keine zusätzliche Wertung und tragen den Füller-Hinweis nur dann zusätzlich, wenn ihre nächste Wertungsrunde tatsächlich vorgezogen wird.
- Erst wenn keine weitere geplante Wertungsrunde existiert, ergänzen echte Extras mit `scoringCycleNumber: null` die Lobby. Extras bleiben bis zu einer möglichen späteren Bonus-Wertungsrunde ohne Turnierwertung.
- Beim Start einer Bonus-Wertungsrunde bleibt die konfigurierte Rundenzahl unverändert. Geeignete frühere Extras werden chronologisch rückwirkend dieser Bonusrunde zugeordnet und alle Wertungsstatistiken neu abgeleitet.
- Platzierungen werden als Zahlen `1` bis `24` erfasst und müssen innerhalb einer Lobby vollständig und eindeutig sein. Für Turnierpunkte und Siege zählt ihre relative Reihenfolge unter den vier menschlichen Fahrern; der tatsächliche Platz bleibt für den Durchschnitt erhalten. Mit der vierten gültigen Platzierung schließt die Lobby automatisch, Ranglisten und Turnierfortschritt werden unmittelbar aktualisiert.
- Geschlossene Lobbys können lokal bearbeitet und nur mit vier gültigen Plätzen atomar gespeichert werden; spätere Aufstellungen bleiben unverändert.
- Nur die jüngste vollständig ergebnislose aktive Lobby darf neu erzeugt oder gelöscht werden. Neu erzeugen übernimmt zwischenzeitliche Neuzugänge und Statusänderungen; eine enthaltene Fixierung bleibt erhalten.
- Inaktive und zurückgezogene Fahrer bleiben ausgeschlossen, bis sie reaktiviert werden. Währenddessen verpasste Wertungsrunden werden bewusst übersprungen und nicht nachgeholt; eine bereits aktive Lobby bleibt bis zum Neu-Erzeugen unverändert.
- Späteinsteiger erhalten ab ihrer Eintrittsrunde höchstens eine Wertung pro verbleibender konfigurierter Wertungsrunde. Der Turnierabschluss wird pro Wertungsrunde aus abgeschlossenen, übersprungenen und vor Eintritt liegenden Zuweisungen abgeleitet und benötigt keine Bonus-Lobby.
- Turnierpunkte nach relativer Platzierung der wertenden Fahrer: 4er `1 / 0,7 / 0,3 / 0`, 3er `1 / 0,5 / 0`, 2er `1 / 0`; ein einzelner wertender Fahrer neben Extras erhält `1`.
- Pro Fahrer kann optional ein Bier markiert werden. Die Markierung bleibt auch nach Lobbyabschluss direkt änderbar und beeinflusst weder Platzierung noch Lobby-Lebenszyklus. Gleiche Bieranzahlen teilen sich ebenfalls den Rang nach `1, 1, 3`.
- Rangliste, Presenter, Druckansicht und CSV verwenden dieselbe sportliche Reihenfolge und weisen physische sowie wertende Rennen getrennt aus.

#### Warnmodell

Pairings tragen harte oder weiche Warnungen. Abgedeckt werden unter anderem fehlende/inaktive/mehrfach verwendete Spieler, Wiederholung, Scoregruppen-Floater, zu große Punktdifferenz, Farbe, wiederholte Hand-and-Brain-Teams und -Rollen, unausgeglichene Mario-Kart-Lobbys sowie erneute Bye-Zyklen.

### 5.10 Triathlon-Tracker

**Zweck:** Bestleistungen für Schwimmen, Radfahren und Laufen verfolgen, Training manuell planen und seine Entwicklung nachvollziehen.

#### Betriebsmodell und Ansichten

- Ein Tracker gehört zum globalen oder aktuellen Lobby-Datenraum und verwendet die gemeinsamen Firestore-Hooks samt lokalem Fallback. Optionales Gewicht, Ruhepuls, HRmax und die Plantempi liegen im State-Dokument; Planungen und absolvierte Einheiten liegen in getrennten Collections. Rekorde und Hochrechnungen werden aus Rohdaten abgeleitet und nicht gespeichert.
- Im globalen Datenraum verlangt jede Änderung die Bearbeitungs-PIN (siehe [Abschnitt 10](#10-sicherheitsgrenze)): Planungen und absolvierte Einheiten anlegen, bearbeiten, verschieben und löschen, Wochenkopien übernehmen sowie Gewicht, Ruhepuls, HRmax und Plantempi ändern. Die Abfrage erscheint erst beim Speichern; Eingaben bleiben beim Abbrechen erhalten. Alle Ansichten und die Vorschau einer Wochenkopie bleiben frei. Lobby-Datensätze sind nicht geschützt.
- Die Tabs `Planung`, `Rekorde`, `Statistik` und `Tagebuch` trennen in dieser Reihenfolge Planung, Bestleistungen, Auswertung und Erfassung. `Planung` ist die Einstiegsansicht; unter dem Kalender liegen aktuelles Gewicht, Ruhepuls, HRmax und Plantempi als kompakte Tabelle mit den Abschnitten Körperwerte und Plantempo (Pace und km/h als Spalten), auf `Rekorde` die Kontextfilter. Jeder Tab beginnt mit einer Überschrift auf gleicher Höhe: Planungszeitraum, `Bestleistungen`, `Leistungsentwicklung` und `Absolvierte Trainings`. `Statistik` wird nach dem Seitenaufbau im Leerlauf geladen und vorberechnet und bleibt danach im Hintergrund erhalten. Diagramme werden lazy geladen.
- Metrische Einheiten, `Europe/Berlin` und Montag als Wochenbeginn gelten durchgehend. Schwimmen trennt 25-m-Becken, 50-m-Becken und Freiwasser; Radfahren Ergometer und Outdoor; Laufen Straße und Laufband. Bahn zählt zur Straße, auch bei bereits gespeicherten Einträgen. Die Kontextauswahl in Trainingseingabe, Rekorden und Statistik verwendet Dropdowns. Neue Einheiten beginnen auf 50-m-Becken, Ergometer und Laufband; Rekorde zeigen zuerst 50-m-Becken, Ergometer und Laufband, die Statistik 50-m-Becken, Ergometer und Straße. Ältere Einträge ohne Kontext gelten als 50-m-Becken, Ergometer und Straße. Jede Disziplin hat app-weit genau ein Icon (Wellen, Rad, Fußstapfen); Varianten wie Gehen erhalten kein eigenes.

#### Gemessene Rekorde

- Rekorde verwenden die gesamte bisherige Historie im gewählten Kontext, standardmäßig alle Trainings, umschaltbar auf markierte Maximaltests oder Wettkämpfe. Diese Auswahl verändert nicht die Laufform und die automatische Modellwahl für Hochrechnungen.
- Zeitrekorde erfordern positive Dauer und exakt die Zieldistanz: Schwimmen 200/400/750/1.500 m, Rad 20/40/90/180 km, Laufen 1/5/10 km, Halbmarathon (21.097,5 m) und Marathon (42.195 m). Leistungsrekorde über feste Dauern gibt es nicht.
- Ganze Einheiten liefern keine Bestzeiten beliebiger Teilstrecken. Belastungsphasen von Intervallen zählen mit ihrem Durchschnittstempo für jede Zieldistanz bis zu ihrer Länge; solche Rekorde zeigen wie alle anderen nur ihr Datum. Hochgerechnete Teilstrecken sind keine gemessenen Rekorde. Läufe mit Steigung sind keine Laufrekorde. Fehlt ein gemessener Rekord, steht die Hochrechnung wie ein Rekord in der Zielzeile und trägt `*` (`**` außerhalb gemessener Distanzen); neben einem gemessenen Rekord erscheint sie klein mit Stern. Ohne beides erscheint `—`. Ein Tooltip am Stern erklärt die Markierung; unter den Rekordkarten steht keine Legende. Rekordkarten zeigen nur Ziel, Zeit, Pace (beim Rad km/h), Datum und Hochrechnung; Modellname, Datenbasis, Ankerzahl und Hinweise auf fehlende Daten stehen dort nicht.
- Jede Zielzeile bietet eine Testeingabe mit vorausgewählter Disziplin, Kontext, Distanz oder Dauer und Testmarkierung. Bestehende Rekorde öffnen ihren ursprünglichen Eintrag; nach dem Speichern geht es mit erhaltenem Rekordkontext zurück zu `Rekorde`.

#### Planung und Trainingseingabe

- Planungen und absolvierte Einheiten können außer Schwimmen, Rad und Laufen auch `Krafttraining` sein. Es trägt nur Datum, optionale Startzeit, Dauer und bei Planungen ein Label, erscheint grau mit Hantel-Icon und zählt zur Gesamtzeit von Woche, Kalender und Tagebuch. Es ist keine Disziplin: keine eigene Kachel, kein Kontext, keine Distanz-, Puls-, RPE- oder Leistungswerte, keine Rekorde; ein eigener Diagrammanteil nur in der Wochenzeit des Volumendiagramms.
- Planungen enthalten Datum, optionale Startzeit, Disziplin samt Laufvariante, optionale Dauer/Distanz und ein Label mit höchstens 40 Zeichen. Bei Laufen und Gehen ergänzt das jeweilige Plantempo die fehlende Größe, solange nur Dauer oder Distanz eingegeben ist; der abgeleitete Wert erscheint grau und wird beim Überschreiben zur Eingabe. Lockere Läufe verwenden das Plantempo Zone 2; bei Schwelle und VO2max laufen die Belastungsphasen des Intervallschemas (siehe unten) im Plantempo Schwelle und die übrige Zeit in Zone 2. Tempo-Läufe planen mit der mittleren Geschwindigkeit aus Zone 2 und Schwelle. Standards sind 10:00 min/km (6 km/h) für Gehen, 7:00 min/km (≈ 8,57 km/h) für Zone 2 und 6:00 min/km (10 km/h) für die Schwelle; gekoppelte Felder in min/km und km/h erlauben 2 bis 30 km/h. Eine in km/h eingegebene Geschwindigkeit wird exakt gespeichert, eine Pace in min/km auf ganze Sekunden. Lauf- und Gehen-Planungen können eine Steigung von 0 bis 40 % tragen; `Als erledigt eintragen` übernimmt sie und wählt dann das Laufband. `Als erledigt eintragen` öffnet die Trainingseingabe mit Datum, Startzeit, Disziplin, Variante, Dauer und Distanz des Plans. Ein Plan gilt als erledigt, solange eine absolvierte Einheit desselben Tages, derselben Disziplin und Variante existiert; mehrere gleichartige Pläne verbrauchen Einheiten in Planreihenfolge. Der Status wird abgeleitet und nicht gespeichert; eine Erfüllungswertung gibt es nicht.
- Monats- und Wochenkalender zeigen ausschließlich geplante Einheiten; die Woche ist vorausgewählt. Einzelne Pläne lassen sich als bearbeitbare Kopie übernehmen oder per Drag-and-drop verschieben. Das Datumsfeld ermöglicht dieselbe Verschiebung per Tastatur und mobil. Wochenkopien erhalten den Wochentag, benötigen eine Vorschau und dürfen vorhandene Einheiten duplizieren. Geplant wird über das Plus in der Tagesecke; leere Tage haben keine eigene Planfläche.
- Mobil zeigt der Monat ein Datumsgitter mit Tagesagenda und die Woche eine vertikale Agenda aller Tage mit der Wochensumme oben. Von 768 bis 1023 Pixeln stehen sieben Wochentage mit Kopfzeile nebeneinander und die Wochensumme darunter; ab 1024 Pixeln gleicht die Woche der obersten Monatswoche mit Datumskästen und Wochensumme daneben, wie im Desktop-Monat. Heute, Vor/Zurück und die kompakte Datumsauswahl in Standard-Buttonhöhe stehen in Woche und Monat oben in der Navigation. Der Datumskasten von heute und eines ausgewählten Tags ist getönt umrandet; die Spalte von heute ist leicht hinterlegt, bis 1023 Pixel auch ihr Kopf. Wochen nennen überall ihre ISO-Kalenderwoche (KW); die Wochensumme zeigt Gesamtzeit mit Trainingsanzahl sowie die Zeiten je Disziplin und für Krafttraining. Datumsfelder zeigen bis zu drei Punkte in den Farben der geplanten Einheiten. Planungen erscheinen als vollständig in der Sportfarbe gefüllte Termin-Chips; dafür gibt es dunklere Füllfarben, auf denen weiße Schrift WCAG AA erfüllt.
- Absolvierte Einheiten benötigen Datum, Disziplin und mindestens positive Dauer oder Distanz. Optional sind Startzeit, Kontext, Durchschnittspuls, Durchschnittsleistung, RPE von 1 bis 10 per Auswahlliste und Testmarkierung. Ohne gemessene Leistung zeigt das Leistungsfeld bei Laufen und Gehen eine aus Lauf-Äquivalent und Gewicht geschätzte Laufleistung (1,04 W je kg und m/s), beim Rad eine aus Tempo und Gewicht mit Standard-Straßenphysik geschätzte Leistung; Schätzungen werden nicht gespeichert und sind nie Rekorde oder Modellanker. Puls, RPE, Steigung und Leistung stehen in dieser Reihenfolge. Laufen kennt die Variante `Gehen` statt einer eigenen Disziplin: Sie zählt zum Laufvolumen, ist aber kein Anker für Rekorde oder Hochrechnungen. Auf dem Laufband nehmen Laufen und Gehen optional eine Steigung von 0 bis 40 % auf; andere Kontexte und Disziplinen haben keine. Manuell aufgebaute Intervalle enthalten Belastungs-/Pausenabschnitte mit Dauer/Distanz und optional Puls/Leistung; sie werden nicht per Textparser erzeugt.
- Je zwei positive Angaben aus Dauer, Distanz und Durchschnittspace berechnen die dritte Größe. Die beiden zuletzt manuell bearbeiteten Felder sind maßgeblich; unvollständige Eingaben leeren den abgeleiteten Wert. Pace gilt beim Schwimmen pro 100 Meter, sonst pro Kilometer; außer beim Schwimmen steht daneben die gleichwertige Geschwindigkeit in km/h. Gespeichert werden Dauer und Distanz. Trainingseinträge werden nicht aus dem Plantempo vorbefüllt.
- Dauer akzeptiert `m:ss`, `h:mm:ss` und Dezimalminuten, auch für Planungen und Intervalle. Bearbeiten erhält die Sekunden. Hauptmesswerte stehen direkt im kompakten Dialog, Intervalle sind aufklappbar. Normale Trainingseinträge öffnen nach dem Speichern das Tagebuch; allgemeine Neueingaben verwenden den Standardkontext.
- Ungültige Eingaben verhindern das Speichern. Abweichende Intervallsummen gegenüber Gesamtdauer/-distanz sind ein Hinweis und blockieren nicht; eine Summe wird nur verglichen, wenn jede Phase den Wert hat. Einheiten bleiben bearbeitbar und löschbar.
- Lauf-Intervalle sind eine Phasentabelle, die schon während des Trainings ausfüllbar ist: Phasen wechseln strikt zwischen locker (Einlaufen, Erholung, Auslaufen) und Intervall, beginnend locker; ein Auslaufen ist optional. Je Phase gelten Dauer, Tempo in km/h (leer übernimmt das Tempo der vorigen gleichartigen Phase, 0 bedeutet Stehen) und Puls am Phasenende. Ein Schema aus Einlaufen, Anzahl, Intervall, Erholung und Auslaufen erzeugt die Zeilen; geplante Läufe mit „N×M min“ in der Bezeichnung öffnen bereits mit Tabelle und füllen die Erholung auf die Plandauer auf. Schwelle und VO2max öffnen bei `Training eintragen` wie bei `Als erledigt eintragen` immer mit Tabelle: aus „N×M min“, sonst aus einem einzelnen „M min“-Block, sonst aus dem Standardschema (Schwelle 3×10 min, VO2max 4×4 min); Distanztests wie „Test 5 km“ bleiben durchgehend. Eine im Dialog erzeugte, unbearbeitete Tabelle folgt einem Wechsel von Intensität, Variante oder Disziplin; neu erzeugt wird nur, solange weder Dauer, Distanz noch Testmarkierung eingegeben sind. Gespeicherte Einheiten werden nicht umgebaut. Intervall-Läufe haben keine Steigung, auch nicht auf dem Laufband. Intervalle lassen sich paarweise ergänzen und entfernen; Gesamtdauer und, sobald jede Phase ein Tempo hat, Distanz ergeben sich aus der Tabelle. Schwimmen und Rad behalten die freie Abschnittsliste.
- Läufe tragen in Plan und Training eine Intensität: Locker (Zone 2), Tempo (zügiger Dauerlauf ohne Intervalltabelle, etwa mit einer Gruppe), Schwelle oder VO2max; ohne Angabe gilt locker, Gehen ist immer locker. `Als erledigt eintragen` übernimmt sie. Schwelle und VO2max starten die Tabelle mit 15 min Einlaufen; Schwellen-Erholungen dauern etwa 1 min je 5 min Belastung (1–3 min), VO2max-Erholungen 3 min, kürzere Wiederholungen so lang wie die Belastung, und das Auslaufen füllt die Plandauer auf, mindestens 5 min. Die ausgeklappte Tagebuchzeile zeigt die Intensität.

#### Tagebuch, Volumen und Statistik

- Das Tagebuch ist eine Tabelle mit Kopf (Training, Datum, Dauer, Distanz, Pace/Tempo, Ø Puls), auch mobil. Zeilen sind über die volle Breite in der Sportfarbe getönt wie der Kopf der Rekordkarten, mit dunklerem Icon ohne eigene Fläche. Am Desktop steht jede Einheit in einer Zeile; mobil stehen die Werte in einer zweiten Zeile unter den Spaltenköpfen, unter 375 Pixeln ohne Ø Puls. Ein Tipp auf die Zeile klappt außer bei Krafttraining alle erfassten Werte als zweispaltiges Raster auf: Intensität, Kontext, Dauer, Distanz, Pace, Tempo, Ø Puls, RPE, Leistung, Steigung, Höhenmeter und MET. Bei Intervallen folgen ein Balkenverlauf der Phasen (Breite nach Dauer, Höhe nach Tempo, beim Rad nach Leistung, sofern jede Phase eine hat) und die Phasentabelle mit Dauer und Tempo, Pace und Endpuls beim Laufen beziehungsweise Distanz, Puls und Leistung oder Pace bei Rad und Schwimmen. Filter für Disziplin, Datumsbereich und Maximaltests, umkehrbare Datumssortierung und Seiten zu 20 Einträgen erschließen die Historie. Summen zeigen Anzahl und Zeit; Summendistanz nur bei gewählter Disziplin.
- Bei vorhandenen Trainings fasst die aktuelle Woche Zeit, Distanz und Anzahl je Disziplin über den Tabs zusammen. `Statistik` ergänzt Zeitraumkennzahlen (Trainingszeit mobil in Stunden mit einer Nachkommastelle, ab 640 Pixeln minutengenau), standardmäßig Wochenzeit und umschaltbare Wochendistanz (`Zeit`/`Distanz`); Titel, Umschalter und Disziplinlegende stehen in einer Zeile, auf dem Handy zeigt die Legende nur Icons; das Volumendiagramm hat keine zusätzliche Tabelle. Die Wochenzeit führt Krafttraining als vierte Reihe in Legende und Balken; die Wochendistanz nicht. Ein Klick auf eine Disziplin der Legende zeigt nur diese. Balken nutzen volle Sportfarben mit abgerundeter Oberkante am jeweils obersten Segment, ohne graue Hover-Fläche; sie stapeln von unten Krafttraining, Laufen, Rad und Schwimmen, die Legende in umgekehrter Reihenfolge, auch nach einem Filterwechsel. Angeheftete Wochen werden umrandet, dimmen die übrigen und zeigen Bezugslinie, Achsenwert und Detailzeile mit Sport-Icons. Die Wochenbeschriftung folgt einem festen, an der jüngsten Woche verankerten Abstand.
- Unter dem Volumendiagramm folgen die Karten `Form` mit den Reitern Laufen, Rad und Schwimmen und `Belastung`; ab 900 Pixel stehen Kennzahlen links neben dem Diagramm. Bereiche sind 4 Wochen, 12 Wochen, 6 Monate, 1 Jahr und Gesamt, vorausgewählt ist Gesamt. Diagramme verwenden tatsächliche Datumsabstände. Ein Klick auf einen Punkt heftet ihn an: Fadenkreuz mit Achsenwerten, übrige Werte gedimmt, Detailzeile; weitere Punkte zeigen die Differenz zur Auswahl. Das Überfahren mit der Maus zeigt außerhalb der Punkte tageweise den Formwert und die Einheiten dieses Tages; auf Touch-Geräten wählt ein Tipp den Tag. Die Detailzeile hält ihre Höhe auch ohne Auswahl, damit die Seite beim Überfahren nicht springt. Ohne vergleichbare Einheiten bleibt jeder Formreiter als leeres Diagramm sichtbar.
- **Laufform** folgt den öffentlichen Runalyze-Formeln. Jeder Lauf auf Straße oder Laufband mit Distanz und Durchschnittspuls ergibt eine VO2max-Schätzung aus Tempo und Pulsanteil am HRmax (ohne HRmax keine Laufform); Laufbandsteigung zählt wie Höhenmeter mit 2 m Zusatzstrecke je Höhenmeter. Intervallläufe verwenden den dauergewichteten Puls ihrer Phasen, geschätzt aus den Endpulsen mit Pulskinetik erster Ordnung (τ = 60 s), und erscheinen als hohle Punkte. Die Laufform ist der dauergewichtete Mittelwert der letzten 30 Tage, multipliziert mit einem Korrekturfaktor: dem höchsten Verhältnis von Wettkampf-VO2max zu Puls-VO2max unter den drei stärksten Maximaltests. Zusätzlich zählt je Einheit die erste Belastungsphase, wenn sie mindestens 10 Minuten dauert und ihr geschätzter Durchschnittspuls mindestens 90 % des HRmax erreicht; spätere Phasen sind vorbelastet, Phasen mit Reserve unterschätzen die Leistung. Ohne solche Leistungen gilt Faktor 1. Hochrechnungen für 5 und 10 km, Halbmarathon und Marathon lösen die Daniels-Gleichungen nach der Zeit auf und dämpfen lange Ziele nach der Marathonform aus Wochenumfang (182 Tage) und langen Läufen über 13 km (70 Tage). Gehen zählt nicht.
- **Radform** schätzt die FTP in Watt aus Ergometereinheiten ab 10 Minuten mit Distanz und Durchschnittspuls und benötigt Gewicht, Ruhepuls und HRmax. Das Tempo wird über ein Flachstrecken-Leistungsmodell (CdA 0,32 m², Rollwiderstand 0,005, Rad 9 kg) zu geschätzter Leistung, über die Pulsreserve auf einen Referenzpuls normiert (auf 5 bpm gerundeter Median der Historie) und von dort linear in der Pulsreserve auf 88 % des HRmax als Schwelle skaliert. Intervalleinheiten mit mindestens zwei Phasen ab 2 Minuten und 15 W Leistungsunterschied ergeben über eine Gerade aus geschätzter Leistung und Gleichgewichtspuls einen hohlen Punkt. Fahrten, die rechnerisch 0 W ergäben, zählen nicht. Die Radform ist der Mittelwert der letzten 30 Tage; Kennzahlen sind W/kg und Hochrechnungen für 40, 90 und 180 km.
- **Schwimmen** zeigt Critical Swim Speed im 50-m-Becken als Pace je 100 m mit Wochenverlauf, Trainingspunkte und die Hochrechnung für 750 und 1.500 m. Belastungsphasen ab 200 m zählen als CSS-Anker, kürzere Technikserien nicht.
- **Belastung** zeigt Fitness (42-Tage-) und Ermüdung (7-Tage-Mittel) der Tageslast nach Banister-TRIMP aus Dauer und Pulsreserve aller Einheiten mit Puls; Frische ist ihre Differenz. Ein Tipp auf Touch-Geräten beziehungsweise das Überfahren mit der Maus zeigt die Tageswerte. Ohne HRmax entfällt die Karte.
- Historische Auswertungen verwenden nur bis zum Stichtag verfügbare Einheiten. Nachträgliche Erfassung oder Änderungen leistungsrelevanter Daten verschieben deren Verfügbarkeit auf den Erfassungs-/Änderungstag; Distanz und Leistung werden dabei getrennt berücksichtigt. Die App speichert keine vollständigen früheren Versionen bearbeiteter Trainings.

#### Hochrechnungen und Produktgrenzen

- Aktuelle Hochrechnungen für Schwimmen stehen getrennt neben Rekorden und verwenden höchstens drei Monate kontinuierlicher, kontextgleicher Einheiten; zusätzlich zählen Belastungsphasen ab 200 m. Laufen verwendet die Laufform, Rad die Radform. Markierte Maximaltests werden bevorzugt; ohne solche Daten werden Trainingsäquivalente statt zugesicherter Wettkampfzeiten ausgewiesen.
- Die stärkste Einheit je Distanz bildet die obere Leistungshülle; gleichartige Einheiten können die Datenbasis stützen, ersetzen aber keine unterschiedlichen Anker. Individuell angepasste Distanzmodelle benötigen mindestens drei Anker mit ausreichender Distanz- und Dauerstreuung. Hochrechnungen und Extrapolationen bleiben mit `*` beziehungsweise `**` markiert; nicht gestützte Ziele bleiben leer.
- **Laufen:** Hochrechnungen aus der Laufform (siehe Statistik) für alle Rekorddistanzen; ohne HRmax oder ohne Lauf mit Puls in den letzten 30 Tagen bleiben sie leer. Straße und Laufband werden gemeinsam ausgewertet, weil der Puls die Belastung normiert.
- **Schwimmen:** Critical Swim Speed aus starken 200-/400-m-Leistungen, bei zwei markierten Maximaltests direkt, sonst mit mindestens einer zusätzlichen Stützeinheit. Stützwerte müssen innerhalb von 10 % der CSS-Schätzung liegen. Ersatzweise gilt ein individuelles Potenzgesetz mit mindestens drei gestreuten Ankern und höchstens 10 % Leave-one-out-Fehler. Rekordziele liegen höchstens beim Vierfachen der längsten Ankerstrecke; CSS über 1.500 m aus 400-m-Ankern bleibt ausdrücklich eine Extrapolation.
- **Radfahren:** Hochrechnungen aus der Radform für alle Rekorddistanzen: Die Zielzeit ist die Distanz geteilt durch das Flachstrecken-Tempo bei einem Anteil der FTP von 0,95 (20 km), 0,88 (40 km), 0,75 (90 km) und 0,70 (180 km). Sie verwenden Fahrten des gewählten Kontexts; ohne Gewicht, Ruhepuls, HRmax oder Fahrt mit Puls in den letzten 30 Tagen bleiben sie leer.
- Die Statistik verwendet als Hauptkennzahlen die Laufform, die Radform und Critical Swim Speed. Dreimonatsfenster, Fehlergrenzen und Extrapolationslimits sind konservative Produktregeln, keine statistischen Konfidenzintervalle.
- Es gibt keine Gewichtshistorie, automatische Trainingsplanung, wiederkehrenden Termine, Planerfüllungsmodelle, zusätzlichen Disziplinen, Coaching-/Gesundheitsempfehlungen, Wearable-/Strava-Anbindung, Live-Tracking, Datenimport/-export oder globalen Reset.

#### Quellen der Leistungsmodelle

Die Modelle beruhen auf diesen fachlichen Grundlagen; die Oberfläche verlinkt sie nicht:

- [Runalyze: VO2max](https://runalyze.com/help/article/vo2max) und [Marathonform](https://runalyze.com/glossary/marathon-shape): Laufform aus Puls und Tempo, Korrekturfaktor, Hochrechnung nach Daniels und Gilbert.
- Banister-TRIMP und das Fitness-Ermüdungs-Modell (42/7 Tage) für die Belastung.
- [Scott et al. (2024)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10875687/): Critical Swim Speed aus maximalen Schwimmtests.
- ACSM's Guidelines for Exercise Testing and Prescription: metabolische Gleichungen für Gehen und Laufen auf dem Laufband (MET, Lauf-Äquivalent); gültig für Gehen bis etwa 6 km/h und Laufen ab etwa 8 km/h, dazwischen genähert.
- Martin et al. (1998), Validierung eines mathematischen Modells der Radleistung: Leistung aus Luft- und Rollwiderstand für die Radform.
- Intensitätsfaktoren nach Allen und Coggan (Training and Racing with a Power Meter) und üblichen Pacing-Empfehlungen für Zeitfahren sowie Mittel- und Langdistanz-Triathlon.

### 5.11 Abendstand im Abend-Hub „Schlag den XYZ“

**Zweck:** zwei Personen über 15 aufsteigend gewichtete Spiele und bei Bedarf ein Stechen bewerten.

- Der Tab „Schlag den XYZ“ öffnet unter `/schlag-den-raab` einen zweiten App-Hub mit eigenen Kacheln. Er enthält die Registry-Apps mit `hub: 'evening'`: Abendstand (`/schlag-den-raab/abendstand`) und Codenames (`/schlag-den-raab/codenames`). Diese Apps erscheinen weder im Haupt-Hub noch in Lobbys; `/apps/codenames` leitet auf die neue Adresse weiter.
- Eine clientseitig fest codierte PIN schaltet Hub und Apps gemeinsam für die aktuelle `sessionStorage`-Sitzung frei. Dies verhindert keine technische Umgehung.
- Es existieren genau zwei Personen; Namen sind editierbar.
- Die 15 regulären Spiele tragen die Punkte `1` bis `15`; Titel sind editierbar.
- Ein Klick setzt oder entfernt den Gewinner eines Spiels und berechnet den kumulierten Score.
- Ein regulärer Sieger steht fest, sobald eine führende Person mehr als 60 Punkte besitzt.
- Der aktuelle Abend zeigt die gewonnenen regulären Spiele als 120-Punkte-Tortendiagramm: Person 1 wächst ab 12 Uhr gegen den Uhrzeigersinn, Person 2 im Uhrzeigersinn, jeweils nach Spielnummer sortiert. Die 6-Uhr-Achse markiert 60 Punkte; das Stechen verändert das Diagramm nicht. Beim Überfahren eines Stücks nennt der gemeinsame Tooltip mit Farbpunkt Spieltitel, Person, Spielnummer und Punkte und zeigt auf die Mitte des Stücks.
- Sind nach allen 15 Spielen beide Scores gleich, erscheint Spiel 16 als Stechen. Es entscheidet den Abend per Kreuz, vergibt aber keine Punkte und zählt nicht als gewonnenes Spiel.
- Reset archiviert den gesamten Abend, behält die aktuellen Spielernamen und startet mit leeren Ergebnissen.
- Automatische Archivnamen verwenden den lokalen Archivtag ohne Uhrzeit. Mehrere Archive desselben Tages erhalten chronologische römische Suffixe; manuelle Namen bleiben unverändert.
- Archive sind umbenennbar, lesbar und löschbar.

### 5.12 Kostümwettbewerb

**Zweck:** eine Party anonym per QR-Code über eine Frage wie „Bestes Kostüm“ abstimmen lassen.

- Der Hub zeigt Live-Buzzer und Kostümwettbewerb ab Tablet-Breite als zwei kleine Kacheln auf dem früheren Platz der breiten Buzzer-Kachel; mobil steht die App direkt nach dem Buzzer.
- Seitenkopf und Hub erzeugen ihren QR-Code zur Laufzeit aus der aktuellen Adresse (mit Lobby-Pfad) im runden Punktstil; es gibt keine statische QR-Datei mehr.
- Gäste melden sich beim ersten Besuch in einem zweistufigen Dialog mit Pflichtnamen und Farbe an und geben danach genau eine Stimme pro Runde ab. Eine Stimme lässt sich bis zum Ende überschreiben; eigene Stimmen sind erlaubt. Das Gerät merkt sich seine Person lokal und kann sie wechseln.
- Die Personenliste wächst selbst: Anmeldungen, von der Spielleitung angelegte Personen und beim Abstimmen eingetippte Namen. Namen werden ohne Rücksicht auf Groß- und Kleinschreibung und Leerzeichen abgeglichen; wer sich unter einem schon genannten Namen anmeldet, übernimmt diesen Eintrag.
- Jede Stimme liegt als eigenes Dokument je wählender Person unter `ballots` und trägt den Schlüssel der aktiven Runde; Stimmen anderer Runden zählen nie. Gleichstand teilt den Platz.
- Während der Runde sehen Gäste nur die Zahl der Stimmen und wer bereits abgestimmt hat. Das Ergebnis erscheint nach dem Beenden auf allen Geräten. Wer wen gewählt hat, sieht nur die Spielleitung, bis sie die Wähler für alle freigibt.
- Dieselbe clientseitige PIN wie beim Abend-Hub (gemeinsam in `src/apps/shared/adminUnlock.ts`) schaltet für die `sessionStorage`-Sitzung den Bearbeitungsmodus frei: Titel, Beenden, Wiederöffnen, Zwischenstand, Wähler-Freigabe, neue Abstimmung sowie Personen anlegen, umbenennen, umfärben und löschen. Die PIN ist keine Sicherheitsgrenze.
- Doppelte Schreibweisen werden zusammengeführt: Die Spielleitung wählt mehrere Einträge und den bleibenden Namen. Die übrigen Einträge bleiben als Alias erhalten, zählen für die Zielperson und lassen sich wieder trennen; bei zusammengeführten Wählern zählt die jüngste Stimme. Ähnliche Namen (gleicher Vorname mit Zusatz, ein abweichender Buchstabe) werden als Vorschlag angezeigt und können als verschieden markiert werden.
- „Neue Abstimmung“ archiviert die Runde mit festem Ergebnis-Snapshot und Wählern, löscht deren Stimmen und startet mit demselben Titel und denselben Personen neu; ein Stechen ist einfach eine neue Runde. „Alle löschen“ entfernt Personen und laufende Stimmen, nicht das Archiv. Archive sind aufklappbar, für die Spielleitung umbenenn- und löschbar.
- Der Presenter zeigt während der Runde QR-Code, Titel, Stimmenzahl und Wähler, danach Gewinner und Rangliste.

### 5.13 Codenames

**Zweck:** Codenames ab zwei Personen auf einem gemeinsamen Bildschirm; ein Sprachmodell gibt beiden Teams die Hinweise.

- Startkarte und Fenster „Neues Spiel“ wählen die Wortliste: „Original“ (400 Begriffe der deutschen Grundausgabe), „Duett“ (399 Begriffe der Duett-Ausgabe, ohne Überschneidung) oder „Alle Karten“. Vorausgewählt ist die Liste des letzten Spiels; bei laufendem Spiel warnt das Fenster vor dem Verwerfen.
- Der Proxy zieht 25 Begriffe ohne Wortformen desselben Begriffs; das ausgeloste Startteam bekommt 9 Karten, das andere 8, dazu 7 neutrale und ein Attentäter.
- Die Farbverteilung erreicht den Browser nie im Klartext: Der Proxy versiegelt den Spielstand mit AES-GCM, Firestore hält unter `apps/codenames/state/default` nur dieses Paket, die öffentliche Sicht und die gewählte Liste. Aufdecken, Passen und Rückgängig laufen über den Proxy; Ziele erscheinen erst in der Auflösung.
- Bei jedem Zugwechsel fragt das auslösende Gerät einen Hinweis an; andere Geräte bieten „Hinweis holen“ an. Der Systemprompt enthält Spielregeln, Hinweisregeln und Leitlinien zu Tempo und Risiko (möglichst viele Ziele bei vertretbarem Risiko, ZAHL 1 nur in Ausnahmen, Attentäter fern); dazu kommen alle offenen Begriffe nach Farbe, Kartenzahlen, eigene Reste und der Verlauf beider Teams. Das Modell antwortet per JSON-Schema mit Wort, ZAHL (1–9) und Zielen. Der Proxy prüft nur die Regeln und fragt bei einem Verstoß genau einmal nach; ein durch Rückgängig überholter Hinweis wird verworfen.
- Der OpenRouter-Schlüssel liegt nur als `OPENROUTER_API_KEY` beim Proxy. Der Dialog „KI“ zeigt, ob er hinterlegt ist, und speichert Modell (Standard `openai/gpt-6-luna`) und Denkaufwand im LocalStorage; ohne Schlüssel gibt es regelkonforme Platzhalter-Hinweise.
- Ein Toast nennt jedes Rateergebnis und bietet fünf Sekunden „Rückgängig“; Passen ist erst nach dem ersten Versuch erlaubt. Spielende zeigt Siegerdialog, aufgedecktes Brett und alle Hinweise mit gemeinten und geratenen Begriffen.

### 5.14 Link-Sammlung

**Zweck:** Nummerierte Linkliste für gedruckte QR-Codes, etwa in einem Fotobuch.

- Die Seite liegt unter `/links` als explizite Sonderroute außerhalb der Registry. Sie erscheint weder im App Hub noch in Navigation oder Lobbys und ist nur über Adresse oder QR-Code erreichbar; der QR-Dialog der Seite kodiert ihre eigene Adresse.
- Jeder Link gehört zu genau einer Gruppe mit Name und Farbe. Gruppen sind einklappbar; der Zustand gilt nur für den laufenden Seitenaufruf, beim Öffnen sind alle Gruppen offen. Gruppen ohne Links erscheinen nur im Bearbeitungsmodus.
- Die Nummer ist ein eigenes, eindeutiges Feld von 1 bis 999 und läuft über alle Gruppen. Neue Links erhalten die höchste Nummer plus eins; Löschen lässt die übrigen Nummern unverändert, damit gedruckte Verweise gültig bleiben. Links stehen je Gruppe nach Nummer, Gruppen nach ihrer kleinsten Nummer.
- Gespeichert und angezeigt werden nur `http`- und `https`-Adressen mit Hostnamen; Links öffnen in einem neuen Tab.
- Der Bearbeitungsmodus ist bewusst ohne PIN: Wer die Adresse kennt, kann Links und Gruppen anlegen, ändern und löschen. Löschen verlangt eine Bestätigung; eine Gruppe wird mit ihren Links entfernt.
- Der Zustand liegt als ein Dokument unter `apps/link-collection/state/default`; Änderungen werden auf dem aktuellen Serverstand angewendet.

## 6. Architektur

### 6.1 Systemkontext

```mermaid
flowchart TB
  B["Browser"] --> SPA["React-SPA auf Firebase Hosting"]
  SPA --> AUTH["Firebase Anonymous Auth"]
  SPA --> DB[("Cloud Firestore")]
  SPA -->|"nur Live-Buzzer"| RTDB[("Realtime Database")]
  SPA -->|"nur Codenames"| KI["KI-Proxy auf Vercel"]
  KI --> OR["OpenRouter"]
  SPA --> LS[("LocalStorage")]
  GH["GitHub Actions"] -->|"Build und Hosting-Deploy"| SPA
```

Vite baut statische Dateien, Firebase Hosting liefert sie aus. Online-Persistenz und Lobby-Verwaltung laufen direkt über Firestore-Clientzugriffe; ausschließlich Live-Buzzer verwendet zusätzlich Realtime Database. Beide verwenden dieselbe Anonymous-Auth-Sitzung und bleiben Spark-kompatibel. Ein allgemeiner Datenbank-Cutover ist damit nicht verbunden.

### 6.2 Schichten und Verantwortungen

| Bereich | Verantwortung | Darf nicht übernehmen |
| --- | --- | --- |
| `src/app` | Router, Lazy Routes, globale Provider | App-Fachlogik |
| `src/components/layout` | Shell und Dashboard | Persistenzlogik |
| `src/apps/registry.ts` | Metadaten und Loader regulärer Apps | Feature-Zustand |
| `src/apps/<app-id>` | UI, Hook, Typen und Fachlogik eines Features | eigene Firebase-Initialisierung |
| `src/apps/shared` | tatsächlich appübergreifende Modelle und Interaktionen | app-spezifische Sonderfälle |
| `src/components/ui` | generische UI-Primitiven | Geschäftslogik |
| `src/lib/firebase` | Client, Auth, Pfade, Sync und lokaler Cache | UI oder App-Regeln |
| `src/lib/i18n` | Sprache, Interpolation und Formatierung | fachliche Zustandsmigration |
| `src/lib/colorScheme` | globales Farbschema und dessen Persistenz | Farbwerte oder App-Regeln |
| `src/lobbies` | Lobby-Domain, Context, Verzeichnis, Geräte-Tracking und clientseitige Verwaltungs-UI | app-spezifische Fachlogik |
| `src/styles` | globale Tokens, Typografie, Druckregeln | Feature-Zustand |

Abhängigkeiten zeigen von Page über Feature-Hook und pure Fachlogik zur gemeinsamen Infrastruktur. Gemeinsame Infrastruktur importiert keine App.

### 6.3 Typischer Datenfluss

```mermaid
sequenceDiagram
  participant P as Page
  participant H as Feature-Hook
  participant S as Sync-Hook
  participant L as LocalStorage
  participant F as Firestore
  P->>H: semantische Nutzeraktion
  H->>S: save / merge / setItem
  S->>L: optimistischer Cache
  S->>F: Schreibvorgang + serverTimestamp
  F-->>S: Realtime-Snapshot
  S-->>H: kanonischer Zustand
  H-->>P: abgeleitete Ansicht
```

### 6.4 Architekturentscheidungen

1. **Kein globaler State-Manager:** Feature-Hooks und Firestore-Snapshots decken den aktuellen Bedarf.
2. **Keine app-eigenen Firebase-Clients:** Eine Initialisierung verhindert divergierende Auth- und Cachezustände.
3. **Registry für reguläre Apps:** Navigation, Dashboard, Routing und Code-Splitting bleiben konsistent.
4. **Explizite Sonderrouten:** Versteckte oder anders strukturierte Bereiche werden nicht künstlich in die Registry gezwungen.
5. **Feature-lokale Wiederverwendung zuerst:** Shared Code entsteht erst bei echter Mehrfachnutzung.
6. **Pure Fachlogik außerhalb React:** Besonders Turnier-, Zufalls- und Auswertungsregeln bleiben unabhängig von UI und Persistenz.
7. **Code ist Detailquelle:** Dokumentation hält stabile Verträge fest und darf keine zweite, veraltete Implementierungserzählung werden.
8. **TypeScript als gemeinsame Sprache:** Eine zweite Programmiersprache oder WebAssembly wird erst eingeführt, wenn die Performance-Baseline einen isolierten Hotspot nachweist und eine TypeScript-Lösung einschließlich Web Worker nicht genügt; weniger Quellzeilen allein rechtfertigen keine zusätzliche Toolchain.

## 7. Entwicklungsvertrag

### 7.1 Aufbau eines Features

Ein Feature besitzt nur die Dateien, die es tatsächlich benötigt:

```text
src/apps/<app-id>/
├── <AppName>Page.tsx
├── hooks/use<AppName>.ts
├── types.ts
├── logic.ts oder weitere pure Module   # optional
├── *.test.ts                           # optional, feature-nah
├── components.tsx                      # optional
├── data/                               # optional für große statische Daten
└── index.ts
```

- **Page:** Layout, Darstellung, Eingaben und Aufruf semantischer Aktionen.
- **Hook:** Zustand, Normalisierung, abgeleitete Werte, Aktionen und Persistenz.
- **Pure Module:** komplexe Regeln ohne React oder Firebase.
- **Index:** kleine öffentliche Feature-Interface.

### 7.2 Neue reguläre App integrieren

1. Kernaktion, Zustandsmodell, Lade-, Leer-, Fehler- und Wiederöffnungsverhalten festlegen.
2. Feature lokal anlegen und eine öffentliche Page über `index.ts` exportieren.
3. Bestehende UI-Primitiven, App-Layouts und echte Shared Modules wiederverwenden.
4. Persistenzbedarf als Dokument, geordnete Collection oder flüchtigen React State einordnen.
5. Neue Firestore-Pfade ausschließlich in `src/lib/firebase/paths.ts` ergänzen.
6. Sichtbare Texte in beiden Übersetzungskatalogen anlegen.
7. Reguläre App genau einmal in `src/apps/registry.ts` registrieren.
8. Mobile Bedienung, Tastatur, ARIA, Fehler, lokalen Modus und Destruktivbestätigungen prüfen.
9. Lint, automatisierte Tests, Build und risikogerechte Laufzeittests ausführen.

### 7.3 Code- und UI-Regeln

- Aktionen heißen fachlich (`addPlayer`, `finishRound`) und leaken keine Speicheroperationen in die Page.
- Initialwerte von Sync-Hooks bleiben referenziell stabil.
- Firestore-Serverzeit wird zentral geschrieben; Features dürfen ergänzende Client-ISO-Zeiten für Anzeige und Fallback speichern.
- Lucide Icons, globale Tokens und gemeinsame Controls werden bevorzugt.
- UI-Katalog: Name und kompakte Vorschau; Quellenpfade im HTML ohne Dateilinks. Keine Untertitel, Metadatenblöcke oder Prioritätswertung.
- Gemeinsame Controls im Katalog verwenden interaktive Originalkomponenten; das Icon-Inventar zeigt echte SVGs. Zustandsbeispiele zeigen ungültige Eingaben, Speichern, erhaltene Entwürfe nach Fehlern, erneuten Versuch, lange Texte und Erfolg ausschließlich mit lokalen Beispieldaten. Große Fachvorschauen bleiben statisch; Suche bleibt beim Scrollen sichtbar und die Navigation markiert den aktuellen Abschnitt. `docs/ui-elements.html` bettet die Live-Demos samt Styles und kleinen Bildern als gebautes Bundle ein und funktioniert so auch direkt als Datei; Dev-Server und Build laden stattdessen `src/uiElements.tsx`. Nach Änderungen an gezeigten Komponenten, Styles oder Übersetzungen aktualisiert `npm run docs:ui-catalog` das Bundle.
- Icon-Auswahlleisten behalten beim Labelwechsel ihre Gesamtbreite; Kennzahlen stehen über breiten Fortschrittsgrafiken.
- Feature-Layout bleibt in Komponenten; neue globale CSS-Regeln sind die Ausnahme.
- Presenter-Views bleiben read-only.
- Komplexe Regeln werden über ihr öffentliches Interface getestet; interne Implementierungsdetails sind keine eigene Testoberfläche.

### 7.4 Testsystem

Vitest läuft in einer Node-Umgebung mit isolierten Workerthreads und prüft pure Fachlogik sowie Hook-Verträge mit React-Serverrendering und gemockter Infrastruktur, ohne Browser-DOM oder Firebase-Emulator. Tests liegen feature-nah als `*.test.ts`; ausschließlich gemeinsam genutzte feste Turnier-Fixtures liegen unter `src/apps/swiss-tournaments/__tests__`. Produktion und Tests verwenden dieselben öffentlichen Interfaces. Ein Registry-Vertragstest prüft zusätzlich eindeutige IDs und Routen, die Ableitung von `href` und `routePath` sowie den Gleichstand der dokumentierten App-Routen in beiden Spezifikationsfassungen.

Die Kern-Suite umfasst:

- Golden Cases für Swiss, Round Robin, Hand and Brain und Mario Kart;
- Turnierlebenszyklus, Byes, Statuswechsel, Ergebniskorrekturen, Bonusrennen, Rangfolgen und Fortschritt;
- Randomizer, Glücksrad und Münzwurf mit injizierbaren Zufallsquellen;
- Scoreboard-Wertungen, Fortschrittsereignisse, Karten-Claims/Achievements, Quizkatalog und Schlag-den-Raab-Wertung;
- Triathlon-Eingaben, Datum/Einheiten, Rekorde, Leistungsmodelle, historische Datenverfügbarkeit, Wochenstatistik und Hook-Aktionen;
- Buzzer-Uhrschätzung, automatische Entscheidung und Hook-Aktionen;
- zentrale Pfade, Lobby-Verträge, lokalen Cache, optimistische Mutationen, Batch-Rollback und Snapshot-/Transaktionsverträge;
- Bundle-Messung, Budgetcheck, Spark-Abrechnungsprüfung, Specs-Fingerprint und deterministische Benchmark-Szenarien.

Zufällige IDs und Zeitstempel sind keine Golden Values. Fixtures verwenden feste IDs und Ergebnisse; Assertions prüfen beobachtbare Paarungen, Rollen, Punkte, Warnungen und Zustandsübergänge. Neue Zufallslogik akzeptiert eine kleine feature-lokale Zufallsfunktion und behält `Math.random` beziehungsweise Web Crypto als Produktionsstandard.

```powershell
npm test
npm run test:watch
npm run test:coverage
npm run test:firebase
npm run test:browser
```

`npm test` läuft einmalig und ist der Befehl für die schnellen Kern-Tests in CI. `npm run test:watch` dient der lokalen Entwicklung. `npm run test:coverage` erzeugt einen nicht versionierten Text- und HTML-Bericht unter `coverage/`; seine auf ausgewählte Module beschränkte Konfiguration ist kein Nachweis appweiter Abdeckung. Es gibt kein prozentuales Coverage-Gate. `npm run test:firebase` prüft Firestore- und Realtime-Database-Regeln im Emulator: Lobby-/Gerätezugriffe, atomare Ablehnungen, konkurrierende Clients, Offline/Reconnect und einmalige Buzzer-Datenübernahme sowie vier parallele Buzzer-Lobbys mit je 20 Kandidaten.

`npm run test:browser` baut die App ohne Firebase-Konfiguration nach `node_modules/.cache/browser-tests` und startet sie mit `vite preview` immer frisch auf dem eigenen Testport `127.0.0.1:5288`; ohne Dateiwatcher laden parallele Quelländerungen keine Testseite neu. Der Lauf verwendet nie einen laufenden Server wieder, weder einen Entwicklungsserver mit `.env.local` noch ein anderes Projekt; ist der Port belegt, bricht der Lauf ab. Die gemeinsame Fixture sperrt zusätzlich produktive Firebase-Hosts und lässt jeden Zugriffsversuch fehlschlagen. Die Suite führt Playwright-Chromium bei 320 und 1440 Pixel Breite aus, mit `@layout` markierte Fälle zusätzlich bei 390 und 768. Sie prüft Dashboard/Navigation, Scoreboard, Presenter/Fokuswiederherstellung, Fortschrittsdiagramme, Sushi-Karte samt Touch-Panning und UK-Migration, Turnierablauf, Buzzer-Profil/Runden sowie Triathlon-Planung, Rekorde, Modelle und Tagebuch. Gemeinsame Controls, Tastatur und sichtbare Storage-/Syncfehler sind ebenfalls abgedeckt. Ein gemeinsamer Checkpoint lässt Browser-/Konsolenfehler, äußeren Horizontal-Overflow und Axe-Verstöße gegen WCAG 2.0 bis 2.2 A/AA fehlschlagen. Berichte, Screenshots und Traces bleiben unter `playwright-report/` und `test-results/` unversioniert. Specs sind nach Apps geschnitten (`<app-id>.spec.ts`); appübergreifende Specs nennen ihre Quellpfade in `scripts/selectBrowserSpecs.mjs`. `npm run test:browser:affected` führt nur die Specs aus, die Commits und Arbeitsbaum gegenüber `origin/main` betreffen können.

Für Erweiterungen gilt:

- Vor einem neuen Fall nach derselben Verhaltensprüfung suchen und vorhandene Szenarien um fehlende Assertions oder fachlich andere Eingaben erweitern. Unabhängige Fehlerursachen bleiben getrennt diagnostizierbar.
- Die günstigste aussagekräftige Schicht wählen: Fachlogik in Vitest, Store-Aufrufverträge in gemockten Hooks, tatsächliche Rules und konkurrierende Clients im Emulator, Bedienung und Barrierefreiheit im Browser. Dieselbe Fachrechnung nicht in jeder Schicht erneut vollständig prüfen; unterschiedliche Systemgrenzen sind keine Redundanz.
- Neue Browser-Specs heißen nach der App-ID; prüft eine Spec mehrere Apps, werden deren Quellpfade in `specDependencies` ergänzt. Lange Abläufe in unabhängige Tests mit eigenem Startzustand schneiden, damit die CI-Shards ausgeglichen bleiben.
- Unmarkierte Browserabläufe laufen bei 320 und 1440 Pixel. `@layout` erhalten nur Fälle mit eigenen Layoutzweigen zwischen diesen Breiten; sie laufen zusätzlich bei 390 und 768. `@desktop` beschränkt größenunabhängige Fehler-, Zustands- und Migrationsfälle auf Desktop; `@touch` läuft auf den Touch-Projekten. Screenshot-Vorschauen ohne zusätzlichen Prüfzweck gehören nicht in die reguläre Suite.
- Erledigte Datei-/Codeentfernungen und einmalige Datenreparaturen nicht durch dauerhafte Abwesenheitsprüfungen oder Assertions auf die selbst erzeugte Fixture festschreiben. Laufende Löschaktionen und Schutz vor Datenverlust behalten Tests; Migrationen bleiben abgesichert, solange entsprechende Speicherstände vorkommen können.
- Testisolation erhalten. Laufzeitänderungen bei gleicher Node-Version, Reporterwahl und Workerzahl messen, Vitest nach einem Warmup mindestens dreimal. Während Browsermessungen keine Quelldateien ändern und bei paralleler Entwicklung für beide Stände denselben Server ohne Dateiwatcher verwenden. Timeouts, Wiederholungen und abgebrochene Läufe separat ausweisen.

Der Produktions-Build erzeugt zusätzlich einen nicht versionierten Bundle-Bericht unter `dist/performance/`. Die versionierte Referenz liegt in `benchmarks/bundle-baseline.json` und umfasst Einstieg-JavaScript, globale Styles, Firebase-Chunks, alle App-Chunks sowie die großen Fragen- und Gebietsdaten. `npm run build` vergleicht Roh- und gzip-Größen mit dieser Referenz. Pro Messwert gilt ein Regressionsbudget von 20 Prozent, mindestens aber 16 KiB roh beziehungsweise 4 KiB gzip. Neue oder verschwundene Kategorien gelten ebenfalls als bewusste Baseline-Änderung.

`npm run perf:tournament` startet ausschließlich für die Messung Vite auf Port `5180` und führt in einem gepinnten Playwright-Chromium deterministische Paarungs- und Ranglistenszenarien aus. Drei Warmups und zehn Messläufe liefern Median, p95, Maximum und Long Tasks ab 50 Millisekunden. Die Referenz in `benchmarks/tournament-baseline.json` ist ein Diagnosewert mit dokumentierter Umgebung und kein CI-Zeitbudget. `npm run perf:baseline:update` erneuert beide Referenzen ausdrücklich; normale Builds schreiben sie nie um.

### 7.5 Verifikation und Definition of Done

Mindestens für Codeänderungen:

```powershell
npm run check
```

`npm run check` bündelt Lint, Dokumentationscheck, Kern-Tests und Build; ESLint nutzt dabei einen lokalen Cache unter `node_modules/.cache/eslint/`.

Bei Firebase- oder Sync-Änderungen zusätzlich:

1. `npm run test:firebase` und ohne `.env.local` im lokalen Modus prüfen;
2. mit Firebase dieselbe App in zwei Fenstern prüfen;
3. Reload und Persistenz prüfen;
4. Auth-, Rules-, Netzwerk- und sichtbare Fehlerzustände prüfen.

Bei Änderungen der Bedienoberfläche zusätzlich gezielt die betroffenen Browserabläufe mit `npm run test:browser -- <spec>` prüfen; die vollständige Suite läuft in CI. Für angeforderte UI-/Screenshot-Reviews gilt die CSS-Pixel-Matrix 320, 360, 375, 390, 393, 412, 430, 440; Tablet 768, 820, 1024; Desktop 1280, 1440, 1920. Betroffene Breakpoints werden unmittelbar darunter/darüber, relevante Zustände und getrennte Rollenansichten ausdrücklich geprüft. Diese Review-Matrix erweitert nicht automatisch die reguläre Testsuite.

Eine Änderung ist fertig, wenn Registry oder Sonderroute korrekt, Persistenz zentral, gemeinsamer Code nicht dupliziert, UI-Zustände verständlich und Lint, Dokumentationscheck, Tests sowie Build erfolgreich sind. Dokumentation wird nur angepasst, wenn sich dauerhafter Kontext oder ein spezifiziertes Verhalten ändert.

`npm run build` umfasst den Bundle-Budgetcheck und lässt unbeabsichtigte Größenregressionen deshalb auch in den bestehenden Hosting-Workflows fehlschlagen. Laufzeitmessungen bleiben lokal, bis stabile CI-Läufe einen sinnvollen verpflichtenden Grenzwert erlauben.

`npm run docs:check` prüft lokale Dateien und Überschriftenziele aller kanonischen Markdown-Dokumente offline. Zusätzlich muss `docs/specs.html` genau einen SHA-256-Fingerprint der normalisierten `docs/specs.md` enthalten. Nach der manuellen Aktualisierung der bewusst kuratierten HTML-Lesefassung bestätigt `npm run docs:acknowledge` den neuen Markdown-Stand; der Fingerprint belegt diese Bestätigung, nicht automatisch semantische Gleichheit. Außerdem baut `docs:check` das Demo-Bundle des UI-Katalogs neu und schlägt fehl, wenn `docs/ui-elements.html` davon abweicht.

## 8. Lokale Entwicklung

Voraussetzung ist Node.js 22 oder neuer. Der reservierte lokale Port ist `5180`.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev -- --host 127.0.0.1 --port 5180 --strictPort
```

Ohne ausgefüllte `.env.local` startet die App absichtlich im lokalen Modus. Der Server bindet auch bei Firebase-Entwicklung an `127.0.0.1`; für Anonymous Auth und Realtime-Sync wird er unter `http://localhost:5180` geöffnet, weil `localhost` als lokale Auth-Domain autorisiert ist. Weitere Befehle:

```powershell
npm run lint
npm run docs:check
npm test
npm run test:watch
npm run test:coverage
npm run test:browser
npm run perf:tournament
npm run perf:baseline:update
npm run build
npm run preview
```

`npm run test:coverage` schreibt den lokalen HTML-Bericht nach `coverage/`. `npm run build` führt `tsc -b`, den produktiven Vite-Build und den Bundle-Budgetcheck aus. Vor der ersten Browser-Suite oder lokalen Browsermessung wird das zur Paketversion passende Chromium einmalig mit `npx playwright install chromium` installiert.

Lobby-Infrastruktur ergänzt `npm run test:firebase`. Die Emulator-Suite benötigt lokal Java 21 oder neuer.

## 9. Hosting und Betrieb

### 9.1 Laufzeitkonfiguration

| Variable | Zweck |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase Web-App-Konfiguration |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Web-App-Konfiguration |
| `VITE_FIREBASE_PROJECT_ID` | Firebase Web-App-Konfiguration |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Web-App-Konfiguration |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase Web-App-Konfiguration |
| `VITE_FIREBASE_APP_ID` | Firebase Web-App-Konfiguration |
| `VITE_FIREBASE_DATABASE_URL` | Realtime Database nur für Live-Buzzer; lokal `.env.local`, in Actions Repository Variable |

Lokal stehen Werte in der nicht versionierten `.env.local`; GitHub Actions liest die sechs Web-App-Werte aus Repository Secrets und die Realtime-Database-URL aus einer Repository Variable. In ein Secret gehört nur der Wert, nicht `NAME=value`.

Zusätzlich benötigt GitHub:

- Secret `FIREBASE_SERVICE_ACCOUNT_BENGTSTOOLBOX` für Hosting,
- Repository Variable `FIREBASE_PROJECT_ID=bengtstoolbox`.

Das Projekt muss im Spark-Tarif ohne verknüpftes Abrechnungskonto bleiben. Mehr Benutzer oder ausgeschöpfte Kontingente aktivieren keine Abrechnung; die betroffenen Dienste werden stattdessen begrenzt. Alle drei Deploy-Pipelines führen `scripts/checkFirebaseSpark.mjs` mit einem kurzlebigen Google-Token aus und brechen bei aktivierter Abrechnung, verknüpftem Konto oder fehlender Prüfbarkeit ab. Die Prüfung verhindert keine nachträgliche manuelle Tarifänderung durch Projektadministratoren.

### 9.2 Deploy-Pfade

| Ereignis | Workflow | Ergebnis |
| --- | --- | --- |
| Push auf `main` oder manueller Start | `.github/workflows/firebase-hosting.yml` | Live-Hosting |
| interner Pull Request | `.github/workflows/firebase-hosting-pull-request.yml` | temporärer Preview Channel |
| Backend-Änderung auf `main` | `.github/workflows/firebase-backend.yml` | Rules und Indizes |

Die Workflows verwenden Node 22.23.1. Im Live-Workflow führt `Build and deploy` nach `npm ci` Lint, Dokumentationscheck, Kern-Tests und Build aus und deployt danach sofort. Daneben vergleicht `Select browser specs` den Commit mit dem letzten vollständig erfolgreichen Live-Workflow und wählt über `scripts/selectBrowserSpecs.mjs` die betroffenen Browser-Specs: Gemeinsame Infrastruktur und unbekannte Pfade starten die volle Suite, reine Dokumentations-, Regel- und Unit-Test-Änderungen keine; ohne verwertbare Vergleichsbasis läuft alles. `Browser tests (1/3)` bis `(3/3)` führen die Auswahl in drei Shards aus, blockieren das Deployment nicht und färben den Commit bei Fehlern rot. Ein neuer Push bricht einen noch laufenden Live-Workflow ab. Playwright nutzt in CI vier Worker je Job. Pull Requests müssen die fünf stabil benannten Checks `Lint`, `Core tests`, `Firebase rules tests`, `Browser tests` und `Build` bestehen; der bestehende Check `Lint` umfasst dabei auch den Dokumentationscheck. Im Pull Request wählt `Select browser specs` die Specs gegenüber dem Basis-Commit, drei Shards führen sie aus, und `Browser tests` fasst deren Ergebnis zusammen; übersprungene Shards gelten als bestanden. Die Browser-Suite installiert ausschließlich die Chromium-Headless-Shell, läuft ohne Firebase-Secrets und lädt Bericht, Screenshots und Traces nur bei einem Fehlschlag als kurzlebiges Artefakt hoch. Die Rules-Tests verwenden Java 21. Erst danach veröffentlicht ein interner Pull Request das Build-Artefakt `dist` in einem temporären Firebase Preview Channel. Fork-Pull-Requests durchlaufen dieselben fünf Qualitätschecks ohne Secrets, ihr Preview-Deploy wird übersprungen. Das Backend-Workflow läuft nur bei Änderungen unter `firebase/**` oder an `firebase.json` und deployt zuerst Firestore-Regeln und -Indizes, danach in einem eigenen Schritt die Realtime-Database-Regeln. Das Deployment-Servicekonto benötigt dafür neben den Firebase-Regel- und Index-Rollen die Rolle „Firebase Realtime Database Admin“.

Das aktive Repository-Ruleset `main quality gate` verlangt für `main` einen zum Zielbranch aktuellen Pull Request und alle fünf GitHub-Actions-Checks einschließlich `Browser tests`. Es sind keine Reviews erforderlich; Merge, Squash und Rebase bleiben erlaubt. Der Benutzer `Betogora` besitzt einen expliziten Admin-Bypass für bewusste Ausnahmen.

Das Backend kann manuell gemeinsam ausgerollt werden:

```powershell
node scripts/checkFirebaseSpark.mjs
npx firebase-tools deploy --only firestore:rules,firestore:indexes,database --project bengtstoolbox
```

Hosting kann manuell mit folgendem Befehl ausgerollt werden:

```powershell
node scripts/checkFirebaseSpark.mjs
npx firebase-tools deploy --only hosting
```

### 9.3 Erstverknüpfung

Für Live-Buzzer existiert `bengtstoolbox-default-rtdb` in `europe-west1` (Belgien), ohne Tarifupgrade. `VITE_FIREBASE_DATABASE_URL=https://bengtstoolbox-default-rtdb.europe-west1.firebasedatabase.app` wird als Repository Variable gesetzt; lokal ist derselbe Wert erforderlich. Regeln stehen in `firebase/database.rules.json`. Die Kostenprüfung benötigt `GOOGLE_ACCESS_TOKEN`, `FIREBASE_PROJECT_ID` sowie eine aktivierte Cloud Billing API und Leserechte dafür. Die Pipelines beziehen den kurzlebigen Token über die Google Cloud CLI mit dem bestehenden Deployment-Servicekonto; zusätzliche Token-Creator-Rechte sind nicht erforderlich. Die Prüfung aktiviert selbst weder Abrechnung noch APIs. Manuelle Deploys müssen diese Prüfung ebenfalls ausführen.

Nur bei einer neuen Firebase-/GitHub-Einrichtung:

```powershell
npx firebase-tools login
npx firebase-tools use bengtstoolbox
npx firebase-tools init hosting:github
```

Erwartete Werte: Repository `Betogora/BengtsToolBox`, Build `npm ci && npm run build`, Public Directory `dist`, SPA `ja`, Produktionsbranch `main`. Bestehende Dateien dürfen nicht blind überschrieben werden.

### 9.4 Nach dem Deploy

1. Live- oder Preview-URL öffnen.
2. Eine verschachtelte Route direkt laden, etwa `/apps/scoreboard`.
3. Eine synchronisierte App in zwei Fenstern ändern.
4. Reload und Persistenz prüfen.
5. Browser-Konsole auf Auth-, Rules- und Netzwerkfehler prüfen.
6. Eine Testlobby in zwei Fenstern öffnen, Isolation zum Default prüfen und über `/lobby-admin` wieder löschen.

### 9.5 Fehlerdiagnose

| Symptom | Wahrscheinliche Ursache | Prüfung |
| --- | --- | --- |
| `npm ci` schlägt fehl | Lockfile und `package.json` divergieren | lokal `npm ci` |
| Build schlägt fehl | TypeScript- oder Bundlefehler | `npm run build` |
| Projekt im Workflow fehlt | Repository Variable fehlt/falsch | `FIREBASE_PROJECT_ID` |
| Hosting nicht autorisiert | Service-Account fehlt oder hat falsche Rechte | Secret und Firebase IAM |
| `auth/api-key-not-valid` | Web-Konfiguration fehlt oder enthält Zusatztext | `VITE_FIREBASE_API_KEY` |
| `Missing or insufficient permissions` | Anonymous Auth aus oder Rules nicht deployed | Auth-Anbieter und Rules-Deploy |
| direkte Unterseite liefert 404 | SPA-Rewrite fehlt | `firebase.json` und aktives Hosting-Ziel |
| App synchronisiert nicht | Firebase-Konfiguration beim Build unvollständig | Workflow-Environment und Browserkonsole |
| Lobby-Verwaltung lädt nicht | Firebase fehlt, Anonymous Auth ist aus oder Rules sind veraltet | Web-Konfiguration, Auth-Anbieter und Rules-Deploy |
| Rules-Emulator startet nicht | Java-Laufzeit älter als 21 | `java -version` und JDK aktualisieren |

### 9.6 KI-Proxy für Codenames

Codenames nutzt als einzige App einen Dienst außerhalb von Firebase: das eigene Vercel-Projekt `bengtstoolbox-ki` (Hobby-Plan, Konto `bengt2`) mit der Function `https://bengtstoolbox-ki.vercel.app/api/codenames` in der Region Frankfurt (`fra1`). Andere Vercel-Projekte desselben Kontos bleiben unberührt. Der Quellcode liegt in `src/apps/codenames/server/`; `node scripts/deployCodenamesProxy.mjs` bündelt `vercelEntry.ts` mit rolldown zu `api/codenames.js` in einem Ordner außerhalb des Repositorys und deployt ihn mit der Vercel-CLI in Produktion. Das Vercel-Projekt ist bewusst nicht mit GitHub verknüpft; sonst würde jeder Push den Proxy mit einem Build der ganzen ToolBox überschreiben. Der Proxy ist zustandslos und liest zwei Umgebungsvariablen vom Typ Secret: `CODENAMES_SECRET` (zufällig, mindestens 32 Zeichen) versiegelt den Spielstand mit der Farbverteilung, damit der Browser ihn tragen kann, ohne ihn lesen zu können; ein neues Geheimnis macht laufende Spiele ungültig. `OPENROUTER_API_KEY` ist der Schlüssel für die Modellaufrufe; fehlt er, gibt es Platzhalter-Hinweise. Änderungen an Umgebungsvariablen wirken erst nach einem neuen Deploy. Lokal oder in Tests lässt sich die Adresse mit `VITE_CODENAMES_PROXY_URL` überschreiben.

## 10. Sicherheitsgrenze

Der Live-Buzzer-Bereich in Realtime Database ist gemeinsam für authentifizierte Clients lesbar. Rundensteuerung und globaler Uhrabgleich sind an eine unveränderliche Host-UID gebunden; neue Buzzes prüfen die eigene Spieler-UID. Die Datenpfade trennen die Lobbys logisch, ohne vertrauliche Mitgliederräume. Uhrmessungen sind dagegen auf die eigene Auth-UID beschränkt. Archivierte Lobbys werden durch das bestehende Firestore-Lobby-Verzeichnis aus der App entfernt; Realtime-Regeln können den Firestore-Löschmarker nicht direkt prüfen.

Die globalen Legacy-Pfade unter `apps/{appId}/...` bleiben für jeden authentifizierten Client offen. Lobby-Pfade sind enger: Metadaten sind lesbar, App-Zustände einer aktiven Lobby gemeinsam bearbeitbar, und Geräte dürfen nur den eigenen UID-Datensatz schreiben. Gerätehistorien und der Löschmarker sind wegen der Spark-only-Verwaltung technisch für authentifizierte Clients zugänglich.

Der KI-Proxy nimmt nur Anfragen von `bengtstoolbox.web.app`, `bengtstoolbox.firebaseapp.com`, deren Preview Channels und `localhost` an und begrenzt Anfragen je Adresse und Function-Instanz. Der Spielstand reist als AES-GCM-Paket, das nur der Proxy öffnen kann. Der OpenRouter-Schlüssel bleibt in der Vercel-Umgebung und erscheint weder in Antworten noch in Logs. Weil die ToolBox keine Konten kennt, kann jede Besucherin und jeder Besucher der erlaubten Domains Modellhinweise auslösen; Ratenlimits je Adresse und das Ausgabenlimit des OpenRouter-Schlüssels begrenzen die Kosten. Ein älteres Spielpaket lässt sich erneut einreichen, was einem Rückgängig entspricht.

Der vierstellige Lobby-Admin-PIN `5340` schützt vor normaler und versehentlicher Nutzung, kann im ausgelieferten JavaScript aber ausgelesen und umgangen werden. Er ist kein Hochsicherheits- oder Mehrbenutzermodell. Der PIN-Gate des Abend-Hubs `Schlag den XYZ` hat dieselbe bewusste Grenze. Eine davon getrennte Bearbeitungs-PIN `9696` (`src/apps/shared/adminUnlock.ts`, `useEditUnlock`) sperrt Änderungen an den globalen Datensätzen von Triathlon-Tracker und Sushi Map, ohne das Ansehen zu sperren; sie wird erst bei einer Änderung abgefragt und gilt für beide Apps bis zum Ende der `sessionStorage`-Sitzung. Auch sie ist nur eine Oberflächensperre: Firestore-Rules erlauben weiterhin jedem authentifizierten Client das Schreiben.

Vor öffentlicher Nutzung mit sensiblen Daten, echten Besitzerrollen oder Mandantentrennung müssen Datenräume, Identitäten und Besitzer-/Teilnehmer-Claims modelliert, globale Legacy-Pfade migriert und Rules verengt werden. Client-PINs müssen durch serverseitig prüfbare Autorisierung ersetzt und erlaubte, abgewiesene sowie migrationsbezogene Zugriffe mit Emulator-/Rules-Tests abgesichert werden.
