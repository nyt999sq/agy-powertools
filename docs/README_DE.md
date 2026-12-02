<div align="center">
  <img src="../assets/logo.svg" width="72" height="72" alt="Agy Powertools Logo" />
  <h1>Agy Powertools</h1>
  <p><strong>Natives Erweiterungs-Plugin für Antigravity 2.0</strong></p>
  <p>Mehrsprachige Oberfläche, Kontext- &amp; Nutzungsstatistiken, kompaktes Layout, Sitzungsverzweigung &amp; Nachrichtenbearbeitung, Multi-Konto-Wechsel, Proxy ohne TUN sowie SSH- &amp; WSL2-Unterstützung</p>
  <!-- plugin-badges:start -->
  <p>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/releases"><img src="https://img.shields.io/github/v/release/WhiteBr1ck/agy-powertools?label=Release&color=2563eb" height="20" alt="Release" /></a>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/WhiteBr1ck/agy-powertools/ci.yml?label=CI" height="20" alt="CI" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/WhiteBr1ck/agy-powertools?label=License&color=16a34a" height="20" alt="MIT-Lizenz" /></a>
    <img src="https://img.shields.io/badge/Antigravity-2.35.0-0f172a" height="20" alt="Antigravity 2.35.0" />
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13-339933" height="20" alt="Node.js >= 22.13" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20WSL2-475569" height="20" alt="Plattform" />
  </p>
  <!-- plugin-badges:end -->
  <p><a href="../README.md">简体中文</a> | <a href="README_ZH_TW.md">繁體中文</a> | <a href="../README_EN.md">English</a> | <a href="README_FR.md">Français</a> | <a href="README_JA.md">日本語</a> | <a href="README_KO.md">한국어</a> | <strong>Deutsch</strong> | <a href="README_ES.md">Español</a> | <a href="README_RU.md">Русский</a> | <a href="README_VI.md">Tiếng Việt</a> | <a href="README_PT_BR.md">Português (BR)</a> | <a href="README_TR.md">Türkçe</a></p>
  <p>
    <a href="#screenshots">Screenshots</a> |
    <a href="#funktionen">Funktionen</a> |
    <a href="#installation">Installation</a> |
    <a href="#konfiguration">Konfiguration</a> |
    <a href="#changelog">Changelog</a>
  </p>
</div>

<p align="center">
  <img src="./images/hero-workspace.png" alt="Agy Powertools Arbeitsbereich" width="100%" />
</p>

> Verbindet sich über die lokale Debugging-Schnittstelle mit Antigravity 2.0 und liest lokale SQLite- sowie JSONL-Sitzungsdateien ausschließlich im Schreibschutzmodus. Es verändert keine Installationsdateien des Clients und öffnet keine externen Webseiten.

---

## Screenshots

<table>
  <tr>
    <th width="50%">Kontextfenster &amp; Geschwindigkeitsstatistiken</th>
    <th width="50%">Aufgabenfortschritt &amp; Kontingent in der Übersicht</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-composer.png" alt="Kontextfenster und Geschwindigkeitsstatistiken" width="100%" />
      <p>Prüfen Sie Kontextnutzung, Cache-Wiederverwendung und Generierungsgeschwindigkeit direkt neben der Modellauswahl, optional mit Kontingent-Halo um das Eingabefeld.</p>
    </td>
    <td>
      <img src="./images/card-overview-panel.png" alt="Aufgabenfortschritt und Kontingent in der Übersicht" width="100%" />
      <p>Verfolgen Sie Live-Ausführungsschritte, Schrittdauern und verbleibende Modellkontingente im rechten Übersichtspanel; Abschnitte lassen sich per Klick auf die Kopfzeile einklappen.</p>
    </td>
  </tr>
  <tr>
    <th>Nutzungsübersicht (Hell)</th>
    <th>Nutzungsübersicht (Dunkel)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-dashboard-light.png" alt="Nutzungsübersicht im hellen Design" width="100%" />
      <p>Standardmäßig auf den aktuellen Wochenkontingent-Zyklus eingestellt, mit Anfragezahlen, Tokens, Cache-Trefferrate, Kostenschätzung, 53-Wochen-Heatmap und Modellstatus.</p>
    </td>
    <td>
      <img src="./images/card-dashboard-dark.png" alt="Nutzungsübersicht im dunklen Design" width="100%" />
      <p>Passt sich dem hellen und dunklen Design des Clients an und vergleicht Token-Anteil, Kostenanteil, Cache-Trefferrate und Geschwindigkeit über alle Modelle hinweg.</p>
    </td>
  </tr>
  <tr>
    <th>Anfragen &amp; Cache-Anomalien</th>
    <th>Multi-Konto- &amp; Kontingentverwaltung (standardmäßig aus)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-requests.png" alt="Anfrageereignisse und Cache-Anomalien" width="100%" />
      <p>Filtern Sie Anfragen nach Konto, Modell, Unterhaltung und Status und markieren Sie kurzfristige Cache-Einbrüche, während Kaltstarts und Komprimierungen ignoriert werden.</p>
    </td>
    <td>
      <img src="./images/card-accounts.png" alt="Multi-Konto-Wechsel und Kontingentverwaltung" width="100%" />
      <p>Speichern und wechseln Sie mehrere Google-Konten lokal über den nativen System-Schlüsselbund, mit gebündelter 5-Stunden- und Wochenkontingent-Ansicht.</p>
    </td>
  </tr>
  <tr>
    <th>Sprach- &amp; Anzeigeeinstellungen</th>
    <th>App-Proxy ohne TUN (standardmäßig aus)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-settings.png" alt="Sprach- und Anzeigeeinstellungen" width="100%" />
      <p>Wählen Sie aus neun Oberflächensprachen und schalten Sie kompaktes Layout, Benutzerblasen-Tönung und das Kontingent-Halo-Fenster um.</p>
    </td>
    <td>
      <img src="./images/card-proxy.png" alt="App-Proxy-Einstellungen ohne TUN" width="100%" />
      <p>Leiten Sie ausschließlich Antigravity über HTTP oder SOCKS5 weiter — mit integrierter Verbindungsprüfung, HTTP/1.1-Erzwingung und Update-Verifizierung in der App.</p>
    </td>
  </tr>
</table>

---

## Funktionen

- **Mehrsprachige Oberfläche**: Übersetzt Powertools-Panels, gängige Antigravity-Menüs, Berechtigungsdialoge, Einstellungen und Swarm-Iframes, ohne Chat-Texte oder Codeblöcke zu verändern.
- **Kontext- und Geschwindigkeitstelemetrie**: Ergänzt neben dem Eingabefeld einen Kontextring (mit Cache-Wiederverwendung, Komprimierungszähler und Orchestrator-Planungs-/Ausführungsbalken) sowie eine Geschwindigkeitsanzeige (`tok/s`, TTFT, Modell- vs. Tool-Zeit und geschätzte Sitzungskosten) einschließlich Subagenten-Statistiken.
- **Lokales Nutzungs- und Anfrage-Dashboard**: Fügt eine `Powertools`-Seite in der Seitenleiste hinzu, die Desktop- und `agy`-CLI-Nutzung zusammenführt — mit Nutzungsübersicht (53-Wochen-Heatmap, Token-/Kosten-Diagramme, Modelltabelle), Einzelanfrage-Protokoll, Markierung kurzfristiger Cache-Anomalien, Ein-Klick-Fehlerkopie, Kontingentschätzungen und Abruf offizieller API-Preise.
- **Kompaktes Layout und Live-Zwischenberichte**: Behält die gewählte Schriftgröße des Clients bei und strafft Zeilenhöhe sowie Blockabstände; meldet während mehrstufiger Tool-Läufe kurze Fortschritts-Updates und klappt diese nach Abschluss in die obere Zeitzeile ein.
- **Sitzungsverzweigung und direkte Nachrichtenbearbeitung**: Verzweigen Sie aus jeder Antwort oder über das Unterhaltungsmenü einen neuen Chat mit vollständigem Verlauf (auch bei Chats mit Subagenten) oder bearbeiten Sie gesendete Nachrichten direkt an Ort und Stelle mit dem nativen Eingabefeld von Antigravity.
- **Multi-Konto-Wechsel (standardmäßig aus)**: Nutzt die Windows-Anmeldeinformationsverwaltung, den macOS-Schlüsselbund oder Linux Secret Service, um mehrere Google-Konten ohne Klartext-Tokens isoliert zu halten; prüft 5-Stunden-/Wochenkontingente und ermöglicht den Wechsel aus der Seitenleiste, optional automatisch bei Kontingenterschöpfung.
- **App-Proxy ohne TUN (standardmäßig aus)**: Übergibt Proxy-Flags und Umgebungsvariablen beim Neustart gezielt nur an Antigravity, inklusive HTTP-CONNECT-/SOCKS5-Test, Kaltstart-Hinweis und optionalem `GODEBUG=http2client=0` zur Reduzierung von `EOF`-Verbindungsabbrüchen.
- **SSH-Remote- und WSL2-Unterstützung**: Liest Remote-Sitzungs-, Subagenten- und Dashboard-Metriken in Desktop-`SSH`-Fenstern über lokales OpenSSH ohne Serverinstallation; unterstützt Windows-Antigravity mit integrierten WSL2-Backends im NAT- und Mirrored-Netzwerkmodus, hybrider Anmeldedatenspeicherung und delegiertem Neustart.
- **Datei-Kontextmenü und kleine Helfer**: Rechtsklick auf Dateilinks oder Einträge im Dateibaum zum Anhängen an den Chat, Öffnen, Anzeigen im Ordner, Kopieren der Datei oder Kopieren des Pfads (einschließlich LAN-NAS-/SMB-Pfade unter Windows); ergänzt einklappbare Abschnitte für Aufgabenfortschritt und Kontingent in der Übersicht, Ungelesen-Zähler in der Titelleiste, optionalen Eingabefeld-Kontingentring und optionale Benutzerblasen-Tönung.

---

## Nutzlose Funktionen (aber cool)

<p align="center">
  <img src="./images/card-border-beam.webp" alt="Vorschau des Eingabefeld-Leuchtrahmens bei Aktivität" width="100%" />
</p>

