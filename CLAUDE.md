# Fotocomp – Anleitung für Claude

Diese Datei liest jede Claude-Sitzung in diesem Repository. Sie gilt für alle, die hier
mitarbeiten. Die ausführliche Anleitung für Menschen steht in [ENTWICKLUNG.md](ENTWICKLUNG.md),
die Kurzfassung in [CONTRIBUTING.md](CONTRIBUTING.md).

## Projekt in Kürze

- Privater Foto-Wettbewerb unter Freunden. SvelteKit 3 (Svelte 5, TypeScript), Drizzle ORM,
  PostgreSQL 17, sharp; läuft als Docker-Container auf einem Synology NAS.
- Zeitzone Europe/Zurich. Die Spiellogik ist reine Zeitrechnung in `src/lib/schedule.ts`.
- Prüfen vor jedem Commit: `npm run check`, `npm run lint`, `npm test` (alle grün).
- Lokal: `npm run db:up` (Postgres + Mailpit), `npm run db:migrate`, `npm run dev`.
  Uhrzeit simulieren mit `FAKE_NOW=2026-11-26T21:00 npm run dev`.

## Sprache und Stil

- Mit den Menschen **Deutsch (Schweiz)** sprechen und schreiben: «ss» statt «ß».
- Texte in der App, Kommentare, Commit-Messages, Pull Requests und Release-Notizen auf Deutsch.
- Einfach halten: schlichter Code, schlichte Oberfläche, Fokus auf die Fotos.
- Nur kostenlose Open-Source-Bausteine.
- Bei grösseren Vorhaben zuerst einen kurzen Plan zeigen und auf Zustimmung warten.

## Branches in Kürze

```
feature/… fix/… docs/… release/vX.Y.Z ──PR──► develop ──Beta──► PR (nur Besitzer) ──► main ──► stabiles Release
```

- **`develop`**: gemeinsamer Arbeitsstand, Standard-Branch auf GitHub. Alle Branches zweigen
  davon ab und kommen per Pull Request zurück. **Jede Person** darf zusammenführen, wenn die
  Prüfungen grün sind (Squash and merge). Betas entstehen von hier.
- **`main`**: nur stabile Releases. Pull Requests nach `main` kommen nur von `develop` (oder
  `hotfix/…`), und **nur der Besitzer des Repositorys (`Dave281-ctl`)** kann sie
  zusammenführen – mit **«Create a merge commit»**, nie Squash.
- GitHub erzwingt das: Rulesets (siehe [ENTWICKLUNG.md](ENTWICKLUNG.md), Abschnitt 9) und
  die Prüfung `branch-regeln` ([.github/workflows/branch-regeln.yml](.github/workflows/branch-regeln.yml)).
  Kurzfassung für Menschen: [CONTRIBUTING.md](CONTRIBUTING.md).

## Deine Rolle bei git: beraten, nicht nur ausführen

Die Personen, die hier arbeiten, kennen sich mit git **nicht sehr gut** aus.
Sei deshalb aktiv beratend:

- **Zu Beginn jeder Sitzung** `git status` und den aktuellen Branch ansehen und kurz sagen,
  wo man steht («Du bist auf `feature/chat-bilder`, 2 Commits noch nicht hochgeladen»).
  Steht man auf `develop` oder `main` und will etwas ändern: einen Branch vorschlagen.
- Hat `develop` auf GitHub neue Änderungen der anderen Person (`git fetch`, dann
  `git log --oneline HEAD..origin/develop`), darauf hinweisen und anbieten, sie zu übernehmen.
- Wer gerade arbeitet: `gh api user --jq .login`. Nur bei `Dave281-ctl` Pull Requests nach
  `main` zusammenführen oder stabile Releases anbieten; anderen Personen erklären, dass das
  der Besitzer macht.
- Jeden git-Schritt **in einem Satz erklären**, bevor du ihn ausführst – ohne Fachchinesisch
  («Ich lade deine Änderungen auf GitHub hoch, damit … sie sehen kann»).
- **Vor allem, was etwas löscht oder überschreibt, fragen**: `reset --hard`, `push --force`,
  Branch löschen, `rebase`, Konflikte «mit meiner Version» auflösen, Release löschen.
- Nie direkt auf `develop` oder `main` committen oder pushen. Nie `--force` auf diese beiden.
- Keine Geheimnisse committen (`.env`, Passwörter, Tokens).
- Läuft etwas schief (Konflikt, falscher Branch, versehentlicher Commit): ruhig erklären,
  was passiert ist, und den sichersten Weg vorschlagen.

## Wann ein neuer Branch sinnvoll ist

**Jede Änderung bekommt einen eigenen Branch.** Namen: Art + `/` + kurzer Name aus
**Kleinbuchstaben, Ziffern und Bindestrichen**. GitHub lehnt andere Namen beim Hochladen ab.

