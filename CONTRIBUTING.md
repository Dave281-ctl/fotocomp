# Mitarbeiten an Fotocomp – die Regeln auf einer Seite

Ausführliche Anleitung mit Einrichtung und Beispielen: [ENTWICKLUNG.md](ENTWICKLUNG.md).
Wer mit Claude Code arbeitet: Claude kennt diese Regeln aus [CLAUDE.md](CLAUDE.md).

## Die Branches

```
main      ●──────────────────●─────────────●     nur stabile Releases (v0.10.0, v0.11.0 …)
           \                / \           /
develop     ●──●──●──●──●──●   ●──●──●──●──●     Sammelstelle – Betas kommen von hier
              / \   / \           /
feature/…    ●   ● ●   ●         ●               eine Aufgabe pro Branch
```

| Branch                       | Wofür                                                | Wie kommt etwas hinein?                                                          |
| ---------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------- |
| `main`                       | Nur stabile Versionen – das, was alle Freunde nutzen | Pull Request von `develop`, **nur der Besitzer** führt zusammen                  |
| `develop`                    | Alles Fertige, das als Nächstes erscheint            | Pull Request von `feature/…`, `fix/…`, `docs/…` – **alle** dürfen zusammenführen |
| `feature/…` `fix/…` `docs/…` | Deine Arbeit                                         | Du – abgezweigt von `develop`                                                    |
| `hotfix/…`                   | Dringender Fehler auf der stabilen Plattform         | abgezweigt von `main`, nur nach Absprache                                        |

## Branch-Namen

**Art** `/` **kurzer-name** – nur Kleinbuchstaben, Ziffern und Bindestriche.

| Art        | Wann                                      | Beispiel                   |
| ---------- | ----------------------------------------- | -------------------------- |
| `feature/` | Neue Funktion                             | `feature/wochen-statistik` |
| `fix/`     | Fehler beheben                            | `fix/sterne-handy`         |
| `docs/`    | Nur Texte, README, Anleitungen            | `docs/beta-anleitung`      |
| `hotfix/`  | Dringender Fehler in der stabilen Version | `hotfix/login-mail`        |
| `release/` | Version erhöhen (nur Besitzer)            | `release/v0.11.0`          |

Andere Namen lehnt GitHub schon beim Hochladen ab. Falscher Name? Umbenennen mit
`git branch -m <neuer-name>` und neu hochladen.

## Der Ablauf

1. **Beginnen**: `git switch develop && git pull && git switch -c feature/<name>`
2. **Arbeiten**, in kleinen Schritten committen (deutsche Commit-Message), regelmässig
   hochladen (`git push`).
3. **Neues von develop übernehmen**: `git fetch && git merge origin/develop` – merge,
   nicht rebase.
4. **Pull Request nach `develop`**: Prüfungen grün (`npm run check`, `npm run lint`,
   `npm test`, `npm run build`), dann `gh pr create --fill`. Auf GitHub laufen die
   Prüfungen und die Branch-Regeln automatisch.
5. **Zusammenführen** mit «Squash and merge», wenn alles grün ist. Ein Review der anderen
   Person ist willkommen, aber keine Pflicht.
6. **Beta**: Aus `develop` (oder zum Vorab-Testen aus deinem Branch) eine Beta-Version
   `vX.Y.Z-beta.N` erstellen und auf der Beta-Instanz testen.
7. **Stabile Version** (nur der Besitzer): Version in `release/vX.Y.Z` erhöhen und nach
   `develop` bringen, Pull Request
   `develop` → `main` mit **«Create a merge commit»** (nicht Squash!), Release `vX.Y.Z` aus
   `main`.

## Wer darf was?

| Was                                       | Wer                                 |
| ----------------------------------------- | ----------------------------------- |
| Branch anlegen, Pull Request nach develop | alle                                |
| Pull Request in `develop` zusammenführen  | alle (wenn die Prüfungen grün sind) |
| Beta-Version veröffentlichen              | alle – vorher kurz absprechen       |
| Pull Request in `main` zusammenführen     | nur der Besitzer des Repositorys    |
| Stabile Version veröffentlichen           | nur der Besitzer des Repositorys    |

## Immer

- Nie direkt auf `main` oder `develop` arbeiten – GitHub verhindert es ohnehin.
- Höchstens **eine** Datenbank-Migration pro Branch.
- Keine Passwörter, Tokens oder `.env`-Dateien ins Repository.
