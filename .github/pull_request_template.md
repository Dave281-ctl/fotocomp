<!-- Ziel-Branch: develop (für feature/…, fix/…, docs/…, release/…).
     Nach main nur develop oder hotfix/… – zusammenführen kann dort nur der Besitzer. -->

## Was

<!-- Was ändert sich für die Benutzer? Ein bis drei Sätze. -->

## Warum

<!-- Welches Problem wird gelöst, welcher Wunsch erfüllt? -->

## Wie getestet

<!-- z.B. «Lokal mit FAKE_NOW=…, Handy und Computer», «Beta v0.9.0-beta.1 auf der Beta-Instanz» -->

- [ ] Branch-Name passt (`feature/…`, `fix/…`, `docs/…` – Kleinbuchstaben und Bindestriche)
- [ ] `npm run check`, `npm run lint`, `npm test` sind grün
- [ ] Auf dem Handy angeschaut (falls die Oberfläche betroffen ist)

## Datenbank

- [ ] Keine Migration
- [ ] Neue Migration (höchstens eine pro Pull Request): <!-- Name -->

## Hinweise für das NAS

<!-- Muss an compose.yaml oder .env etwas geändert werden? Sonst «Keine». -->