- **Aktiver Eingabefeld-Leuchtrahmen (standardmäßig aus)**: Inspiriert von [border-beam-ios](https://github.com/ismnoiet/border-beam-ios) und umgesetzt mit einem schlanken Rounded-Rectangle-SDF-WebGL-Shader. Führt einen gleichmäßigen Lichtkometen samt dezentem Innenleuchten mit konstanter Geschwindigkeit um das Eingabefeld, solange der Agent arbeitet, und blendet nach Abschluss der Runde ohne CPU-/GPU-Last im Leerlauf aus. Wechselt nahtlos mit dem Eingabefeld-Kontingent-Halo, wenn beide aktiviert sind, und bietet 6 Farbpaletten (`Gemini`, `Aurora`, `Bunt`, `Neon`, `Akzent`, `Kontingent`) sowie eine Schaltfläche **Vorschau testen** in den Einstellungen.

---

## Installation

> Voraussetzungen: Antigravity ist installiert und wurde mindestens einmal gestartet. Verwendet lokales Node.js `>= 22.13` oder greift auf das mit Antigravity gebündelte `agy-node` zurück. Kein `npm install` und keine Administratorrechte erforderlich.

### Option 1: Installation durch einen Agenten (empfohlen)

Senden Sie diesen Prompt an Antigravity oder einen anderen lokalen Coding-Agenten:

> Bitte installiere Agy Powertools von https://github.com/WhiteBr1ck/agy-powertools . Lies zuerst README_EN.md und docs/INSTALL_AGENT.md und führe den einheitlichen Installer des Projekts mit lokalem Node.js oder der gebündelten Laufzeitumgebung von Antigravity aus. Behalte alle anderen Plugins, Kontoeinstellungen und Chat-Verläufe unverändert bei und schließe den laufenden Client nicht zwangsweise. Prüfe anschließend die installierte Version und gib mir Bescheid, falls ein Neustart des Clients erforderlich ist.

Details finden Sie in der [Agent-Installationsanleitung](./INSTALL_AGENT.md).

### Option 2: Befehlszeile

Laden Sie das aktuelle ZIP-Archiv unter [Releases](https://github.com/WhiteBr1ck/agy-powertools/releases) herunter und entpacken Sie es (oder klonen Sie dieses Repository), und führen Sie anschließend aus:

```powershell
# Windows (PowerShell)
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

```sh
# macOS / Linux / WSL2
sh ./install.sh
```

Bei einer erneuten Installation bleiben Ihre gespeicherten Einstellungen erhalten und Antigravity wird nicht zwangsweise geschlossen. Starten Sie Antigravity neu, sobald Ihre aktuelle Aufgabe abgeschlossen ist; **Powertools** erscheint danach in der linken Seitenleiste. Unter macOS wird kein doppelter `.app`-Starter erstellt: Beim Öffnen der regulären `Antigravity.app` wird bei Bedarf automatisch einmal mit dem Debug-Flag neu gestartet (mit integriertem Schleifenschutz und einem Schalter in den Einstellungen oder unter Plugins -> Powertools, um jederzeit auf manuellen Neustart umzustellen).

### Updates und Deinstallation

- **Updates in der App**: Öffnen Sie **Powertools -> Einstellungen -> Über -> Nach Updates suchen** und klicken Sie auf **Update installieren**. Pakete werden per SHA-256 geprüft und bei Startfehlern automatisch zurückgerollt.
- **Deinstallation**: Führen Sie `powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1` (Windows) oder `sh ./uninstall.sh` (macOS / Linux / WSL2) aus. Hängen Sie `--keep-settings` an, um Ihre Einstellungen zu behalten. Native Chat-Verläufe, Konten und andere Plugins bleiben unberührt.

---

## Konfiguration

Alle Einstellungen greifen sofort unter **Powertools -> Einstellungen** und werden automatisch gespeichert (**Standard wiederherstellen** befindet sich ganz unten).

<details>
<summary><strong>Alle Einstellungen, Umgebungsvariablen und Pfade anzeigen</strong></summary>

### Oberfläche & Anzeige

| Einstellung | Standard | Beschreibung |
| --- | --- | --- |
| Powertools aktivieren | Ein | Hauptschalter; pausiert alle UI-Erweiterungen unter Beibehaltung der gespeicherten Einstellungen |
| Sprache | `简体中文` | Auswahl einer von neun Oberflächensprachen |
| Lokale Schriftart & Schriftschnitt | Client-Standard | Suche nach lokalisiertem Namen oder Familiennamen und direkte Übernahme. Der Schriftschnitt lässt sich unabhängig festlegen. Zurücksetzen stellt beide Standards wieder her. Das integrierte Terminal verwendet die Client-Schriftart |
| Kompaktes Layout | Ein | Strafft Zeilenhöhe (`1.4`), Blockabstände und Tool-Zeilen bei unveränderter Client-Schriftgröße |
| Benutzer-Nachrichtenblasen einfärben | Aus | Fügt Benutzernachrichten eine dezente Tönung und einen Rahmen hinzu (Akzent, 5 Vorlagen, eigene Farbe und Mischstärke 10%-100%) |
| Unterhaltungsgliederung immer anzeigen | Ein | Hält die Runden-Navigationsleiste in mehrstufigen Chats dauerhaft sichtbar |
| Übersicht beim Chat-Wechsel offen halten | Ein | Behält den geöffneten Zustand des rechten Übersichtspanels über Unterhaltungen hinweg bei |
| Unterhaltungen pro Projekt | `Standard (6)` | Steuert die Anzahl sichtbarer Chats pro Projekt in der Seitenleiste (`Standard (6)`, `1-10` oder `Alle anzeigen`) |
| Ordner auf Seitenleiste ziehen | Ein | Erstellt oder öffnet Projekte durch Ziehen lokaler Ordner auf die Seitenleiste in einem lokalen Fenster |
| Hineingezogene Projekte anheften | Aus | Heftet Projekte automatisch oben an, die per Drag-and-Drop erstellt oder geöffnet wurden |
| Seitenleisten-Leuchtrahmen für aktive Chats | Aus | Zeichnet einen fließenden Rahmen-Lichtstrahl um aktive Seitenleisten-Chats (folgt standardmäßig der Eingabefeld-Palette oder wählt eine eigene, optionales Ausblenden des nativen Vier-Punkte-Spinners und Live-Vorschau; Bernsteinfarbe beim Warten auf Bestätigung) |
| Gruppe „Aktive Unterhaltungen“ in der Seitenleiste | Aus | Heftet oben in der Seitenleiste einen einklappbaren Bereich für alle aktiven Chats, Projekte, aktiven Subagenten und Bestätigungsanfragen an; blendet sich im Leerlauf aus |
| Ungelesen-Anzeige in der Taskleiste | Ein | Zeigt `(N)` ungelesene Einträge im Fenster- und Taskleistentitel, wenn Hintergrund-Chats abgeschlossen sind |

### Telemetrie & Fortschritt

| Einstellung | Standard | Beschreibung |
| --- | --- | --- |
| Standard-Zeitraum der Übersicht | `Aktuelles Wochenkontingent` | Auswahl zwischen aktuellem Wochenkontingent, Heute, 24 Std., Gestern, Diese Woche, Dieser Monat, 30 Tage oder Gesamtzeitraum |
| Kontextring | Ein | Zeigt Kontextnutzungsring, Cache-Aufschlüsselung und Orchestrator-Balken pro Modell |
| Geschwindigkeit & Statistiken | Ein | Zeigt die Geschwindigkeitsanzeige und öffnet Sitzungstelemetrie sowie Kostenschätzung |
| Aufgabenfortschritt | Ein | Einklappbarer Abschnitt in der Übersicht mit Checklisten-Fortschritt, Live-Phase und Schrittdauern |
| Kontingent in der Übersicht anzeigen | Aus | Einklappbarer Abschnitt in der Übersicht für verbleibende 5-Stunden- und Wochenkontingente |
| Titelleisten-Schnellübersicht | Aus | Fügt oben rechts in der Titelleiste einen Powertools-Auslöser hinzu, der das vollständige 6-Tab-Popover über dem aktuellen Chat öffnet |
| Kontingent-Halo am Eingabefeld | Aus | Zeichnet das verbleibende Kontingent im Uhrzeigersinn um das Eingabefeld (Smaragd, Bernstein oder Rot) |
| Halo-Kontingentfenster | `Auto (niedrigeres)` | Auswahl von `Auto (niedrigeres)`, `Wochenlimit` oder `5-Stunden-Limit` bei aktiviertem Halo |
| Aktiver Eingabefeld-Leuchtrahmen | Aus | Animiert während der Arbeit einen gleichmäßigen Leuchtrahmen um das Eingabefeld (keine Last im Leerlauf), nahtloser Übergang mit dem Kontingent-Halo, 6 Paletten und Live-Vorschau |
| Subagenten-Kontext & Telemetrie | Ein | Zeigt Modell, Kontextnutzung, Tokens, Cache-Trefferrate, Geschwindigkeit und Kosten je Subagent |
| Rundendauer / Tools aufklappen | Ein | Zeigt die Gesamtdauer abgeschlossener Runden und klappt Tool-Details per Klick auf |
| Runden-Fußzeilentelemetrie | Aus | Zeigt Modell, Cache-Trefferrate, Eingabe-/Ausgabe-Tokens und geschätzte Kosten in der Fußzeile abgeschlossener Antworten mit vollständiger Aufschlüsselung beim Überfahren |

### Erweiterungen, Konten, Proxy & Experimenteller Kontext

| Einstellung | Standard | Beschreibung |
| --- | --- | --- |
| Zwischenberichte | Ein | Meldet kurze Fortschritts-Updates während Tool-Läufen und klappt sie nach Abschluss ein |
| Parallele Suche & Lesevorgänge | Aus | Leitet den Agenten an, Dateisuchen und Lesevorgänge in einer Runde zu bündeln |
| Volltextsuche in der nativen Auswahl | Ein | Erweitert das native Suchfenster für Unterhaltungen um Nachrichtentexte, Codeblöcke und Befehle mit direktem Sprung zur passenden Runde |
| Verzweigung / Nachrichtenbearbeitung / Dateimenü | Ein | Native Sitzungsverzweigung, direkte Nachrichtenbearbeitung und Kontextmenü für lokale Dateien, NAS und Dateibaum (mit dynamischen „Öffnen mit“-Apps und `#L:C`-Zeilensprung) |
| Eingefügte SSH-Befehle erkennen | Ein | Extrahiert `user@host:port`, wenn `ssh -p PORT user@host` in „Neues Projekt -> SSH Host“ eingefügt wird (angehängte Passwörter werden verworfen) |
| Multi-Konto-Wechsel aktivieren | Aus | Opt-in mit Risikohinweis; Seitenleisten-Wechsler, Listen-/Kartenansicht, 5H-/Wochen-Umschalter und automatischer Wechsel |
| App-Proxy (ohne TUN) | Aus | Protokoll-/Host-/Port-Felder, Verbindungsprüfung, Kaltstart-Hinweis und HTTP/1.1 erzwingen |
| Kontextziel (Experimentell) | `Standard` | Auswahl von `Standard`, `256K`, `500K` oder `1M` (`Standard` belässt die nativen Einstellungen unverändert) |

### Umgebungsvariablen & Pfade

| Name / Pfad | Beschreibung |
| --- | --- |
| `ANTIGRAVITY_USER_DATA_DIR` | Benutzerdefiniertes Antigravity-Benutzerdatenverzeichnis für isolierte Profile |
| `ANTIGRAVITY_CLI_DATA_DIR` | Benutzerdefiniertes `agy`-CLI-Datenverzeichnis (Standard: `~/.gemini/antigravity-cli`) |
| `ANTIGRAVITY_CDP_PORT_FILE` | Expliziter Pfad zu `DevToolsActivePort` (berücksichtigt auch `AGY_BROWSER_ACTIVE_PORT_FILE`) |
| `~/.gemini/config/plugins/agy-powertools/` | Installierte Plugin-Dateien und Laufzeitskripte |
| `~/.gemini/antigravity/plugin_data/agy-powertools/` | Gespeicherte Einstellungen, Kontometadaten, Kontingent-Stichproben und Preis-Cache |

</details>

---

## Changelog

### v2.20.0-beta.7

**Beta-Verbesserungen und Leistungs-Härtung**
- `translate` Härtet den Übersetzer und die Streaming-Denkprozess-Übersetzung: Batch-Timeout-Fallback und Wiederherstellung gemischter Voll-/Halbbreiten-Platzhalter (PR #266), Schutz vor Fehler-Wiederholungsstürmen / stabile Steuerleisten-DOM-Wiederverwendung / LRU-Abgleich beim Cache-Leeren (PR #267), Originaltext beim Überfahren im Ersetzungsmodus (PR #268), entprelltes asynchrones atomares Cache-Schreiben / Streaming-Ende `useCache: false` samt sicherer Übernahme / mehrabsatzige Gratis-Stapelübersetzung (PR #269, danke an @GavinYeow123) sowie leichtgewichtiger Schutz für nackte Dateinamen und Code-Bezeichner (#270)
- `beta-ai` Entkoppelt die Übersetzung von Schritt- und Befehlszusammenfassungen (`betaActivityTranslate`) als eigenständigen Schalter, der auch im manuellen Modus und bei deaktivierter Denkprozess-Übersetzung funktioniert (#271)
- `proxy` Härtet Keep-Alive-HTTPS-Proxy-Tunnel-Pooling, proxy-bezogene TLS-Sitzungswiederverwendung sowie getrennte Verbindungs- und Stream-Timeouts (PR #277, danke an @Hi-Jiajun)
- `analytics` Führt blockweises asynchrones atomares Schreiben für Analyse-Caches (`db-events-cache.json`, `usage-history-cache.json`) mit Windows-Umbenennungswiederholungen und sauberem Flush beim Beenden ein (PR #278, danke an @Hi-Jiajun)

**Enthält alle stabilen Verbesserungen aus v2.19.8**
- `paste` Unterstützt das Einfügen sehr großer Klartexte (1-32 MiB) als asynchron gespeicherten lokalen Dateiverweis mit automatischer Bereinigung (14 Tage / 256 MiB) in allen 13 Oberflächensprachen (PR #265, danke an @LeonMinGod)
- `composer` Korrigiert Geschwindigkeits-/Telemetriefilter und Subsekunden-`xxxms`-TTFT, veraltete Cache-Balken vor Komprimierung, vollständigen Fehlerring bei Überschreitung, `<0.1%`-Anzeige bei 1M-Fenstern, logarithmisches `SpeedIcon`, eingerückte Denk-Tokens mit Erklärungen in 13 Sprachen und Letterbox-SVG-Hover-Koordinaten (PRs #260, #261, #262, danke an @GavinYeow123)
- `overview` Behebt Übersichtsdiagramme, Filter, Stack-Overflow bei >100k Anfragen, Alias-Übersetzungsschutz sowie Modell-/ID-Fallbacks; trennt beim Wochenkontingent `expired` und `unstarted`, ergänzt gezielte manuelle WAL-/Ordner-Peer-Aktualisierung, gleicht `recorded`/`retryErrors`/`avgTps` zwischen Übersicht und Zustand ab und pausiert das 15-s-Dashboard-Polling bei ausgeblendetem Fenster oder inaktiven Tabs (PRs #273, #274, #276, #275, danke an @GavinYeow123)
- `session` Gleicht `telemetry`-Token-Summen mit SQLite `requests` ab, dedupliziert `errorCount`, berücksichtigt Nicht-Streaming- und Checkpoint-Dauern in `modelTimeMs` und cached Preis-/Wechselkurs-Lesevorgänge per `mtimeMs:size` (#263, danke an @GavinYeow123)
- `accounts` Prüft `stillDepleted()` vor und nach der Kandidatensuche sowie vor Ablauf des Auto-Wechsel-Countdowns erneut, inklusive `active`-Fallback für Einzelgruppen (PR #259, danke an @yulong-ge)
- `sidebar` Härtet die DOM-/Fiber-Erkennung für Multi-Tab-`/btw`-Nebenfragen sowie die Bereinigung gemeinsamer Provider (#272, danke an @foreverchen9)

### v2.20.0-beta.6

**Beta-Fehlerbehebungen**
- `office` Behebt, dass lokale Desktop-Fenster mit `sshKind === 'local'` in der Office-Vorschau, der lokalen HTML-Vorschau und der Prompt-Optimierung fälschlich als Remote-SSH eingestuft wurden, und prüft den Host nach dem Neuladen der Seite erneut; stellt das native Öffnen von Links, die verzögerte Synchronisierung und das Fallback-Einbinden in der Office-Vorschau wieder her und verhindert vorzeitiges Laden beim Klicken oder Überfahren von Nicht-Office-Tabs (PR #251, danke an @we1jia)
- `ui` Behebt rund 220px vertikalen Leerraum über dem Textfeld für benutzerdefinierte Anweisungen der Prompt-Optimierung in den Einstellungen (`.pt-enhance-meta { flex: none }`) und passt das Beibehalten der gespeicherten Codex-Denkintensität sowie die Warnung bei nicht konfigurierten Modellen für die dreispaltige Auswahl an (PR #255, danke an @nyt999sq)

**Enthält alle stabilen Verbesserungen aus v2.19.7**
- `accounts` Ergänzt einen Kontingentgruppen-Filter für den Auto-Wechsel-Auslöser (`autoSwitchQuotaGroup`: `any` / `active` / `gemini` / `claude`) in allen 13 Oberflächensprachen (#250, danke an @Ceasers)
- `quota` Behebt Doppelzählungen durch Rücksprünge/Jitter in `segDelta` bei der Kontingentschätzung und härtet die `cycleStartMs`-Begrenzung (#253, danke an @fanchengliu)
- `sidebar` Hält Hintergrund-`/btw`-Aufgaben in der Seitenleisten-Gruppe für laufende Sitzungen mit gedrosselten Statusprüfungen und Ablaufzeit dauerhaft sichtbar (#252, danke an @Ceasers); beschränkt die Beta-AI-Rundenprüfung auf die aktuelle Unterhaltung, damit Hintergrundsitzungen keine inaktiven oder neuen Chats blockieren (PR #257, danke an @nyt999sq)
- `ui` Ergänzt den Kontingent-Heiligenschein des Eingabefelds um eine dezente umlaufende Hintergrundspur und drosselt den Arbeitslichtstrahl bei sichtbarem, aber nicht fokussiertem Fenster auf ca. 20fps (#254, danke an @axunhiro-source); startet Windows-Direktverknüpfungen mit `windowsHide: false` (#256, danke an @sfgawrgarf)
- `subagent` Ergänzt Codex-Fallbacks für `models_cache.json` und `[desktop]`-Denkintensität (15s Degraded-TTL) sowie Live-Synchronisierung von `phase` im Subagenten-Arbeitsbereich (PR #255, danke an @nyt999sq)

### v2.20.0-beta.5

**Leistung & Beta-Verbesserungen**
- `office` Beseitigt Engpässe in der Offline-Office-Vorschau: begrenzt XLSX-Vorschau und Suche auf die ersten 256 Spalten (verhindert 82 MB JSON-Aufblähung bei spärlichen `XFD1000`-Blättern), ergänzt einen begrenzten 30-Sekunden-Cache für validierte DOCX-Dateien zur Vermeidung von O(N^2)-Festplattenlesevorgängen und wiederholtem SHA-256-Hashing über Chunks hinweg, entpackt XLSX-ZIP-Einträge in einem einzigen Durchgang, beendet das Neuschreiben des 380-Zeilen-Stylesheets bei jedem 500ms-Heartbeat und fügt ein 175ms-Such-Debounce in der nativen sowie der Sidecar-Vorschau hinzu (#245, danke an @GavinYeow123)
- `perf` Übernimmt und härtet sichere Optimierungen aus PR #239 (danke an @Hi-Jiajun): inkrementelles `transcript.jsonl`-Parsing per Byte-Offset (`fstatSync`-Kurzleseschutz + 16 MiB Cache-Limit) und 64 KB Kopfblock-Titelscan; `p50`/`p90`/`last`-TTFT-Perzentile, nach Denkstufen getrennte Cache-Anomalieerkennung und TTFT-`stateValueSig`-Aktualisierung; inkrementelle `'append'`-CDP-Deltas für die Denkprozess-Übersetzung sowie zweispurige geordnete Gratis-Übersetzung; mit `ino`/`bigint` gestempeltes Proxy-Einstellungs-Caching; bereichsbezogener 30-Minuten-Negativ-Cache für `temperature`, offizielles `api.openai.com` `prompt_cache_key`, Reasoning-`maxTokens: 1024` für die Absichtsvorhersage sowie Deaktivieren des Denkens für Gemini 2.5 Flash über die vereinheitlichte `#228`-Denkintensität
- Enthält alle stabilen Funktionen und Korrekturen aus `v2.19.6` (Spalte `Ø TTFT` / `Avg TTFT` PR #234, geräteübergreifende Synchronisierung & optionaler geteilter Familiengruppen-Kontingentpool #237, Windows-Korrekturen für `agy-node.cmd` & `conhost.exe` PR #240 / #238, Backend-/UI-/i18n-/Auto-Freigabe-/Proxy-Korrekturen PR #241/#242/#243, Zuverlässigkeit von Subagenten-MCP & Codex-Watchdog #244/#247, Verdeckung angedockter Subagenten durch den Browser #248, Transkriptsuche-/DB-LRU-/Arbeitsbereichs-Limits #245 sowie Sicherheits-Härtung für CDP/SSH/Weiterleitungen/Launcher #246)

### v2.20.0-beta.4

**Neue Funktionen (Beta-Vorabversion)**
- `subagent` Erweitert das `Ausführungsmodell` für Subagenten zu einer dreispaltigen Auswahl für Anbieter / Modell / Denkstufe und unterstützt die Konfiguration der Denkstufe für benutzerdefinierte Anbietermodelle über alle vier Protokolle (OpenAI / Responses / Anthropic / Gemini); dabei werden zuerst API-Fähigkeitsmetadaten ausgewertet und bei deren Fehlen die verfügbaren Stufen anhand der Modellfamilie gefiltert (#228, danke an @huangjinbo)
- `browser` Ergänzt unter Unterhaltungs- und Eingabeerweiterungen den standardmäßig deaktivierten Schalter `Lokale HTML-Vorschau im integrierten Browser (Beta)` mit Einstiegen neben der Adressleiste des integrierten Browsers, im Kontextmenü von `.html`-Dateien sowie über lokale Pfade in der Adressleiste; lokale HTML-Dateien und Ressourcen im selben Verzeichnis werden über eine durch ein zufälliges 128-Bit-Token abgesicherte Loopback-Route angezeigt (#233, danke an @meruchan0623)
- `stats` Ergänzt das Liniendiagramm der Geschwindigkeitsanzeige um eine Kurve für die Cache-Trefferquote pro Anfrage (0%–100%) sowie doppelte Legendenwerte am unteren Rand; lange Modellnamen überdecken keine laufenden Nummern mehr, und ohne Cache-Daten fällt das Diagramm automatisch auf eine einzelne Kurve zurück (PR #230, danke an @qimengdunjia)
- `translate` Fügt für die Denkprozess-Übersetzung und die automatische Übersetzung neuer Unterhaltungstitel die gemeinsame Option `Zielsprache` hinzu (standardmäßig `Oberflächensprache folgen`), sodass eine eigene Zielsprache mit getrennt isoliertem Übersetzungs-Cache gewählt werden kann (PR #221, danke an @Aegisir)
- `motion` Ergänzt unter macOS im Bereich Leuchteffekte & Bewegung die Option `Bildrate für Animationen` (standardmäßig `An Bildschirm anpassen`, wahlweise 15 / 24 / 30 / 45 / 60 FPS), die Statusanimationen und die 3D-Fortschrittskugel einheitlich drosselt, um die GPU-Last auf Displays mit hoher Bildwiederholrate zu senken (PR #226, danke an @F1yingWhite)

**Verbesserungen & Kompatibilität**
- `chat` Übernimmt Verbesserungen aus PR #219: das automatische Einklappen von Denkblöcken im Hauptchat und MCP-Karten nutzt nun nicht blasenbildende React-`onClick`-Handler und pausiert das Scannen, solange sichtbare Overlays geöffnet sind; unter dem automatischen Einklappen von MCP-Karten kommt die Unteroption `Einklappzeitpunkt` hinzu (Standard `Nach Abschluss einklappen`, optional `Sofort einklappen`; wartende, fehlerhafte und manuell geöffnete Karten bleiben stets geschützt, danke an @soaringmz)
- `compat` Ignoriert `[data-agy-ext-root]`-Knoten einheitlich in den zentralen MutationObservern und DOM-Scannern (`native-ui` / `native-beta-ai` / `native-i18n`, sowie `[translate="no"]` in i18n), damit Begleiterweiterungen der Community sicher koexistieren können (danke an @holoiallo)
- Enthält alle stabilen Änderungen aus `v2.19.5` (Thailändisch und 16 globale Währungen PR #232, konservative Kontingentsynchronisierung im Hintergrund #231 sowie vereinheitlichte Typografie und Schriftstärken auf der Einstellungsseite #225)

### v2.20.0-beta.3

**Neue Funktionen (Beta-Vorabversion)**
- `composer` Fügt beim Einfügen lokaler Dateien über 20 MB aus dem OS-Dateimanager native Dateireferenzen ein, unterstützt das gemischte Einfügen mehrerer Dateien unterschiedlicher Größe, bewahrt Zielentwürfe bei Chatwechseln während des Hochladens, schließt Diff-Kommentarfelder aus und meldet Verbindungsabbrüche (adaptiert und gehärtet aus PR #211, danke an @MayIHaveK)
- `chat` Ergänzt unter Unterhaltungserweiterungen zwei standardmäßig deaktivierte Schalter: `Denkblöcke automatisch erweitern` (hält Denkblöcke im Hauptchat während und nach der Generierung geöffnet und respektiert manuelles Einklappen) sowie `Abgeschlossene MCP-Toolkarten automatisch einklappen` (klappt abgeschlossene native MCP-Toolkarten ein, ohne laufende, auf Freigabe wartende, fehlerhafte oder manuell geöffnete Karten anzutasten; #218, danke an @soaringmz)
- `sidebar` Ergänzt unter Seitenleiste & Layout den standardmäßig deaktivierten Schalter `Erstellungsdatum in Seitenleistentiteln anzeigen`, der ein gedämpftes `MM-DD`-Präfix in Tabellenziffern gleicher Schriftgröße anzeigt, doppelte Projektnamen in gruppierten Zeilen oder Zeilen mit nativem Untertitel ausblendet und gekürzte Projektnamen nur bei ungruppierten Zeilen ohne nativen Untertitel anhängt, ohne gespeicherte Titel zu ändern (adaptiert und verfeinert aus PR #216, danke an @xiaojinlucky)

**Fehlerbehebungen**
- Enthält alle Korrekturen aus `v2.19.4` (Windows-Update-Fallback auf Live-Renderer bei `/health`-Zeitlimit mit anschließender PID-Prüfung PR #213, PowerShell-`ConstrainedLanguage`-Installations- und Tresordiagnose #210 sowie Animation der 3D-Fortschrittskugel bei aktivierter OS-Einstellung für reduzierte Bewegung #215)

### v2.20.0-beta.2

**Neue Funktionen (Beta-Vorabversion)**
- `analytics` Ordnet Desktop- (`App`) und `agy`-CLI-Quellen (`CLI`) über lokale, zwischengespeicherte, SSH- und synchronisierte Nutzungsereignisse hinweg zu; blendet Quellenfilter und Zeilenabzeichen automatisch ein, sobald CLI-Einträge vorliegen, und ergänzt unter Telemetrie & Fortschritt den Schalter `Antigravity-CLI-Nutzung einbeziehen` (standardmäßig aktiv, berechnet Kontingent-Checkpoints beim Umschalten neu; #208, danke an @zxc1518343069)
- `accounts` Ergänzt im Dialog „Konto hinzufügen“ einen manuellen OAuth-Autorisierungscode-Fallback über den nativen `authService`-Autorisierungscode-Modus mit direkter Code- oder Callback-URL-Einfügung und Wiederherstellung des aktiven Anmeldestatus beim Abbrechen (#195, danke an @xinjiajuan)
- `beta-ai` Ergänzt unter Erweitert (Beta) eine standardmäßig deaktivierte Prompt-Optimierung im Eingabefeld (`Alt+Shift+E`) über vorhandene benutzerdefinierte Anbieter mit Ein-Klick-Wiederherstellung des Entwurfs, gehärtet durch Geheimnis-Schwärzung vor dem Kürzen über alle Felder, einen unabhängigen standardmäßig deaktivierten Schalter für den jüngsten Gesprächsverlauf, groß-/kleinschreibungsunabhängige `.env*`- und begrenzte Symlink-Prüfungen sowie Fail-Closed-SSH-Behandlung (adaptiert und gehärtet aus PR #196, danke an @nyt999sq)
- `office-preview` Ergänzt unter Unterhaltungserweiterungen eine standardmäßig deaktivierte Office-Vorschau (Beta) zur Offline-Anzeige von `.xlsx`, `.csv`, `.tsv` und `.docx` in nativen Datei-Tabs und im Sidecar (Tabellensuche, Seitennummerierung, Gliederung, Zoom und Auszug-Anhängen), gehärtet durch inerte Offscreen-Allowlist-Bereinigung vor dem DOM-Einhängen, doppelte ZIP-Header- und tatsächliche Entpack-Byte-Limits sowie hostseitige Arbeitsbereichs-Stammverzeichnisprüfung (adaptiert und gehärtet aus PR #164, danke an @we1jia)

**Fehlerbehebungen**
- Enthält alle Korrekturen aus `v2.19.3` (`sync --disable` & Snapshot-Serialisierung #180, Kontingenterfassung unbepreister Modelle #182 sowie `waitMs: 0`/`async: true` & Schutz bei ausgelassenem `cwd` für Subagenten #183)

### v2.19.5

**Neue Funktionen**
- `i18n` Fügt Thailändisch (`ไทย`, 13. Oberflächensprache) hinzu und deckt native Menüs, die Einstellungsseite, Countdowns sowie die Spracherkennung zum Überspringen der Denkprozess-Übersetzung ab (PR #232, danke an @EEMEEMMEEx)
- `pricing` Erweitert die Live-Wechselkursanzeige auf 16 globale Währungen (`USD`, `CNY`, `HKD`, `TWD`, `EUR`, `GBP`, `JPY`, `KRW`, `THB`, `SGD`, `CAD`, `AUD`, `BRL`, `TRY`, `VND`, `RUB`), formatiert `JPY`/`KRW`/`VND` automatisch ohne Nachkommastellen und bleibt abwärtskompatibel zu bestehenden `fx-rate.json`-Caches (erweitert auf Basis von PR #232, danke an @EEMEEMMEEx)

**Fehlerbehebungen**
- `quota` Verschärft die Richtlinie für die Kontingentsynchronisierung im Hintergrund: periodisches Hintergrund-Polling, Synchronisierungen nach Gesprächsrunden und das normale Öffnen der Übersicht lesen nur noch den lokalen `language_server`-Cache des Clients, ohne im Hintergrund automatisch `forceRefresh: true` auszulösen; das Hintergrund-Polling stoppt, wenn Kontingentanzeigen und automatischer Kontowechsel deaktiviert sind und das Panel geschlossen ist; ergänzt eine 30-Sekunden-Abkühlzeit für manuelles Aktualisieren sowie eine 5-Minuten-Abkühlzeit für die Verifizierung beim automatischen Kontowechsel nach Erschöpfung (#231, danke an @xCube007)
- `ui` Vereinheitlicht Schriftgröße, Schriftstärke und Zeilenabstand über Hauptzeilen der Einstellungen, Unterbereich-Titel, Schieberegler-Beschriftungen und Beschreibungstexte hinweg, sodass Unterpunkte auf macOS und anderen Plattformen nicht mehr fetter als übergeordnete Zeilen oder gedrängt wirken (#225, danke an @inkcoalw-arch)

### v2.19.4

**Fehlerbehebungen**
- `updates` Behebt falsche Rollbacks bei In-App-Updates unter Windows, wenn die `/health`-Prüfung des Kandidaten-Sidecars das Zeitlimit überschreitet: Prüft als Fallback Version, Bundle-Fingerabdruck und Betriebsbereitschaft des laufenden Renderers über Loopback-CDP und verifiziert vor sowie nach der Prüfung, dass dieselbe Kandidaten-Sidecar-PID und Identität weiterhin aktiv sind (abgeleitet aus PR #213 mit anschließender PID-Prüfung, danke an @xiaojinlucky)
- `windows` Behebt Fehler von `install.ps1` / `uninstall.ps1` im PowerShell-Modus `ConstrainedLanguage` durch Verwendung von `$env:APPDATA` und `node --version` und ergänzt in `credential-vault` geschwärzte Diagnoseprotokolle sowie konkrete UI-Hinweise, wenn `Add-Type` durch eine ConstrainedLanguage-Richtlinie blockiert wird (#210, danke an @Ceasers)
- `progress` Hält die Animation der 3D-Aufgabenfortschrittskugel im aktivierten Zustand auch bei aktiver OS-Einstellung für reduzierte Bewegung aufrecht (analog zu #174) und behält die automatische Pause bei Fensterfokusverlust oder Ausblenden bei (#215, danke an @Myoontyee)

### v2.19.3

**Fehlerbehebungen**
- `sync` Behebt, dass `scripts/sync.mjs` bei Übergabe von `set-dir --disable` oder `add-ssh --disable` sofort eine Synchronisierung ausführte; der Sync-Koordinator verarbeitet lokale Snapshot-Exporte nun seriell und prüft vor der Veröffentlichung erneut Aktivierungsstatus und Konfigurationsversion (#180, danke an @csszyft)
- `quota` Verhindert das Verwerfen von Anfragen unbepreister Modelle aus Token-Zählern, Anfragezählern und Checkpoints, sodass neu hinzugefügte Modelle keine falsche Remote-Lücken-Erkennung auslösen; Token-Schätzungen bleiben aktiv, während die USD-Hochrechnung pausiert, bis Preise vorliegen (#182, danke an @csszyft)
- `subagent` Unterstützt `waitMs: 0` und `async: true` in `external_worker_run` für sofortigen nicht-blockierenden Start und Statusabfragen bei serieller MCP-Ausführung und verhindert, dass ein ausgelassenes `cwd` auf das Plugin-Installationsverzeichnis zurückfällt (#183, danke an @GavinYeow123)

### v2.19.2

**Neue Funktionen**
- `updates` Fügt unter **Einstellungen -> Über** die beiden Update-Kanäle „Stabil“ und „Beta“ mit Vorabversionsvergleich nach SemVer 2.0, kanalgetrennter Cache-Isolierung, Wechsel zurück zu „Stabil“ ohne Downgrade und kompakten Beta-Abzeichen hinzu
- `progress` Ergänzt unter „Aufgabenfortschritt“ den Unter-Umschalter „3D-Statuskugel anzeigen“ (`progressOrb`), um den 3D-Kugel-Canvas zu deaktivieren und seine Animationsschleife sauber ohne Layout-Verschiebungen zu stoppen (#205, danke an @lkw0831)

**Fehlerbehebungen**
- `updates` Greift automatisch auf den Betriebssystem-Systemproxy (Windows/macOS/Linux) zurück, wenn der Powertools-Proxy ohne TUN und Umgebungs-Proxys nicht gesetzt sind, und fällt automatisch auf direkte Verbindungen zurück, falls der Systemproxy nicht erreichbar ist (#203, danke an @notsoabstract)
- `sidebar` Behebt, dass Hover-Antwortvorschaukarten in der Seitenleiste offen hängen bleiben, wenn der Mauszeiger innerhalb von 150ms oder über Nicht-Zeilen-Ziele wegbewegt wird, und ergänzt Pointer-Move-Bereichsprüfungen sowie eine Bereinigung verwaister Karten (#207, danke an @Hibioru421)
- `sidebar` Behebt, dass „Nativen Vier-Punkte-Spinner ausblenden“ den Spinner der Überwachungsgruppe sowie die Spinner aktiver Unteraufgaben- und Subagenten-Zeilen nicht ausblendete (#202, danke an @foreverchen9)
- `host` Ergänzt `bundleHash`-Inhalts-Fingerprinting für die Live-Injektion, damit Überschreib-Installationen derselben Version die Benutzeroberfläche sofort ohne Neustart im laufenden Betrieb neu laden

### v2.19.1

**Neue Funktionen**
- `custom-css` Fügt einen standardmäßig deaktivierten, dauerhaft gespeicherten Editor für benutzerdefiniertes CSS (`custom.css`) mit Hot-Reload sowie einen KI-Prompt-Helfer hinzu (#184 / PR #187, danke an `@csszyft`)
- `subagent` Ergänzt eine schwebende „Zitieren“-Schaltfläche bei Textauswahl samt Zitat-Chips im Folge-Eingabefeld, native einklappbare Tool-Gruppen, einen 24-Einträge-LRU-Detailcache und eine Schaltfläche zum Leeren abgeschlossener Einträge (PR #185, danke an `@csszyft`)
- `subagent` Fügt Direct-API-SSE-Streaming über alle 4 Protokolle mit Heartbeat-Timeouts und Wiederholungen sowie automatische Kontextkomprimierung mit Modell-Kontextfenster-Katalog hinzu (PR #185, danke an `@csszyft`)
- `turn-meta` Zeigt eigenständige manuelle `/compact`-Rundenkosten rechtsbündig unter der Benutzerblase an und filtert leere, fehlgeschlagene oder 429-Generierungen heraus, damit sie Komprimierungsschätzungen nicht verzerren (PR #190, danke an `@csszyft`)
- `updates` Lokalisiert die Versionshinweise unter **Einstellungen -> Über** in allen 12 Sprachen aus `docs/README_<LANG>.md` mit zweisprachigem Fallback und nicht blockierendem Lazy Loading (PR #198, danke an `@nhattuan612`)

**Fehlerbehebungen**
- `update` Entkoppelt die versionsübergreifende Paketprüfung (`crossVersion`), zeigt Update-Fehler direkt an statt bei „Wird heruntergeladen...“ hängen zu bleiben, ergänzt `update-worker.log` samt schnellem Abbruch bei abgestürztem Worker und fügt dem Download-Banner eine Schließen-Schaltfläche hinzu (#177, #193, #197 / PR #191, danke an `@jakero`)
- `subagent` Begrenzt die rechte Powertools-Subagenten-Übersicht und das angedockte Seitenpanel strikt auf die aktive Unterhaltung (automatisches Ausblenden beim Wechsel zu leeren Sitzungen mit sitzungsbezogener Wiederherstellung und Inline-Umschalter „Aktuelle / Alle“), härtet die parallele Zuordnung zu Elternsitzungen ab, behebt Ecken-Clipping bei Benutzerblasen sowie horizontalen Flex-Überlauf und verwendet Inline-SVG-Symbole für „Zitieren“ und „Websuche“
- `subagent` Behebt die Erkennung des globalen Windows-npm-Shims `codex.exe` inklusive Store-MSIX-ACL-Hinweis (#176 / PR #186, danke an `@GavinYeow123`), entfernt fest verdrahtete `maxTokens`-Obergrenzen mit Schutz gegen leeres Reasoning (PR #178, danke an `@csszyft`), bewahrt Gemini-`thoughtSignature` und native `functionCall.id` samt expliziter `syntheticId`-Kennzeichnung (#181 / PR #194, danke an `@BigApple12138`) und erlaubt direkte `http://`-Endpunkte für eigene KI-Anbieter (#201)
- `ssh` & `translate` Stellt den fehlenden Export `reconnectSshWindow` in `lib/native-client.js` (#170 / PR #171, danke an `@qimengdunjia`), `useCache`/`kind: 'title'` in `lib/translator.mjs` sowie die Sidecar-Einstellungssynchronisierung wieder her (PR #175, danke an `@everlst`)
- `accounts` Härtet die Windows-Neustart-Sicherheit ab (Junction-/Reparse-Point-Prüfungen, Quittungsvalidierung, `runSwitchExclusive`-Mutex, Win32-`1168`-Unterscheidung) und erhält ungesendete Eingabeentwürfe beim Kontowechsel-Neustart ohne VBScript (#188 / PR #189, danke an `@csszyft`)
- `ui` & `i18n` Entfernt doppelte Abschnittsüberschriften in den Beta-Einstellungen („Übersetzung“ / „Assistenz & Agenten“), behebt Flex-Shrink-Clipping in den QuickPopover-Einstellungen sowie Spaltenüberlappungen zwischen Zeitstempel und Modell in der Tabelle „Anfragen“ über alle Sprachen hinweg (PR #199, danke an `@jakero`) und vervollständigt fehlende Übersetzungen der nativen Oberfläche in allen 12 Sprachen (PR #192, danke an `@Assistest`)

### v2.19.0

**Neue Funktionen**
- `overview` Ergänzt in der Übersicht ein Projekt-/Workspace-Nutzungsringdiagramm und eine 28-Slot-Aktivitäts-Heatmap mit Wechsel zwischen Tokens, Anfragen und Kosten (PR #167, danke an `@hankexu`)
- `ssh` Unterstützt in Linux-SSH-Fenstern verschlüsselte Remote-Multi-Account-Backups, Account-Wechsel mit Wiederverbindung und Nutzungszuordnung je Anfragezeitraum (#170 / PR #171, danke an `@qimengdunjia`)
- `sidebar` Erweitert die angeheftete „Läuft“-Überwachungsgruppe um optionales Behalten ungelesener Chats, anpassbare Listenhöhe per Ziehen/Tastatur und Hover-Antwortvorschau (#165 / PR #172, danke an `@FlowerOfFire`, `@openai0229`)
- `translate` Fügt unter „Erweitert“ eine optionale automatische Übersetzung neuer Konversationstitel per nativer lokaler Umbenennung hinzu, ohne bestehende oder manuell geänderte Titel zu überschreiben (PR #175, danke an `@everlst`)
- `auto-allow` Fügt unter „Statistik & Chat“ eine standardmäßig deaktivierte automatische Genehmigung von Berechtigungsabfragen mit konfigurierbarem Umfang und Nur-Turbo-Option hinzu (PR #166, danke an `@shusfun`)
- `windows` Fügt in den Einstellungen des App-Proxys ohne TUN eine einstufige Windows-Desktop-Direktstart-Verknüpfung hinzu, die Proxy- und Debug-Flags direkt beim Kaltstart ohne Neustart anwendet (#168, danke an `@wuyi-levard`)
- `ui` Verfeinert schmale Fensterlayouts, horizontale Tab-Inhaltsübergänge, einheitliche Popover-Schließanimationen und fixierte Filterleisten (PR #162, danke an `@ChouChiu`)

**Fehlerbehebungen**
- `subagent` Gleicht das angedockte Subagenten-Panel mit reduzierter Titelleiste und zentrierter 680px-Spalte an den nativen Stil an und entfernt den redundanten „Subagenten“-Tab in der oberen Leiste
- `subagent` Behebt fehlerhafte Kontextfenster-Telemetrie bei Subagenten durch Live-Auslesen von Codex-Rollout `last_token_usage` und `model_context_window` sowie korrektes Summieren getrennter Anthropic-Cache-Tokens
- `subagent` Verhindert Abbrüche langlaufender externer Subagenten am 3-Minuten-MCP-Limit durch entkoppelte Hintergrundausführung, `waitOnly`-Fortsetzung und einen Inaktivitäts-Watchdog
- `quota` Behebt zu niedrige Kontingentschätzungen bei neu angemeldeten, bereits beanspruchten Konten durch dauerhafte Remote-Lücken-Flags über 16 Checkpoints hinaus, lockerere Erstproben-Erkennung und Vorrang verifizierter lokaler Inkremente
- `accounts` Verhindert, dass sich Zeilen im Konten-Popover der Seitenleiste bei mehr als 3 gespeicherten Konten zusammendrücken und überlappen (#173, danke an `@onekuta`)
- `tooltip` Stellt sicher, dass Hover-Tooltips in der Fußzeile jeder Runde beim Verlassen des Ziels oder Fensters zuverlässig schließen (#169, danke an `@Hibioru421`)
- `motion` Spielt manuell aktivierte Eingabefeld- und Seitenleisten-Leuchtstreifen auch dann ab, wenn im Betriebssystem reduzierte Bewegung aktiviert ist (#174, danke an `@YttriumWillow`)
- `windows` Patcht die installierte `sidecar.json` automatisch auf eine lokale ASCII-`node.exe`, wenn Nicht-ASCII-Benutzernamen Antigravitys `agy-node.cmd` blockieren (#138, danke an `@xyjddd`)

**Leistung**
- `motion` Pausiert die Eingabefeld-Leuchtanimation und die 3D-Fortschrittskugel, sobald das Fenster verborgen oder nicht fokussiert ist (PR #162)
- `sidebar` Begrenzt die DOM-Beobachtung für Hover-Antwortvorschauen gezielt statt den gesamten `document.body`-Teilbaum zu überwachen

### v2.18.0
- **Subagenten (Powertools) (Beta, standardmäßig aus)**: Delegiert Lese-, Schreib-, Test- und Review-Aufgaben im lokalen Repository über offizielles MCP (`agy-powertools_external`) und einen progressiven Skill an lokales OpenAI Codex (automatische Erkennung der eigenständigen `codex`-CLI sowie der in Windows Store / macOS `Codex Desktop` gebündelten Binärdateien mit dynamischer Modellerkennung in Originalschreibweise und modellbezogener Denkintensität) oder an eigene Anbieter über vier Protokolle, ganz ohne `PreInvocation`-Hook-Overhead.
- **Natives angedocktes Seitenpanel, Tabs und Vollbild-Arbeitsbereich**: Ergänzt in der Übersicht einen kompakten `32px`-Abschnitt `Subagenten (Powertools)` mit Kontextringen und exakten Modell-Badges; ein Klick öffnet ein angedocktes, in die native Aux-Pane-Tableiste integriertes Panel oder erweitert es zum Vollbild-Arbeitsbereich mit nativem Markdown, ausklappbaren Blöcken und Benutzerblasen für Denkprozesse, Tool-Aufrufe, `+X -Y`-Datei-Diffs, Kontext-/Geschwindigkeits-Popovers, Folge-Nachrichten sowie kopierbare Codex-Terminal-Fortsetzungsbefehle.
- **Erweiterte Direct-API-Arbeitsbereichs-Tools und anbieternative Websuche**: Direct-API-Subagenten unterstützen zeilennummeriertes Lesen, Glob-/Grep-Suche, zeilengenaue LCS-Diff-Statistiken, parallele schreibgeschützte Tool-Aufrufe, atomare Sitzungspersistenz pro Schritt sowie anbieternative Websuche über OpenAI, OpenAI Responses, Anthropic und Gemini mit automatischem Fallback-Caching.

### v2.17.3
- **Langen eingefügten Text automatisch als nativen `.txt`-Anhang speichern (closes #135)**: Ergänzt unter **Statistik & Chat -> Unterhaltungserweiterungen** den standardmäßig deaktivierten Schalter **Langen eingefügten Text automatisch anhängen** samt konfigurierbarem Schwellenwert (`1,000` / `2,000` / `4,000` / `8,000` Zeichen); lange Klartext-Einfügungen im Haupt- oder Subagenten-Eingabefeld werden automatisch in native `pasted-N.txt`-Anhänge umgewandelt und ausschließlich im privaten gesprächsbezogenen `.user_uploaded/`-Verzeichnis von Antigravity abgelegt (ohne Arbeitsbereich oder Git zu verunreinigen), inklusive automatischem Rückfall auf normales Einfügen bei >1 MB, >=5 vorhandenen Anhängen, Bild-/Dateieinfügungen oder eingeschränkten SSH-Fenstern sowie vollständiger Textwiederherstellung im Fehlerfall.
- **Optionale geräteübergreifende Nutzungssynchronisierung und Geräteverteilung in der Übersicht (integriert und härtet PR #140; danke an `@oxibys`)**: Ergänzt unter **System** die standardmäßig deaktivierte **Geräteübergreifende Nutzungssynchronisierung** zur Zusammenführung von Nutzungs- und Kostenstatistiken mehrerer Geräte über einen freigegebenen Ordner oder SSH (ohne Chat-Inhalte zu übertragen), samt Donut-Diagramm **Nutzung nach Gerät** und Gerätefiltern in der Übersicht, Geräte-Badges je Anfrage sowie der CLI [scripts/sync.mjs](../scripts/sync.mjs); gehärtet durch strikt null I/O und null SSH-Scans im deaktivierten Zustand, nicht-blockierendes asynchrones `sync.status` gegen SMB-/NAS-Hänger, Peer-JSON-Allowlist-Bereinigung und Pfadprüfungen, Kompatibilität mit `retryErrors` und `CHECKPOINT`-Komprimierungen, atomare Schreibvorgänge über [atomic-fs.mjs](../lib/atomic-fs.mjs) sowie Parität über alle 12 Sprachen.
- **Asynchrone Ein-Klick-Autoerkennung lokaler Proxys (kompakte Neuimplementierung inspiriert von PR #155; danke an `@x1han`)**: Führt das leichtgewichtige, rein asynchrone Modul [proxy-detect.mjs](../lib/proxy-detect.mjs) ein, das erst bei Klick auf **Automatisch erkennen** unter **Konten & Proxy -> Netzwerk-Proxy** startet und den OS-Systemproxy (vollständiger Pfad `reg.exe` unter Windows, `scutil` unter macOS, manueller `gsettings`-Modus unter Linux, WSL2-Host), Umgebungsvariablen sowie 6 sichere Proxy-Ports (unter Ausschluss von `:8080`/`:8888`-Entwicklungsservern) per echter TLS+HTTPS-Prüfung gegen Fehlalarme verifiziert; leert `authDraft` strikt beim Wechsel zu einem anderen `host:port`-Kandidaten, um Anmeldedaten-Lecks zwischen Proxys zu verhindern, vollständig lokalisiert in allen 12 Sprachen.

### v2.17.2
- **Unbehandelte Ablehnung in der Absichtsvorhersage (Sidecar-Absturz) und Kompatibilität mit Reasoning-Modellen behoben (closes #152)**: Behebt die abgeleitete unbehandelte `.finally()`-Ablehnung in [intent-predictor.mjs](../lib/intent-predictor.mjs), die den Node-24-Sidecar bei Abbruch oder HTTP-Fehler zum Absturz brachte; hebt `maxTokens` von `70` auf `256` an, überspringt das Zwischenspeichern leerer Vorhersagen und entfernt `<think>`/`<thought>`-Blöcke; macht `temperature` in [ai-provider.mjs](../lib/ai-provider.mjs) optional mit einmaligem automatischem Neuversuch ohne `temperature` bei HTTP-400-Ablehnung; verankert den manuellen Auslöser für die Denkprozess-Übersetzung am oberen Rand langer Denkblöcke, sodass kein Scrollen nötig ist.
- **Neu gestaltetes Aufgabenfortschritt-Panel mit nativem Live-Parsing von `update_steps` (closes #139)**: Parst `update_steps` aus `PLANNER_RESPONSE` in [progress.mjs](../lib/progress.mjs) (unterstützt JSON-Strings und Arrays, alle 5 Schrittstatus, zeitstempelbasierte Koexistenz mit `task.md` sowie die Übernahme unerledigter Checklisten über Runden hinweg); [native-panels.js](../lib/native-panels.js) behält die klare ringfreie 3D-Partikelkugel bei, ergänzt eine 20-Punkte-Kapsel-Fortschrittsleiste und native monochrome Checklisten-Symbole (pausierte offene Schritte wechseln von einem starren Spinner zu `pause`) und klappt jüngste Werkzeugspuren bei vorhandener Checkliste in den unteren Schalter `Tools N >` ein.
- **Erfassung und Kostenberechnung für `CHECKPOINT`-Kontextkomprimierungen (integriert und härtet PR #161; danke an `@csszyft`)**: Berücksichtigt echte Kontextkomprimierungen (`kind: 'compaction'`) in Nutzungssummen, geschätzten Kosten und Kontingentschätzungen über [database.mjs](../lib/database.mjs), [analytics.mjs](../lib/analytics.mjs), [dashboard.mjs](../lib/dashboard.mjs) und [session-parser.mjs](../lib/session-parser.mjs), samt verifizierter Modell-Enum-Auflösung, deterministischem Fallback auf die vorherige Generation, Schutz der Dekodiergeschwindigkeit `avgTps` vor Prefill-Verzerrung, abgestimmter Kosten-/Token-Bilanz je Runde, `.pt-compaction-tag`-Markierungen und detaillierten Hover-Tooltips in allen 12 Sprachen.
- **Atomare Dateischreibvorgänge, Sicherheits-Härtung sowie Stabilität für Updater, Proxy und macOS**:
  - **Atomare Dateischreibvorgänge über eindeutige Temp-Dateien (closes #144)**: Führt das gemeinsame Modul [atomic-fs.mjs](../lib/atomic-fs.mjs) (`${filePath}.${pid}.${uuid}.tmp`, exklusive `wx`-Erstellung, Windows-Umbenennungs-Wiederholungen und `finally`-Bereinigung) für alle 10 Einstellungs- und Cache-Schreiber ein und beseitigt parallele `ENOENT`-Wettläufe zwischen mehreren Sidecars.
  - **Fail-Closed-Authentifizierung der lokalen Sidecar-Oberfläche (closes #146)**: Härtet [sidecar-ui.mjs](../lib/sidecar-ui.mjs), sodass `/api/*` bei fehlendem oder leerem `token` stets mit `401` abgewiesen und mittels zeitkonstantem `crypto.timingSafeEqual` geprüft wird.
  - **Fallback auf GitHub Web Releases bei Rate-Limits über geteilte Proxys (closes #151, integriert PR #153; danke an `@BlankXP`)**: Wechselt bei HTTP-403/429-Limits der GitHub-API automatisch auf streng validierte GitHub Web Releases (Prüfung von Origin, Weiterleitungen und 4-KB-Limit für `.sha256` samt Proxy-Unterstützung), bewahrt zwischengespeicherte Versionshinweise derselben Version und lokalisiert `RATE_LIMITED`-Meldungen durchgängig.
  - **Deadlock des Schutzschalters für automatische Proxy-Neustarts behoben (closes #141)**: Bewahrt `lastProxyAutoRelaunchAt` bei bereitem Debug-Port, ergänzt eine automatische 30-Minuten-Abklingzeit (TTL), setzt den Zähler bei Proxy-Änderungen oder manuellem Neustart automatisch zurück und zeigt Warnungen des Schutzschalters in den Einstellungen an.
  - **Fehlklassifizierung von macOS-Electron-Helper-Bundles behoben (closes #157, integriert und erweitert PR #158; danke an `@xiaozixiaobei`)**: Filtert `Antigravity Helper.app` und eingebettete `Contents/Frameworks`-Bundles einheitlich in `resolveMacSourceApp` und `resolveAntigravityExecutable`.
- **UI-Feinschliff und Lokalisierung in 12 Sprachen**:
  - **Türkische Lokalisierung (`tr`) ergänzt, nun 12 unterstützte Oberflächensprachen (integriert und vervollständigt PR #142; danke an `@brhnshn`)**: Erreicht 100 % Parität über alle 9 externen Sprachpakete, ergänzt die türkische Übersetzungserkennung, baut [lib/calendar-vendor.js](../lib/calendar-vendor.js) mit `tr` neu, fügt [docs/README_TR.md](README_TR.md) hinzu und aktualisiert die Sprachleisten aller 12 README-Dateien.
  - **Optionale Inline-Übersetzung von Schritten und Befehlszusammenfassungen sowie i18n-Hot-Reload (integriert PR #143, closes #145, integriert PR #156; danke an `@Hi-Jiajun`, `@oxibys`)**: Ergänzt den standardmäßig deaktivierten Unter-Schalter `betaActivityTranslate` samt gebündeltem Transport (null Overhead im Leerlauf, Schutz der Originalattribute und Begrenzung paralleler KI-Anfragen), vervollständigt 12-sprachige Subagenten-/Swarm- und Tarif-Upgrade-Übersetzungen, lädt Änderungen an `custom-i18n.json` alle 4 Sekunden automatisch nach und lokalisiert fest codierte chinesische Fallback-Texte für verzweigte Sitzungen.
  - **Popover-Mikrointeraktionen und Statuskorrekturen**: Übernimmt gezielt zwei Mikrointeraktionen aus `PR #149` (danke an `@zhangr930103`) — ein Durchsatz-Sparkline der letzten 14 Anfragen mit Hover-Fadenkreuz in den Sitzungsstatistiken sowie bidirektionale Segment-/Legenden-Hervorhebung und einen zweifarbigen Schritt-Eingabecache-Balken in den Kontextdetails; gestaltet die Fortschrittsbalken im Popover **Kontokontingent** als klare abgerundete 6-px-Balken neu; speichert nicht-benutzerdefinierte Zeitraumwahlen in der Übersicht automatisch als Standardzeitraum (closes #160); bindet laufende Side Questions und aktive Subagenten auch nach Ende des Hauptzugs in den Seitenleisten-Leuchtrahmen ein (closes #150).

### v2.17.1
- **Einheitliche konzentrische Doppelring-Kontingentanzeige im Eingabefeld für gleichzeitige 5-Stunden- und Wochenlimits (closes #136, greift Konzept von PR #137 auf; danke an `@CryingCamel`)**: Ergänzt `5 Std. + Woche` unter **Einstellungen -> Statistik & Chat -> Kontingentfenster** und führt beide Limits in einer einzigen Schaltfläche mit einem `17x17`-Doppelring-SVG im Apple-Stil zusammen (äußerer Ring = 5-Stunden-Limit, innerer Ring = Wochenlimit; unabhängig semantisch gefärbte Ringe und `94% / 77%`-Werte öffnen ein gemeinsames **Kontokontingent**-Popover; fällt bei Ein-Pool-Modellen sauber auf einen Einzelring zurück und respektiert **Dezentes Grau**, **Nur Symbole** sowie schmale responsive Layouts).
- **Verschachtelte Subagenten-Aufklappschalter in einzeiligen Übersichtszeilen erhalten und vollständige Titel per Hover-Tooltip ergänzt (closes #132, in Anlehnung an PR #134; danke an `@PIGzyj233`)**: Behält das kompakte einzeilige `32px`-Layout der Subagenten-Zeilen in der Übersicht bei, hängt einen React-sicheren Inline-Proxy-Schalter für verschachtelte Elternzeilen ein (inklusive `expand_more`-Fallback und Live-Beobachtung der Kindanzahl) und versieht alle Subagenten-Titel mit themenangepassten Powertools-Hover-Tooltips, die beim Überfahren nach links den vollständigen, ungekürzten Titel anzeigen.
- **Stufenlose Geschwindigkeitsregler für Aktiver Eingabefeld-Leuchtrahmen und Seitenleisten-Leuchtrahmen für aktive Chats (closes #127)**: Ergänzt unter **Bewegung & Seitenleiste** für beide Leuchtrahmen stufenlose Regler von `0.25x - 2.0x` (Standard `1.0x`, Schrittweite `0.05x`, portabel über Einstellungs-Export und -Import) mit verzögerungsfreier WebGL-Phasenanpassung ohne Phasenreset und synchronisierter Vorschau in den Einstellungen.
- **Endlose Wiederholungsschleife beim In-App-Update behoben, wenn ein neueres Release den 12-Stunden-Cache überholt (closes #124)**: Gibt im Backend bei `update.install` strukturierte `VERSION_CHANGED`-Metadaten zurück und aktualisiert `update-check.json` sofort; **Über**, das schwebende Erinnerungsbanner und das Aux-Pane synchronisieren sich automatisch auf die neueste Version und bieten im Fehlerfall die Schaltfläche **Erneut prüfen**.
- **Wirkungslosen macOS-Direktstarter und Sitzungsabmeldung beim automatischen Kaltstart-Neustart behoben (closes #126, closes #128, inklusive PR #129; danke an `@statertly-pixel`)**:
  - Filtert Electron-Helper-Binärdateien (`Antigravity Helper`) aus `RECORDED_NODE` / `nodePath` heraus und repariert zuvor erzeugte fehlerhafte `.app`-Starter-Wrapper beim Upgrade automatisch (#126 / PR #129);
  - Fügt vor dem automatischen macOS-Kaltstart-Neustart eine Anlauf-Schonfrist (`missingPortPolls >= 2`) hinzu, beendet zuerst den Hauptprozess sauber und wartet, bis der gesamte `.app/Contents/`-Prozessbaum (einschließlich `Contents/Frameworks/`-Helpern und `language_server`) vollständig beendet ist, entfernt `-n` bei `/usr/bin/open` für einen Einzelinstanz-Start und bereinigt verbleibende Umgebungsvariablen in `cleanGuiEnv`.
- **Persistenter inkrementeller DB-Ereignis-Cache auf Festplatte und deutlich schnellere Dashboard-/Kontingent-RPCs (integriert und härtet PR #122; danke an `@lnb-git`)**: Speichert `.db/-wal`-signierte inkrementelle Ereigniseinträge dauerhaft in `plugin_data/agy-powertools/db-events-cache.json` und vermeidet unnötige erzwungene vollständige SQLite-Neuscans in `dashboard` und `quota.observe`; gehärtet mit Regex-Prüfung für Cache-Dateinamen, Schema-Validierung und Normalisierung deserialisierter Ereignisse sowie sofortigem Schreiben auf die Festplatte bei explizitem `force: true`.
- **Lokalisierung für Brasilianisches Portugiesisch (`pt-BR`) ergänzt, nun 11 unterstützte Oberflächensprachen (integriert und vervollständigt PR #123; danke an `@weesrnp`)**: Bringt `pt-BR` auf 100 % `v2.17.1`-Parität über alle 724 `uiEntries`, bindet `pt-BR`-Übersetzung und Übersprungserkennung in [lib/translator.mjs](../lib/translator.mjs) ein, baut [lib/calendar-vendor.js](../lib/calendar-vendor.js) mit `ptBR` neu, ergänzt [docs/README_PT_BR.md](README_PT_BR.md) und fügt `Português (BR)` in den Sprachleisten aller 11 README-Dateien hinzu.

### v2.17.0
- **Neuer 6. Einstellungsbereich „Erweitert“ (alle experimentellen KI-Funktionen standardmäßig deaktiviert, 0 Byte dank On-Demand-Lazy-Loading)**:
  - **Denkprozess-Übersetzung (Beta)**: Kommt ab Werk mit anmeldefreiem **Google Übersetzer** (Google Translate mit dreistufigem Fallback `translateHtml` + `gtx` + Microsoft Edge über den Plugin-Proxy-Kanal, sofort ohne Einrichtung nutzbar) sowie optionalem Streaming über ein eigenes KI-Modell. Strikt auf ausklappbare Denkblöcke beschränkt, schützt Codeblöcke, Inline-Code, URLs und Bezeichner per Platzhalter-Maskierung; unterstützt „Nur Übersetzung“ oder „Zweisprachig“, automatisches Viewport-Lazy-Loading oder „Manueller Klick“, linksbündiges Umschalten zwischen „Original“ und „Übersetzt“ pro Block, vollständiges Block-Caching nach dem Streaming für verzögerungsfreies Wiederöffnen sowie automatisches Löschen des lokalen `0600`-Caches (7 Tage) beim Deaktivieren.
  - **Eingabe-Absichtsvorhersage (Beta)**: Erzeugt nach abgeschlossener Antwort bei leerem Haupteingabefeld bedarfsgesteuerte Fortsetzungsvorschläge und löst bei älteren inaktiven Chats erst nach gezieltem Klick oder `Tab`-Fokus ins leere Feld aus (keine API-Aufrufe beim Durchblättern der Seitenleiste). Nach `160ms` Wartezeit wechseln sanft animierte Ladehinweise in 10 Sprachen direkt in der Zeile, bis der Vorschlag als dezenter grauer Geisttext samt `Tab`-Hinweis erscheint (`Tab` übernimmt den Text ohne automatisches Senden; erneutes Leeren stellt den im Arbeitsspeicher zwischengespeicherten Vorschlag sofort wieder her; Tippen, Einfügen, IME-Eingabe oder `Esc` brechen laufende Anfragen sofort ab; keine Datenspeicherung auf der Festplatte).
  - **Multiprotokoll-„Eigene Anbieter“ und einheitliche „Modellauswahl“**: Erweitert [proxy.mjs](../lib/proxy.mjs) um POST-, JSON- und SSE-Streaming; verwaltet mehrere benannte Anbieter getrennt in der lokalen `0600`-Datei `ai-providers.json` (isoliert vom Einstellungs-Export und -Import). Der Dialog „Anbieter hinzufügen“ / „Anbieter bearbeiten“ nutzt das segmentierte Auswahlfeld aus der Preisseite für **OpenAI-kompatibel**, **OpenAI Responses**, **Anthropic-kompatibel** und **Gemini-kompatibel**, ergänzt um ein Augen-Symbol zum Ein- und Ausblenden des API-Schlüssels, Ein-Klick-Modellabruf mit durchsuchbarer Mehrfachauswahl sowie Verbindungstest; darunter lassen sich **Standardmodell**, **Modell für Denkprozess-Übersetzung** und **Modell für Absichtsvorhersage** einheitlich zuweisen.
- **Ruhige Eingabezeilen-Indikatoren und MD3-Expressive-Kontingent-Popover mit Wellenbalken (closes #115, closes #116)**:
  - Unter **Statistik & Chat** kommen **Stil der Eingabezeilen-Indikatoren** (`Semantisch` / `Dezentes Grau`) und **Nur Symbole** (blendet Inline-Zahlen für eine minimalistische Fußzeile im Codex-Stil in Haupt- und Subagenten-Eingabefeldern aus) sowie der Farbton **Monochrom** für den **Kontingent-Halo am Eingabefeld** hinzu.
  - Neu ist die optionale **Kontingentanzeige in der Eingabezeile** (standardmäßig aus) samt eigenem **Kontingentfenster** (`Auto (niedrigeres)` / `5-Stunden-Limit` / `Wochenlimit`) für den Kontingent-Pool des aktiven Modells; ein Klick öffnet das neu gestaltete, `268px` kompakte Popover **Kontokontingent** mit **Material 3 Expressive**-Wellen-Fortschrittsbalken (sinusförmige aktive Spur, 4px-Lücke, gerade Basisspur, Endpunkt) und klarer Gruppentypografie.
- **Übersichtspanel in schmalen Fenstern anheften (closes #114)**: Ergänzt im umbenannten Bereich **Bewegung & Seitenleiste** die Option **Übersicht in schmalen Fenstern anheften** (standardmäßig aus) samt monochromem Pin-Symbol in der Übersicht-Titelleiste (Kontur im gelösten, gefüllt im angehefteten Zustand); hält das rechte Übersichtspanel bei schmalen Fenstern angedockt und respektiert manuelles Einklappen.
- **Feinschliff für Einstellungen und Schnellübersicht**:
  - Die **Titelleisten-Schnellübersicht** und die Verwaltungsseite merken sich dauerhaft den zuletzt geöffneten Tab sowie die gewählte Einstellungskategorie über Schließen, Wiederöffnen und Gesprächswechsel hinweg;
  - Der zweite Einstellungsbereich heißt nun **Bewegung & Seitenleiste**, und uneinheitliche Pill-Schaltflächen (Übersetzungs-Engine, Anzeigemodus, Auslösemodus, Indikatorstil, Halo-Farbton, Seitenleisten-Strahlstil) wurden zu einheitlichen Dropdown-Menüs vereinheitlicht;
  - Vollständige Lokalisierung aller neuen Bedienelemente und 10 Ladehinweise in allen 10 Oberflächensprachen inklusive umfassender automatisierter Tests.

### v2.16.14
- **Regression beim Windows-Kontowechsel behoben, die `process-list-unavailable` meldete und die Wiederherstellung der Anmeldedaten übersprang (closes #120)**: Schreibt `listWindowsCredentialWriters()` in [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) neu, um langsame, unbegrenzte `tasklist /FI USERNAME`-Timeouts zu vermeiden, indem zunächst ein schneller ungefilterter `tasklist /FO CSV /NH`-Lauf ausgeführt, der nicht passende `PID 0` (`System Idle Process`) übersprungen und nur bei vorhandenen Schreibprozessen gezielt pro passendem `IMAGENAME + USERNAME` mit Unterstützung lokalisierter Leerergebnisse abgefragt wird.
- **WSL2-Proxy-Neustartfehler und `not-applied`-Fehlabgleichsschleifen behoben (closes #113)**: Kopiert `relaunch-worker.mjs` bei WSL2-Neustarts stets in das Windows-Verzeichnis `%TEMP%` mit passendem Arbeitsverzeichnis `cwd` (verhindert 9P-UNC-Hänger über das 6-s-ACK-Timeout hinaus), reicht `--wsl-distro=<distro>` mit Allowlist-Prüfung weiter und überträgt bzw. bereinigt in [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) Proxy-Umgebungsvariablen, `AGY_POWERTOOLS_PROXY_SPEC` und `GODEBUG` für WSL2-Aufträge über unidirektionale `WSLENV`-`/u`-Einträge.
- **`node:sqlite`-fähige Node-22.5+-Laufzeiten auf SSH-Remote-Hosts bevorzugt erkennen (inklusive PR #117; danke an `@dubhe`)**: Aktualisiert [ssh-remote.mjs](../lib/ssh-remote.mjs), um `nvm`, `fnm`, `mise`, `asdf`, `volta` und `~/.antigravity-hub-server/bin/agy-node` nach der höchsten `node:sqlite`-fähigen Node-Version zu durchsuchen, ergänzt um verankerte Versionssegment-Filterung und `set -e`-Sicherheit.

### v2.16.13
- **CNY-Währungsumrechnung auf stille automatische Live-Wechselkurse umgestellt (fester Offline-Fallback `6.7`, keine Wechselkurs-UI)**: Ergänzt `createExchangeRateStore` in [pricing.mjs](../lib/pricing.mjs), das bei gewählter CNY-Anzeige über `createProxyFetcher()` im Hintergrund kostenlose öffentliche USD-zu-CNY-Kurse abruft (primär `open.er-api.com`, Fallback `api.frankfurter.app`, 24-Stunden-Lokalcache, stiller Fallback `6.7` im Offline- oder Fehlerfall), und entfernt das manuelle Wechselkursfeld sowie den Referenzkurshinweis aus den Einstellungen und der Preisseite.
- **Fehlende Runden-Fußzeilentelemetrie und `...`-Verzweigungsschaltfläche unter Antigravity 2.35.2 behoben (closes #111)**: Führt die fokussierte Hilfsfunktion `findResponseActionRow()` ein, die innerhalb einer einzelnen Runde über `[data-turn-content]` / `worked-for-collapsible` hinaus nach oben sucht, Einzelbutton-Tooltip-Wrapper entfernt und gestuft über Attribute, Icon-Ligaturen, verknüpfte Tooltips sowie React-Fiber-Metadaten zurückfällt, während der `responseDoneCache`-Cache-Treffer wiederhergestellt wird.
- **Breite des Schnellübersicht-Popovers bei schmaleren Fenstern anhand des linken Freiraums erhalten (closes #110, inklusive PR #109; danke an `@qimengdunjia`)**: Ersetzt das feste Schrumpfen auf `64vw` bei `.pt-qp-pop` durch den dynamisch gemessenen Wert `--pt-qp-max-w`, sodass das breite zweispaltige Layout in Viewports von `960px–1468px` erhalten bleibt, und bereinigt das Attribut beim Schließen, Deaktivieren oder Entfernen.
- **Vietnamesische Lokalisierung (`vi`) und `docs/README_VI.md` ergänzt (inklusive PR #112; danke an `@nhattuan612`)**: Erweitert Powertools auf 10 unterstützte Sprachen mit vollständiger Parität aller 623 `uiEntries`, abgestimmtem Regex-Abgleich für `Worked for` / `Đã xử lý` sowie `Tiếng Việt`-Sprachlinks in allen 10 README-Dateien.

### v2.16.12
- **Neu gestaltete kategorisierte Einstellungs-UI mit kategorieübergreifender Live-Suche**: Gliedert die Einstellungen oben in 5 segmentierte Kategorien („Allgemein“, „Strahlen & Seitenleiste“, „Statistik & Chat“, „Konten & Proxy“, „System“) samt Live-Suchfeld über alle Kategorien; ordnet 4 untergeordnete Schalter (Vier-Punkte-Ladeanzeige ausblenden, Halo-Kontingentfenster, Klick auf Dauer zum Aufklappen der Tools, abgelegte Projekte automatisch anheften) ihren jeweiligen Eltern-Bereichen zu, entfernt 3 doppelte Seitenansichtszeilen bei erhaltener Speicherung, fasst Exportieren / Importieren / Zurücksetzen in einer sauberen Zeile zusammen, strafft Beschreibungen und hält „Über“ dauerhaft am unteren Rand sichtbar.
- **Neue Stile „Innenpuls“ und „Außenpuls“ für den aktiven Seitenleisten-Leuchtrahmen**: Bietet eine gestochen scharfe 1-px-Kontur mit 3 asynchron driftenden und atmenden Lichtfeldern in teilerfremden Perioden, kontinuierlichem Farbfluss bei Mehrfarb-Paletten, kompaktem abschneidungsfreiem Außenleuchten, fester Vorschaugröße ohne Versatz, vollständiger Lokalisierung in allen neun Sprachen sowie Hell-/Dunkel-Kontrastabstimmung; „Unterer Lichtlauf“ bleibt Standard.
- **Hybrider Ein-Schritt-Direktstart für macOS (closes #87, closes #101, inklusive PR #105; danke an `@puyialeng233-spec`)**: Liefert die gemeinsame Live-Konfigurations-Start-Engine [launch-macos.mjs](../scripts/launch-macos.mjs) sowie reine macOS-Steuerelemente in den Einstellungen („Starter-App erstellen“, „Im Finder anzeigen“, „Starter-App löschen“ und „Startbefehl kopieren“) zur optionalen Verwaltung einer leichtgewichtigen `LSUIElement`-App unter `~/Applications/Antigravity (Powertools).app` inklusive automatischem `.icns`-Abgleich und `lsregister -f/-u`-Bereinigung.
- **Token-Einheit, leichtgewichtige CNY-Währungsanzeige und Stunden-Formatierung für Laufzeiten**:
  - Ergänzt **Token-Einheit** (international `K / M / B` mit Übergang auf `B` ab 1 Milliarde sowie Chinesisch `万 / 亿` und Traditionelles Chinesisch `萬 / 億`) in Übersicht, Anfragen, Kontextfenster, Sitzungsstatistiken, Subagenten und Runden-Fußzeile;
  - Ergänzt **Anzeigewährung** (`USD $` / `CNY ¥`) ganz ohne externe Netzwerkabhängigkeiten, mit eingebautem Referenzkurs `7.2` und optionalem eigenem Wechselkurs über alle Kostenansichten und die Preisseite hinweg;
  - Formatiert Laufzeiten `>= 1 Std.` in Sitzungsstatistiken und Subagenten-Telemetrie automatisch als Stunden / Minuten / Sekunden (`21h 53m 18s` / `21小时53分18秒`) und in den Uhren des Aufgabenfortschritts als `h:mm:ss`.
- **UI-Feinschliff und Interaktionskorrekturen**: Verhindert das automatische Aufklappen des ersten Subagenten-Tooltips beim Öffnen des Kontextrings (erfordert jetzt Tastaturfokus `:focus-visible`) und beschränkt Subagenten-Tooltips strikt auf den Subagenten-Namen; entfernt überflüssige Tooltips am Fortschrittskreis und der Überschrift in der Übersicht; entfernt die ungenutzte Zeile „Cache-Fenster“ aus den Sitzungsstatistiken; ersetzt die fehlerhafte `stop`-Ligatur auf „Vorschau stoppen“-Schaltflächen durch ein klares Inline-SVG-Symbol.
- **Backend-Zuverlässigkeit und Härtung der Sicherheitsgrenzen (selektive Integration von PR #102, PR #103, PR #105, PR #106; danke an `@puyialeng233-spec`)**:
  - Setzt `NODE_USE_ENV_PROXY: "0"` explizit in `sidecar.json` und Update-Workern, um vererbte Host-Proxy-Flags zu neutralisieren;
  - Erkennt `language_server_windows_*.exe` und `agy.exe` im Windows-Neustarter mit Fail-Closed-Validierung für `tasklist`, bewahrt benutzerdefinierte `ANTIGRAVITY_USER_DATA_DIR`-Pfade, prüft E-Mail-Anmeldedaten Fail-Closed, stellt das Win32-JSON-Parsing auf `.NET JavaScriptSerializer` um und ergänzt strenge Schutzmechanismen für die Multi-Konto-Kontingentzuordnung sowie Sperren gegen parallele Kontowechsel;
  - Ergänzt die Phase `submitting`, monotone `requestId`-Werte und `lastUpdateActionAt` in `sidecar-ui.mjs`, um Polling-Wettlaufbedingungen beim Update auszuschließen;
  - Verankert Wurzelpfade per `realpathSync.native` über den gesamten Update-Lebenszyklus (`TOCTOU`-Schutz) und sichert alle Bereinigungs- und Entsperrpfade in [lifecycle.mjs](../lib/lifecycle.mjs) und [update-manager.mjs](../lib/update-manager.mjs) mit `assertOwnedPath` ab.

<details>
<summary>Ältere Versionen anzeigen (v2.16.4 - v2.16.11)</summary>

### v2.16.11
- **Sidecar-Absturz unter SOCKS5-Proxys behoben und Proxy-Neustartstabilität erhöht (#93, #64)**: Entfernt `NODE_USE_ENV_PROXY` (was Node `fetch` bei SOCKS5/SOCKS5H zum Absturz bringt), stellt [pricing.mjs](../lib/pricing.mjs) auf `createProxyFetcher()` um, erhöht das Windows-Neustart-ACK-Timeout auf 6 s und leert `lastRelaunchAt` im Fehlerfall, aktiviert automatische Neustarts bei externen Proxy-Konfigurationsänderungen, führt `configureLaunchers()` nicht-blockierend aus und erhält die 24-Stunden-Neustartsperre über 4-s-Debug-Port-Abfragen hinweg.
- **Konto-Vermischung bei Multi-Konto-Wechseln und macOS-Schlüsselbund-Präfix-Dekodierung behoben (#97, #95)**: Ergänzt `refreshHash`-Extraktion und Kollisionsschutz, beendet vor der dynamischen Wiederherstellung der Ziel-Anmeldedaten und dem Bereinigen von `credential-user-scope` nur noch `language_server.exe`-Prozesse des aktuellen Benutzers (ohne die IDE bei erhöhten Prozessen oder vorübergehenden Fehlern geschlossen zurückzulassen), ergänzt `fromLsAddress`-Prüfung samt `switchMismatch`-Selbstheilungshinweis und entpackt das macOS-Präfix `go-keyring-base64:` einheitlich in JS und Win32-C#.
- **Windows-`.gemini`-NTFS-Junctions unterstützt und hängendes Installationsbanner im Aux-Pane behoben (#96, #100)**: Erlaubt in [lifecycle.mjs](../lib/lifecycle.mjs) (`assertOwnedPath`) Symlinks/Junctions auf `.gemini`-Wurzelebene bei weiterhin strikter Ablehnung interner Symlinks, ergänzt einen volumenübergreifenden `EXDEV`-Kopier-Fallback, zeigt `update.install`-Fehlermeldungen auf der „Über“-Seite an und setzt das Installationsbanner im Aux-Pane zurück, sobald der Updatestatus von `installing` auf `idle` wechselt.
- **Ungleichmäßige benutzerdefinierte Schriftstärken und `font-variation-settings`-Drift auf `body` behoben**: Führt in [native-ui.js](../lib/native-ui.js) eine monotone Schriftstärken-Skala `--agy-fw-*` ein, überschreibt die Host-Tailwind-Variablen `--font-weight-*` sowie `font-variation-settings: normal` auf `body` und leitet Panel- und Seitenleisten-Monitor-Stile über `--agy-fw-*` (keine Änderung bei deaktivierter benutzerdefinierter Schriftstärke).
- **Heap-Korruptionsabsturz unter Node 24 unter Windows beim Scannen binärer `.lnk`-Verknüpfungen behoben**: Ersetzt `utf16le.toLowerCase()` in [launcher.mjs](../lib/launcher.mjs) durch einen allokationsfreien Rohbyte-Scanner (`containsFoldedBytes`) für ASCII sowie gerade und ungerade UTF-16LE-Offsets.
- **Zeichenlimit in `custom-i18n.json` angehoben und drei Community-PRs integriert (#94, PR #98, PR #86, PR #83; danke an `@mutezebra`, `@Nazumeki`, `@Hi-Jiajun`)**:
  - Erhöht das Limit pro Eintrag in `custom-i18n.json` von 400 auf 2000 Zeichen (#94).
  - Unterstützt nachgestelltes `:line[:col]` bei `file://`-URLs in lokalen und SSH-Remote-Fenstern inklusive Pfaden mit `#`, literalen POSIX-`:Ziffer`-Dateinamen und ungültigen `:0`-Indizes (PR #98).
  - Übernimmt das bündige 12-px-Einstellungslayout ohne doppelte Trennlinien sowie den symmetrischen 6-Farben-Seitenleisten-Leuchtrahmen mit abgestimmter Hellmodus-Weichzeichnung und Live-Synchronisierung der `quota`-Farbtöne (PR #86).
  - Integriert gezielt 400 statische UI-Texte in neun Sprachen mit `controlOnlyLabels`-Titelschutz, Korrekturen für die Tabelle für Traditionelles Chinesisch sowie kontextbewussten Themen-Tooltips in der Übersicht (PR #83).

### v2.16.10
- **Umgehung des HTTPS-Proxytunnels bei Update-Prüfungen behoben (PR #92, #90, danke an `@qimengdunjia`)**: Verwendet einen dedizierten `https.Agent` für den getunnelten TLS-Socket statt `agent: false`, erhält `AbortSignal` während des Body-Streams und gleicht Update-RPC-Timeouts auf 18 s an.
- **Windows-IME-Flackern bei langen Tool-Aufrufketten behoben (#89)**: Begrenzt `composerRingSig` auf tatsächlich sichtbare Schaltflächenfelder und lässt geöffnete Popover den Live-Status direkt lesen.
- **Export und Import persönlicher Einstellungen ergänzt (#88)**: Exportiert und importiert portierbare Einstellungen als JSON ohne Kontodaten oder Proxy-Zugangsdaten und setzt auf anderen Systemen fehlende Schriftarten sauber zurück.

### v2.16.9
- **Windows-Neustart auf statischen Node.js-Worker umgestellt, um Fehlalarme von Unternehmens-AV/EDR zu vermeiden**: Nutzt die signierten/geprüften Paketdateien `scripts/relaunch-worker.mjs` und `scripts/relaunch-antigravity.cmd` vollständig ohne PowerShell, dynamische `.ps1`/`.lnk`-Erstellung, `WScript.Shell`, versteckte Flags oder Selbstlöschung, ergänzt um reinen Node-`.lnk`-Vorfilter, echte ACK-Prüfung und sauberen Fallback auf manuellen Neustart.
- **Überhöhte Spitzengeschwindigkeiten (`peakTps`) durch gepufferte Tool-Aufruf-Bursts behoben**: Stuft extreme Kurz-Tail-Pufferungen (`< 1500 ms`, `< 6 %` Anteil, `>= 500` Tokens) auf die Gesamtgeschwindigkeit zurück (inkl. bestehender Archive) und berechnet `robustPeakTps` aus anhaltenden Streams mit Tukey-Ausreißerfilter bei vollem Erhalt echter Hochgeschwindigkeits-Flash-Streams.

### v2.16.8
- **Dateien über 20 MB beim Ablegen im Eingabefeld als native Dateireferenz einfügen (#46)**: Behält das native 20-MB-Limit für normale Dateien bei und fügt lokale Dateien über 20 MB ohne Einlesen des Dateiinhalts als native Dateireferenz ein (einschließlich gemischter Ablagen sowie Isolation von Seitenleiste und SSH-Remote-Fenstern).
- **Kontextschutz für Seitenleisten-Menüübersetzungen in allen neun Sprachen (inkl. PR #82, danke an `@statertly-pixel`)**: Beschränkt `Project`, `Sort Conversations`, `Sort Projects`, `Auto Pin`, `Archived Only`, `Subtitles` und `Decorations` auf Menükontexte, damit gleichnamige Unterhaltungs- oder Projekttitel unverändert bleiben.

### v2.16.7
- **Native Lokalisierung in neun Sprachen (inkl. Französisch-PR #80, danke an `@oxibys`)**: Ergänzt Französisch, Japanisch, Koreanisch, Deutsch, Spanisch und Russisch als modulare On-Demand-Sprachpakete (`lib/locales/` und `i18n.pack`-RPC) samt vollständiger READMEs in allen neun Sprachen.
- **Übersetzung des Seitenleisten-Menüs „Anzeigeoptionen“ vervollständigt (#79)**: Ergänzt `Sort Conversations`, `Sort Projects`, `Auto Pin`, `Archived Only`, `Subtitles`, `Decorations` sowie menübezogenes `Project` ohne echte Projektnamen oder Code anzutasten.
- **Verbleibendes Windows-Terminal-Fenster nach Windows-11-Neustart behoben (#61 Folgekorrektur, danke an `@poneisme`)**: Startet `Antigravity.exe` über einen fensterlosen CUI-Zwischenschritt (`-LaunchOnly`) per `Start-Process`, sodass ConPTY-Handle-Vererbung und Konsolenbindung ohne Virenscanner-Fehlalarme vollständig getrennt werden.

### v2.16.6
- **Nicht anklickbare Unterhaltungszeilen bei aktivem Seitenleisten-Leuchtrahmen behoben**: Die untergeordnete `position: relative`-Überschreibung wurde entfernt, die den `position: absolute; inset: 0`-Zeilenlink von Antigravity zusammengedrückt hatte; Zeilen und Hover-Schaltflächen sind wieder vollständig anklickbar.
- **Ebenenanordnung und Randausblendung des unteren Seitenleisten-Leuchtrahmens verfeinert**: Die `pointer-events: none`-Ebene wurde über die Hover-Aktionsleiste (`z-index: 20`) angehoben, um harte rechteckige Abschnitte hinter Hover-Symbolen zu vermeiden, und mit linken/rechten Ausblendmasken (`.agy-sb-fade`) für sanftes Ein- und Auslaufen versehen.

### v2.16.5
- **Genauigkeit von Wochenkontingent und Nutzungsstatistiken korrigiert (#63)**:
  - `lib/quota.mjs`: Verhindert, dass genullte oder zurückgefallene Scans gültige Checkpoints überschreiben, und erhält gemessenen Fortschritt bei lokalen Verlaufsrückgängen.
  - `lib/dashboard.mjs`: Ordnet jede Anfrage den Wochenfenstergrenzen ihres eigenen Kontingent-Pools zu (Gemini / Claude / Argon), statt einen gemeinsamen frühesten Startzeitstempel über alle Pools zu teilen.
  - `lib/analytics.mjs`: Speichert ein atomares Nutzungsarchiv pro Profil (90 Tage Aufbewahrung, bis zu 20.000 Anfragen), damit Wochenwerte beim Bereinigen alter `.db`-Dateien nicht absinken.
- **UI-Bereinigung und Einstellungsübersetzungen**:
  - Redundante Hover-Tooltips an Kontextring, Subagenten-Ring und Geschwindigkeitsauslöser entfernt (`aria-label` bleibt erhalten), damit keine Tooltips geöffnete Popover überdecken.
  - Kostenkarte der Übersicht und Kostenspaltenkopf in den Modellstatistiken gestrafft: ausführliche Hover-Tooltips, Preisbasis-Untertitel und gepunktete Unterstreichung entfernt, sodass nur Gesamtkosten und Durchschnittskosten pro Anfrage verbleiben.
  - 5 fehlende Übersetzungen für Einstellungen in Antigravity 2.35.2 ergänzt (`Search shortcuts...`, `Settings for conversations outside of projects`, `Hide breakdown`, `Notification settings`, `Automatic check for updates`).
- **Community-PRs & Verbesserungen**:
  - **Auswahl für lokale Schriftart und Schriftschnitt (PR #78, danke an `@awei84`)**: Einzeilige native Auswahl für Schriftfamilie und Schriftschnitt mit OpenType-`name`-Tabellenauswertung, Alias-Suche und Filterung auf tatsächlich verfügbare Schriftschnitte (Icon-Fonts und xterm-Terminals ausgenommen).
  - **Unterer Seitenleisten-Leuchtrahmen und angeheftete Gruppe „Aktive Unterhaltungen“ (PR #76, danke an `@whitzard0421`)**: Beide standardmäßig aus; reines CSS-Leuchten an der Unterkante mit 1-px-Lichtlinie (ohne WebGL, respektiert `prefers-reduced-motion`) und nativer Seitenleisten-Typografie.
  - **Ordner auf die Seitenleiste ziehen zum Erstellen von Projekten (PR #73, danke an `@niuanhua-ydy`)**: Erstellt oder öffnet Projekte per Drag-and-Drop lokaler Ordner mit Verzeichnis-/Symlink-Prüfung und Isolation in SSH-Remote-Fenstern.
  - **Runden-Fußzeilentelemetrie (PR #65, danke an `@wwwsideexiecom-boop`)**: Standardmäßig aus; zeigt Modell, Cache-Trefferrate, Eingabe-/Ausgabe-Tokens und geschätzte Kosten je Runde inline und im Hover-Detail.

### v2.16.4
- **Vererbung der Konsolensitzung beim Windows-Neustart behoben (#61)**: Startet `Antigravity.exe` über `ProcessStartInfo` (`UseShellExecute = $false`, `CreateNoWindow = $true`) im Neustartskript, damit die neue Instanz keine PowerShell-Konsolensitzung erbt.
- **Große macOS-OAuth-Anmeldedaten ohne Lecks in `argv` behoben (#75)**: Nähern sich `/usr/bin/security -i`-Hex-Befehle dem 4096-Byte-Zeilenlimit, erfolgt das Schreiben über `/usr/bin/osascript -l JavaScript` via `stdin` mit `Security.framework`, sodass Anmeldedaten bei jeder Größe aus `argv` herausbleiben.
- **Polling- und Übertragungsaufwand bei langen Unterhaltungen reduziert (#62)**: Zwischenspeicherung geparster Sitzungs-Snapshots im Sidecar nach Dateizeitstempeln, Ausführungsstatus, Preisen und Einstellungen; gibt `{ unchanged: true, stateRev }` zurück und führt laufende Phasentimer lokal im Renderer weiter.
- **Cooldown und Wettlaufbedingung beim macOS-Kaltstart-Neustart behoben (#64)**: Setzt Cooldown-Zeitstempel zurück, sobald Debug-Port oder Proxy bereit sind, ergänzt Start-Wiederholungen für den Proxy und koordiniert parallele Kaltstart-Prüfungen auf höchstens einen Neustart.
- **Tastenkürzel und Entwurfswiederherstellung bei direkter Bearbeitung korrigiert (#70)**: Respektiert die Host-Einstellung `sendWithModEnter`, verdeutlicht das Bearbeitungsbanner und stellt vorherigen Entwurf samt Anhängen wieder her, falls ein anderes Fenster die Unterhaltung startet.
- **Aufblitzen der Fallback-Gliederung beim Unterhaltungswechsel verhindert (#74)**: Ergänzt ein 220-ms-Zeitfenster für das Einbinden des nativen `conversation-navigator`, bevor `.pt-outline` gerendert wird.
- **Benutzerdefinierte Übersetzungen, Slash-Befehle 2.35 und OS-Spracherkennung ergänzt (#68, #69)**: Lädt additive Überschreibungen aus `plugin_data/agy-powertools/custom-i18n.json`, übersetzt 10 neue 2.35-Slash-Befehle, erkennt die Standardsprache anhand des Betriebssystem-Locales und setzt Einstellungen über `settings.reset` zurück.
- **Community-PRs**: Frühstart-Wiederherstellung für SSH-Remote (PR #67, `@qimengdunjia`), Zusammenführung von Antigravity-CLI-Telemetrie und Argon-Kontingent-Pool (PR #71, `@zhangyu-ch`) sowie fixierte Kopf- und Filterleisten auf Verwaltungsseiten (PR #72, `@niuanhua-ydy`).

</details>

Das vollständige Änderungsprotokoll finden Sie in [README_EN.md#changelog](../README_EN.md#changelog).

---

## Lizenz & Links

- **Lizenz**: [MIT-Lizenz](../LICENSE) (benutzerdefinierter Zeitraum-Kalender auf Basis von HextaUI mit `react-day-picker` und `date-fns`; siehe [lib/vendor/NOTICE.txt](../lib/vendor/NOTICE.txt))
- **Fehler & Vorschläge**: [GitHub Issues](https://github.com/WhiteBr1ck/agy-powertools/issues) (bitte Betriebssystem, Antigravity-Version und Plugin-Version angeben)
- **Community**: [LINUX DO](https://linux.do/)