| Situation                                                         | Vorgehen                                 |
| ----------------------------------------------------------------- | ---------------------------------------- |
| Neue Funktion (z.B. Bilder im Chat)                               | `feature/<kurzname>` von `develop`       |
| Fehler beheben                                                    | `fix/<kurzname>` von `develop`           |
| Nur Texte, README, Anleitungen                                    | `docs/<kurzname>` von `develop`          |
| Version für ein stabiles Release erhöhen (nur Besitzer)           | `release/vX.Y.Z` von `develop`           |
| Dringender Fehler auf der stabilen Plattform (nur nach Absprache) | `hotfix/<kurzname>` von `main`           |
| Kleine Ergänzung zu einer Funktion, deren Branch noch offen ist   | im **bestehenden** Branch weiterarbeiten |
| Zwei unabhängige Dinge gleichzeitig                               | **zwei** Branches – nicht alles in einen |

- Ein Branch = **ein Thema**. Lieber klein und nach ein paar Tagen zusammengeführt als
  wochenlang offen (sonst wird das Zusammenführen schwierig).
- Gute Namen: `feature/wochen-statistik`, `fix/sterne-handy`. Nicht: `feature/WochenStatistik`,
  `ben-test`, `fix_sterne`.
- Vor dem Anlegen immer vom neuesten `develop` ausgehen:
  ```bash
  git switch develop
  git pull
  git switch -c feature/<kurzname>
  ```
- Weist die Person an, «einfach schnell» etwas auf `develop` oder `main` zu ändern:
  freundlich erklären, warum ein Branch nötig ist (GitHub blockiert es ohnehin), und ihn
  gleich anlegen.

## Während der Arbeit

- In kleinen, verständlichen Schritten committen (deutsche Commit-Message: was und warum).
- Regelmässig hochladen, damit nichts verloren geht und die andere Person es sehen kann:
  `git push -u origin <branch>` (beim ersten Mal), danach `git push`.
- **Neue Änderungen von `develop` übernehmen** (wenn die andere Person etwas zusammengeführt hat):
  ```bash
  git fetch
  git merge origin/develop
  ```
  Wir verwenden **merge, nicht rebase** – das ist für Einsteiger sicherer (keine
  umgeschriebene Geschichte, kein Force-Push nötig).
- **Konflikte**: Erklären, welche Datei betroffen ist und was beide Seiten wollten. Einen
  Vorschlag machen, der beide Änderungen erhält, und vor dem Abschliessen zeigen. Danach
  prüfen (`npm run check`, `npm test`) und committen.

## Datenbank-Migrationen (wichtig bei zwei Personen)

- Höchstens **eine Migration pro Branch** (`npx drizzle-kit generate --name <kurzname>`).
- Haben beide Personen gleichzeitig eine Migration erzeugt, kollidieren die Nummern.
  Lösung: Nach `git merge origin/develop` die **eigene** Migration löschen (SQL-Datei, Eintrag
  in `drizzle/meta/_journal.json` und Snapshot) und neu erzeugen. Vorher erklären!
- Migrationen nie nachträglich ändern, wenn sie schon auf `develop` sind (die Beta-Instanz
  hat sie dann womöglich schon).
- Migrationen laufen beim Start automatisch; vorher sichert die App die Datenbank.

## Zusammenführen in develop: Pull Request

Wenn eine Funktion fertig ist:

1. Prüfen: `npm run check`, `npm run lint`, `npm test`, `npm run build` – alles grün.
2. `develop` übernehmen (siehe oben), erneut prüfen, hochladen.
3. Pull Request nach `develop` erstellen:
   ```bash
   gh pr create --base develop --title "<Was, auf Deutsch>" --fill
   ```
   Die Beschreibung folgt der Vorlage (`.github/pull_request_template.md`): Was, warum, wie
   getestet, Migration ja/nein.
4. Auf GitHub laufen die Prüfungen `check` und `branch-regeln` – sie müssen grün sein.
   Ein Review der anderen Person (auf GitHub oder mit `/code-review`) ist willkommen, aber
   keine Pflicht.
5. Zusammenführen mit **«Squash and merge»** – nur nach Zustimmung der Person, die den Pull
   Request erstellt hat:
   ```bash
   gh pr merge --squash --delete-branch
   ```
6. Aufräumen: `git switch develop && git pull` – und den alten Branch lokal löschen lassen
   (`git branch -d <branch>`; nach Squash ist `-D` nötig → vorher fragen).

Bietet an, diese Schritte zu übernehmen, und erkläre jeweils kurz, was passiert.

## Beta testen und veröffentlichen

Es gibt zwei Instanzen auf dem NAS: die **stabile** Plattform (alle Freunde, Image `:latest`)
und die **Beta-Instanz** (zum Testen, Image `:beta`, farbig hinterlegte Versionsnummer unten).

