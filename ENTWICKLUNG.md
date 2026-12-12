# Mitentwickeln an Fotocomp

Diese Anleitung ist für alle, die an Fotocomp mitarbeiten – auch ohne grosse
git-Erfahrung. Wir arbeiten mit **Visual Studio Code** und **Claude Code**. Claude kennt
unsere Regeln aus der Datei [CLAUDE.md](CLAUDE.md) und hilft bei jedem git-Schritt.
Die Regeln auf einer Seite: [CONTRIBUTING.md](CONTRIBUTING.md).

**Inhalt**

1. [Das Prinzip in einem Bild](#1-das-prinzip-in-einem-bild)
2. [Einmalig einrichten](#2-einmalig-einrichten)
3. [Der tägliche Ablauf](#3-der-tägliche-ablauf)
4. [Wann ein neuer Branch?](#4-wann-ein-neuer-branch)
5. [Zusammenführen mit einem Pull Request](#5-zusammenführen-mit-einem-pull-request)
6. [Beta testen](#6-beta-testen)
7. [Stabile Version veröffentlichen](#7-stabile-version-veröffentlichen)
8. [Beta-Instanz auf dem NAS einrichten](#8-beta-instanz-auf-dem-nas-einrichten)
9. [GitHub einrichten (für den Besitzer des Repositorys)](#9-github-einrichten-für-den-besitzer-des-repositorys)
10. [Wenn etwas schiefgeht](#10-wenn-etwas-schiefgeht)

---

## 1. Das Prinzip in einem Bild

```
feature/chat-bilder ──┐
feature/kalender ─────┼── Pull Request ──► develop ──► Beta-Version ──► Pull Request ──► main ──► stabile Version
fix/sterne-handy ─────┘    + Prüfung                   v0.10.0-beta.1   (nur Besitzer)            v0.10.0
                                                       ↓                                          ↓
                                                Beta-Instanz                               alle Freunde
                                                (zum Testen)                               (Plattform)
```

- **`develop`** ist der gemeinsame Arbeitsstand: alles Fertige, das als Nächstes erscheint.
- **`main`** enthält nur stabile Versionen. Jeder Eintrag auf `main` ist ein Release.
- Jede Person arbeitet in einem eigenen **Branch** (eine Kopie zum Ausprobieren),
  abgezweigt von `develop`.
- Fertiges kommt per **Pull Request** in `develop` – das darf jede Person selbst
  zusammenführen, sobald die Prüfungen grün sind.
- Aus `develop` (oder zum Vorab-Testen direkt aus einem Branch) entsteht eine
  **Beta-Version**. Sie läuft nur auf der Beta-Instanz.
- Ist die Beta gut, bringt der Besitzer des Repositorys `develop` nach `main` und
  veröffentlicht die **stabile Version** für alle.

Begriffe:

| Begriff               | Bedeutung                                                             |
| --------------------- | --------------------------------------------------------------------- |
| **Commit**            | Ein gespeicherter Zwischenstand mit kurzer Beschreibung               |
| **Branch**            | Eine eigene Arbeitslinie, getrennt von `develop` und `main`           |
| **Push / Pull**       | Hochladen auf GitHub / Herunterladen von GitHub                       |
| **Pull Request (PR)** | Antrag, einen Branch zu übernehmen (meist in `develop`) – mit Prüfung |
| **Merge**             | Zusammenführen zweier Stände                                          |
| **Konflikt**          | Beide haben dieselbe Stelle geändert – git fragt, welche Version gilt |
| **Release**           | Eine veröffentlichte Version (Beta oder stabil)                       |

## 2. Einmalig einrichten

**Programme**

- [Visual Studio Code](https://code.visualstudio.com) mit der Erweiterung **Claude Code**
- **git**, **Node.js 22** oder neuer und **Podman** oder **Docker**
- **GitHub CLI** (`gh`), danach `gh auth login`
- Perl (für ExifTool; unter Linux und macOS meist schon vorhanden)

**Projekt holen und starten**

```bash
git clone git@github.com:Dave281-ctl/fotocomp.git
cd fotocomp            # ist automatisch auf develop
npm install
cp .env.example .env
npm run db:up          # Datenbank und Test-Mailserver (mit Docker: docker compose -f compose.dev.yml up -d)
npm run db:migrate
npm run dev            # → http://localhost:5173
```

- Registrieren auf http://localhost:5173 – die erste Person wird Admin.
- Login-Mails landen nicht im echten Postfach, sondern im Test-Mailserver:
  http://localhost:8025
- Uhrzeit simulieren (z.B. um die Bewertung um 21 Uhr zu testen):
  `FAKE_NOW=2026-11-26T21:00 npm run dev`

**Am Anfang einer Sitzung mit Claude** reicht ein Satz wie: _«Wo stehe ich gerade?»_
Claude sieht nach, auf welchem Branch du bist und ob es Neues von der anderen Person gibt.

## 3. Der tägliche Ablauf

So sieht eine typische Arbeit aus – in Klammern, was du Claude sagen kannst:

1. **Neue Aufgabe beginnen** («Ich möchte die Funktion XY bauen. Leg dafür einen Branch an.»)
   – Claude holt den neuesten Stand von `develop` und legt `feature/xy` an.
2. **Arbeiten** – mit Claude wie gewohnt. Claude speichert Zwischenstände als Commits.
3. **Hochladen** («Lade meinen Stand hoch.») – damit nichts verloren geht und die andere
   Person ihn sehen kann.
4. **Neues von der anderen Person übernehmen** («Übernimm die neuen Änderungen von develop.»)
   – am besten täglich, dann gibt es weniger Konflikte.
5. **Fertig?** («Die Funktion ist fertig, erstelle einen Pull Request.») – siehe
   [Abschnitt 5](#5-zusammenführen-mit-einem-pull-request).

Prüfungen, die vor jedem Pull Request grün sein müssen (Claude macht das automatisch):

| Befehl          | Zweck                                         |
| --------------- | --------------------------------------------- |
| `npm run check` | TypeScript- und Svelte-Prüfung                |
| `npm run lint`  | Formatierung (Prettier) und Regeln (ESLint)   |
| `npm test`      | Tests (Zeitlogik, Punkte, Texte, Versionen …) |
| `npm run build` | Lässt sich die App bauen?                     |

## 4. Wann ein neuer Branch?

**Für jede Änderung.** `develop` und `main` sind geschützt, Änderungen kommen nur über
Pull Requests. Neue Branches zweigen immer vom neuesten `develop` ab.

| Situation                                  | Branch                                                |
| ------------------------------------------ | ----------------------------------------------------- |
| Neue Funktion                              | `feature/<kurzname>`, z.B. `feature/wochen-statistik` |
| Fehler beheben                             | `fix/<kurzname>`, z.B. `fix/sterne-handy`             |
| Nur Texte oder Anleitungen                 | `docs/<kurzname>`                                     |
| Dringender Fehler in der stabilen Version  | `hotfix/<kurzname>` – von `main`, nur nach Absprache  |
| Version für ein Release erhöhen            | `release/vX.Y.Z` (nur Besitzer)                       |
| Kleine Ergänzung zu einer offenen Funktion | im **bestehenden** Branch weiter                      |
| Zwei unabhängige Dinge                     | **zwei** Branches                                     |

**Namen**: nach dem Schrägstrich nur Kleinbuchstaben, Ziffern und Bindestriche. Andere
Namen lehnt GitHub beim Hochladen ab, und die Prüfung «Branch-Regeln» im Pull Request
schlägt fehl.

Faustregeln:

- **Ein Branch = ein Thema.**
- **Kurz halten**: nach ein paar Tagen zusammenführen, nicht wochenlang offen lassen.
- **Absprechen**, wer woran arbeitet – vor allem, wenn beide dieselben Dateien oder die
  Datenbank ändern würden.

## 5. Zusammenführen mit einem Pull Request

1. Claude prüft alles, übernimmt den neuesten `develop` und lädt den Branch hoch.
2. Claude erstellt den Pull Request **nach `develop`** mit Beschreibung (Vorlage: Was,
   Warum, Wie getestet, Migration ja/nein).
3. Auf GitHub laufen die Prüfungen automatisch («check» und «Branch-Regeln») – sie müssen
   grün werden (✓).
4. **Review** (empfohlen, keine Pflicht): Die andere Person schaut den Pull Request an – auf
   GitHub unter «Pull requests» oder in VS Code mit Claude: _«Schau dir Pull Request 12
   an.»_ (bzw. `/code-review`). Fragen oder Wünsche als Kommentar.
5. Ist alles gut: **«Squash and merge»** – auf GitHub per Knopf oder mit Claude
   (_«Führe den Pull Request zusammen.»_). Alle Commits werden zu einem sauberen Eintrag in
   `develop`, der Branch wird gelöscht. Das darf jede Person selbst.
6. Danach: _«Wechsle zurück auf develop und hol den neuesten Stand.»_

**Datenbank-Änderungen**: höchstens eine Migration pro Pull Request. Haben beide
gleichzeitig eine erzeugt, hilft Claude beim Neu-Erzeugen (siehe [CLAUDE.md](CLAUDE.md)).

## 6. Beta testen

Neue Funktionen in `develop` werden zuerst auf der **Beta-Instanz** ausprobiert – mit echten
Handys, ohne dass die Freunde auf der Plattform etwas merken.

1. _«Erstelle eine Beta-Version aus dem aktuellen develop.»_
   Claude fragt nach und erstellt ein **Pre-release**, z.B. `v0.11.0-beta.1`.
2. GitHub baut das Image (2–5 Minuten). Die Beta-Instanz holt es sich selbst – sofort über
   Admin → Einstellungen → Updates → «Jetzt nach Updates suchen» und «Jetzt aktualisieren».
3. Testen auf der Beta-Adresse. Erkennbar ist die Beta-Instanz an der **farbig hinterlegten
   Versionsnummer** unten auf jeder Seite.
4. Fehler gefunden? Wie gewohnt in einem `fix/…`-Branch beheben, zusammenführen, nächste
   Beta (`v0.11.0-beta.2`).

**Beta direkt aus einem Branch**: Eine Funktion lässt sich auch testen, **bevor** sie in
`develop` ist – _«Erstelle eine Beta-Version aus meinem Branch.»_ Das ist praktisch, wenn man
sie zuerst auf echten Handys ausprobieren will, bevor die andere Person den Pull Request
anschaut.

| Was                                            | Wer entscheidet                  |
| ---------------------------------------------- | -------------------------------- |
| Pull Request in `develop` zusammenführen       | jede Person allein (Prüfung ✓)   |
| Beta veröffentlichen (aus develop oder Branch) | jede Person allein               |
| Pull Request in `main` zusammenführen          | nur der Besitzer des Repositorys |
| Stabile Version veröffentlichen                | nur der Besitzer des Repositorys |

Die Beta-Instanz hat immer nur **eine** Version – wer eine neue Beta veröffentlicht, ersetzt
die bisherige. Darum kurz absprechen, wenn beide gerade etwas testen.

Die stabile Plattform bekommt Beta-Versionen **nie** – sie kennt nur stabile Releases.

### Mit Beispieldaten testen

Auf der Beta-Instanz gibt es unter **Admin → Einstellungen → Beispieldaten** einen Knopf, der
die Beta mit einer Plattform füllt, die seit vier Monaten läuft: 12 Personen, 5 Themen
(beendet, laufend, bald), rund 700 Fotos mit Bewertungen, Wochenfotos, Feedback,
Feedback-Runden und Chats. Der heutige Tag passt zur Uhrzeit (tagsüber Upload, abends
Bewertung).

- **«Mich in die laufenden Beispielthemen eintragen»** – dann siehst du auf Heute sofort
  Aufgaben, Neuigkeiten und Chats.
- **Als Beispielperson ansehen** – Fotocomp aus der Sicht von z.B. Sofia testen. Dabei
  ist der Menüpunkt «Profil» grün hinterlegt und zeigt Initialen und Vornamen der Person;
  «Zurück zu mir» steht im Profil.
- **Entfernen** löscht alle Beispieldaten samt Dateien; eigene Test-Daten bleiben.
- Die Bilder kommen beim ersten Laden von [Lorem Picsum](https://picsum.photos) (Unsplash,
  frei nutzbar) und bleiben im Ordner `photos/beispiel-cache` (~180 MB). Ohne Internet gibt
  es farbige Platzhalter.
- An Beispielpersonen gehen nie Mails (Adressen auf `@beispiel.invalid`).
- Auf der stabilen Plattform gibt es die Funktion nicht – auch nicht über einen direkten Aufruf.

Inhalte anpassen (Namen, Themen, Feedback- und Chat-Texte): `src/lib/server/demo/content.ts`.

## 7. Stabile Version veröffentlichen

Nur der Besitzer des Repositorys. Wenn die Beta gut ist: _«Veröffentliche v0.11.0 als
stabile Version.»_

1. Claude erhöht die Version in einem kleinen Branch `release/v0.11.0`
   (`npm version 0.11.0 --no-git-tag-version`) und führt ihn per Pull Request in `develop`.
   Bei neuen Funktionen schlägt Claude dazu für `src/lib/neuigkeiten.ts` **höchstens drei
   kurze Punkte** vor («Was ist neu»). Jede Person sieht sie nach dem Update einmal als
   Karte unten. Ohne Eintrag erscheint nichts, zum Beispiel bei reinen Fehlerbehebungen.
2. Claude erstellt den Pull Request **`develop` → `main`** und führt ihn nach Rückfrage mit
   **«Create a merge commit»** zusammen – **nicht** mit Squash, sonst laufen `develop` und
   `main` auseinander.
3. Claude erstellt das Release `v0.11.0` aus `main`. Die Plattform installiert es in der
   Nacht um 03:00 (oder sofort über die Update-Einstellungen). Die Beta-Instanz bekommt es
   auch.

Eine stabile Version, deren Stand nicht auf `main` liegt, bricht GitHub automatisch ab.

**Hotfix** (dringender Fehler auf der Plattform, während `develop` schon Neues enthält):
Branch `hotfix/<kurzname>` von `main`, Pull Request nach `main`, Release z.B. `v0.11.1` –
danach einen Pull Request `main` → `develop` («Create a merge commit»), damit der Fix auch
in `develop` ist.

**Versionsnummern**

| Änderung                                | Beispiel                                                             |
| --------------------------------------- | -------------------------------------------------------------------- |
| Fehlerbehebung                          | 0.9.0 → 0.9.1                                                        |
| Neue Funktionen                         | 0.9.x → 0.10.0                                                       |
| Etwas muss auf dem NAS angepasst werden | mittlere Zahl erhöhen und in der Release-Notiz «⚠ Manueller Schritt» |

## 8. Beta-Instanz auf dem NAS einrichten

Einmalig, auf demselben Synology NAS wie die Plattform. Die beiden Instanzen teilen
**nichts** – eigene Datenbank, eigene Fotos, eigene Benutzer.

1. **Ordner anlegen** (File Station): `docker/fotocomp-beta/photos` und `docker/fotocomp-beta/db`.
2. **Einstellungen**: [`beta.env.example`](beta.env.example) als `docker/fotocomp-beta/.env`
   speichern und ausfüllen – **andere Passwörter** und einen **anderen Update-Schlüssel**
   als bei der Plattform. Port `3026` und Adresse `https://beta.…` sind voreingestellt.
3. **Projekt erstellen**: Container Manager → Projekt → Erstellen, Name `fotocomp-beta`,
   Pfad `/volume1/docker/fotocomp-beta`, Inhalt von [`compose.beta.yaml`](compose.beta.yaml)
   unverändert einfügen.
4. **Adresse und HTTPS**: Zertifikat für die Beta-Adresse hinzufügen; im Reverse Proxy einen
   zweiten Eintrag: Quelle `https://beta.…:443` → Ziel `http://localhost:3026`.
5. **Registrieren** auf der Beta-Adresse (die erste Person wird dort Admin) und
   Testpersonen einladen.

Die Beta-Instanz hat ihren **eigenen Watchtower** mit eigenem Bereich («Scope»). Er
aktualisiert nur die Beta-App, nie die Plattform.

## 9. GitHub einrichten (für den Besitzer des Repositorys)

**Zweite Person einladen**: GitHub → Repository → Settings → Collaborators → «Add people».

Zweite Person mit der Rolle **Write** einladen – nicht Admin, sonst gelten die
Besitzer-Ausnahmen auch für sie.

**Standard-Branch**: Settings → General → Default branch → `develop`. Neue Pull Requests
zielen dann automatisch auf `develop`.

**Regeln** (Settings → Rules → Rulesets). Alle drei sind eingerichtet; zum Nachschauen
oder Wiederherstellen:

| Ruleset                    | Gilt für                                                                                    | Regeln                                                                                                                                                       | Ausnahme                       |
| -------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| **main – nur Releases**    | `main`                                                                                      | Restrict updates, Restrict deletions, Block force pushes, Require a pull request (0 Freigaben, nur «Merge»), Require status checks: `check`, `branch-regeln` | Repository admin, nur über PRs |
| **develop – Sammelstelle** | `develop`                                                                                   | Restrict deletions, Block force pushes, Require a pull request (0 Freigaben, «Squash» und «Merge»), Require status checks: `check`, `branch-regeln`          | keine                          |
| **Branch-Namen**           | alle ausser `main`, `develop`, `feature/**`, `fix/**`, `docs/**`, `hotfix/**`, `release/**` | Restrict creations                                                                                                                                           | keine                          |

«Restrict updates» mit der Ausnahme «Repository admin» sorgt dafür, dass nur der Besitzer
Pull Requests in `main` zusammenführen kann. Die Prüfung `branch-regeln`
([.github/workflows/branch-regeln.yml](.github/workflows/branch-regeln.yml)) kontrolliert
Namen (nur Kleinbuchstaben) und Richtung (`feature/…` → `develop`, `develop` → `main`).

## 10. Wenn etwas schiefgeht

Keine Panik – fast alles lässt sich mit git wieder richten. Sag Claude einfach, was passiert
ist, z.B.:

- _«Ich habe aus Versehen auf develop gearbeitet.»_ → Claude verschiebt die Änderungen in
  einen neuen Branch.
- _«GitHub lehnt meinen Branch ab.»_ → Der Name passt nicht; Claude benennt ihn um.
- _«Beim Übernehmen von develop gibt es einen Konflikt.»_ → Claude zeigt beide Versionen,
  schlägt eine Lösung vor und fragt, bevor etwas überschrieben wird.
- _«Ich weiss nicht mehr, auf welchem Branch ich bin.»_ → _«Wo stehe ich gerade?»_
- _«Der Pull Request zeigt ein rotes ✗.»_ → _«Warum schlägt die Prüfung fehl?»_

Regeln, die immer gelten: nichts direkt auf `develop` oder `main`, kein `--force`, keine
Passwörter oder `.env`-Dateien ins Repository, und **kein Release ohne ausdrückliches Ja**.
