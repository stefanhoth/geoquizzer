# GeoQuizzer

Geografie-Quiz als WebApp, für Handy und Desktop. 100 Fragen für Klasse 6 und 7, sechs Aufgabenarten, fünf fertige Runden und eine eigene Mischung nach Thema und Aufgabenart.

Die App besteht aus statischen Dateien in `site/`, ohne Build-Schritt. Jeder Push auf `main` wird geprüft und danach über GitHub Pages veröffentlicht. Dafür muss unter *Settings → Pages* als Quelle „GitHub Actions“ eingestellt sein.

## Lokal starten

Benötigt Node.js 22 oder neuer.

```sh
npm install
npm start           # http://localhost:8080
npm test            # Fragenkatalog und Logik prüfen
npx playwright install chromium   # einmalig, für den nächsten Befehl
npm run test:e2e    # alle Runden im Browser durchspielen
```

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `site/data/catalog.json` | Kategorien und fertige Runden |
| `site/data/questions/<kategorie>.json` | Fragen, eine Datei je Kategorie |
| `site/data/maps/<karte>.json` | Karten mit Gebieten, Flüssen und Ausschnitten |
| `site/js/types/` | ein Modul je Fragetyp |
| `schema/` | JSON-Schemas, Editoren zeigen damit Hilfe und Fehler an |

## Frage hinzufügen

Frage in die Datei ihrer Kategorie eintragen, dann `npm run validate`. In der eigenen Mischung erscheint sie sofort. Für eine fertige Runde die ID zusätzlich in `catalog.json` eintragen.

Alle Fragen haben diese Felder:

| Feld | Bedeutung |
| --- | --- |
| `id` | eindeutig, beginnt mit der Kategorie, z. B. `afrika-nil`. Später nicht ändern, Spielstände hängen daran |
| `type` | Fragetyp, siehe unten |
| `grade` | Klassenstufe |
| `prompt` | die Frage |
| `explanation` | Erklärung nach der Antwort |
| `hint` | optional, kurze Anleitung unter der Frage |
| `map` | Karte zur Frage, bei Kartentypen Pflicht |

Dazu kommen die Felder des Typs:

| `type` | Aufgabe | Felder |
| --- | --- | --- |
| `choice` | Auswählen | `answer`, `distractors` (1 bis 7 falsche Antworten) |
| `text` | Eintippen | `answers` (erlaubte Schreibweisen, die erste ist die Lösung), optional `exact` ohne Tippfehler-Toleranz |
| `map-region` | Gebiet antippen | `answers` (IDs der Gebiete), optional `tapTolerancePx` für sehr schmale Gebiete |
| `map-pin` | Nadel setzen | `target` (`name`, `position`), `toleranceKm` |
| `order` | Sortieren | `items` in richtiger Reihenfolge |
| `match` | Zuordnen | `pairs`, je zwei zusammengehörige Begriffe |

Antworten werden beim Spielen gemischt. Positionen sind immer `[Längengrad, Breitengrad]`, also Osten zuerst.

```json
{
  "id": "europa-rom",
  "type": "map-pin",
  "grade": 6,
  "prompt": "Wo liegt Rom?",
  "map": { "id": "europa", "view": "mittelmeer" },
  "target": { "name": "Rom", "position": [12.5, 41.9] },
  "toleranceKm": 150,
  "explanation": "Rom ist die Hauptstadt Italiens und liegt am Tiber."
}
```

Im Feld `map` gibt es außer `id` und `view` noch `highlightRiver` (Fluss markieren), `marker` (Fragezeichen an einer Position), `disabled` (nicht antippbare Gebiete) und `showEquator`. Länder haben die Kürzel nach ISO 3166 (`DE`, `FR`), Bundesländer ebenso (`DE-BY`).

## Erweitern

- **Kategorie:** in `catalog.json` eintragen und `site/data/questions/<id>.json` anlegen.
- **Runde:** Eintrag unter `quizzes` in `catalog.json`. Farbwelten sind `atlas`, `abend` und `neon`, Landschaften `europa` und `welt`.
- **Fragetyp:** Modul in `site/js/types/` anlegen, in `index.js` eintragen und das Schema `schema/questions.schema.json` ergänzen. Als Vorlage eignet sich `choice.js`. Ein Modul liefert `label`, `solutionIn`, `isReady`, `isCorrect`, `solution`, `describe` und `mount`.

## Daten und Schrift

- Karten: [Natural Earth](https://www.naturalearthdata.com/), gemeinfrei
- Schrift: [Barlow](https://github.com/jpt/barlow), SIL Open Font License, liegt in `site/fonts`
- Spielstände bleiben im Browser. Die App lädt nichts von fremden Servern.

Der Code steht unter der [MIT-Lizenz](LICENSE).