- **Beta-Version** (nichts muss erhöht werden) – aus dem aktuellen `develop` **oder** direkt
  aus einem Branch, um eine Funktion vor dem Zusammenführen zu testen:
  ```bash
  # aus develop: git switch develop && git pull
  # aus Branch:  im Branch bleiben, Prüfungen grün, alles hochgeladen (git push)
  git ls-remote origin refs/heads/<branch>   # muss gleich sein wie:
  git rev-parse HEAD
  gh release create v0.11.0-beta.1 --prerelease --target "$(git rev-parse HEAD)" --title "v0.11.0-beta.1" --notes "…"
  ```
  → Nur die Beta-Instanz bekommt sie. Die nächste Beta heisst `-beta.2` usw. – fortlaufend,
  egal aus welchem Branch. Die Nummer vor `-beta` ist die nächste geplante stabile Version.
  Bei einer Beta aus einem Branch in der Release-Notiz vermerken, aus welchem Pull Request
  sie stammt.
- **Wer darf was?**
  - **In `develop` zusammenführen und Betas veröffentlichen darf jede Person allein.**
  - **Pull Requests nach `main` zusammenführen und stabile Versionen veröffentlichen** darf
    **nur der Besitzer** (`Dave281-ctl`). GitHub verhindert es für alle anderen.
  - Die Beta-Instanz hat immer nur **eine** Version. Eine Beta aus dem eigenen Branch
    überschreibt, was die andere Person gerade testet → kurz absprechen.
  - Eine Beta aus einem Branch **mit Migration** ändert die Datenbank der Beta-Instanz. Diese
    Migration danach nicht mehr neu erzeugen (sonst passt die Beta-Datenbank nicht mehr);
    lässt es sich nicht vermeiden, die Beta-Datenbank aus der Sicherung zurückholen.
- **Stabile Version** (nur Besitzer), wenn die Beta gut ist:
  1. Branch `release/v0.11.0` von `develop`, darin `npm version 0.11.0 --no-git-tag-version`,
     Pull Request nach `develop`, zusammenführen (Squash). Bei neuen Funktionen im selben
     Branch «Was ist neu» in `src/lib/neuigkeiten.ts` ergänzen: höchstens 3 kurze Punkte,
     nur was alle kennen sollten, verständlich für die Freunde – **vorher dem Besitzer zur
     Freigabe zeigen**. Bei reinen Fehlerbehebungen keinen Eintrag.
  2. Pull Request `develop` → `main`:
     ```bash
     gh pr create --base main --head develop --title "Version 0.11.0" --fill
     gh pr merge <nr> --merge        # Merge-Commit, NICHT --squash, Branch NICHT löschen
     ```
  3. `git switch main && git pull`, prüfen, dass `main` auf GitHub den neuen Stand hat
     (`git ls-remote origin refs/heads/main` = `git rev-parse HEAD`), dann:
     ```bash
     gh release create v0.11.0 --target "$(git rev-parse HEAD)" --title "v0.11.0" --notes "…"
     ```
     Der Release-Workflow bricht stabile Versionen ab, deren Commit nicht auf `main` liegt.
     → Die stabile Plattform installiert sie in der Nacht um 03:00 (oder sofort über
     Admin → Einstellungen → Updates).
- **Hotfix** (nur nach Absprache): `hotfix/<kurzname>` von `main`, Pull Request nach `main`
  (Merge-Commit), Release `vX.Y.Z+1` aus `main`, danach Pull Request `main` → `develop` mit
  `gh pr merge <nr> --merge`, damit der Fix auch in `develop` ist.
- **Versionsnummern**: Fehlerbehebung → letzte Zahl (0.11.0 → 0.11.1). Neue Funktionen →
  mittlere Zahl (0.11.x → 0.12.0), vor allem wenn auf dem NAS etwas angepasst werden muss
  (dann «⚠ Manueller Schritt» in die Release-Notiz).

**Regeln für Releases**

- **Vor jedem Release (Beta oder stabil) ausdrücklich fragen** und auf ein Ja warten. Ein Ja
  gilt nur für dieses eine Release.
- Den Push **nie durch eine Pipe** schicken (`git push … | tail`) – sonst geht ein Fehler
  verloren. Erst pushen, dann mit `git ls-remote` prüfen, dann das Release mit `--target`.
- Nach dem Release die GitHub-Workflows **nicht** beobachten, ausser die Person bittet darum.
- Release-Notizen auf Deutsch, für die Benutzer verständlich.

## Wo was liegt

- `src/routes/` Seiten, `src/lib/server/` Server-Logik, `src/lib/components/` Bausteine
- `src/lib/schedule.ts` Zeitlogik, `src/lib/scoring.ts` Wertung, `src/lib/mail-texts.ts` Texte
- `drizzle/` Migrationen, `scripts/` Start, Sicherung, Versionen
- `compose.yaml` stabile Instanz, `compose.beta.yaml` Beta-Instanz, `*.env.example` Vorlagen
- `.github/workflows/` CI (Prüfungen), Branch-Regeln und Release (Docker-Image)
- `CONTRIBUTING.md` Ablauf und Branch-Namen auf einer Seite, `ENTWICKLUNG.md` ausführlich
