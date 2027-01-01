# GeoQuizzer

A geography quiz as a web app, for phone and desktop. It has several hundred questions for German school years 6 and 7, some written and some generated from country data, and ten question types. Players choose topics, question types and length, and the app puts the round together. It remembers which questions were asked and brings new ones first. The app itself is in German.

Play it at <https://stefanhoth.github.io/geoquizzer/>.

The app consists of static files in `site/`, with no build step. Every push to `main` is tested and then published to GitHub Pages. This needs *Settings → Pages → Source* set to "GitHub Actions".

## Run it locally

Requires Node.js 22 or later.

```sh
npm install
npm start           # http://localhost:8080
npm run number      # give new questions their fixed number
npm test            # check the question catalog and the logic
npx playwright install chromium   # once, for the next command
npm run test:e2e    # play every written question in a browser
```

## Layout

| Path | Contents |
| --- | --- |
| `site/data/catalog.json` | categories |
| `site/data/questions/<category>.json` | questions, one file per category |
| `site/data/countries.json` | capitals, borders and other facts, the source of the country questions |
| `site/data/question-numbers.json` | fixed number of every question, see below |
| `site/flags/` | flags, one SVG per country |
| `site/data/maps/<map>.json` | maps with regions, rivers and views |
| `site/js/types/` | one module per question type |
| `site/js/mix.js` | picks the questions of a round |
| `site/js/progress.js` | remembers which questions were asked and answered correctly |
| `site/js/transfer.js` | packs progress into a link for another device |
| `site/vendor/` | third-party code, copied unchanged |
| `schema/` | JSON schemas, which give editors completion and error hints |

## Choosing questions

`mix.js` spreads a round evenly across the chosen question types. It takes new questions first, then other variants of questions already asked (such as the reverse flag question), and finally repeats, oldest first. The browser's local storage keeps the list of asked questions and of those answered correctly at least once. The start page shows both counts.

## Moving progress to another device

"Stand übertragen" on the start page shows a link and a QR code with the questions seen and answered correctly. Opening the link on another device merges both sets of progress there, and opening it twice changes nothing. An unfinished round is not included.

Everything is in the part of the link after `#`, which browsers don't send to the server. The link stores one of three states per question, ordered by question number, so it stays under 400 characters for about 1,100 questions.

## Add a question

Add the question to the file of its category, then run `npm run number` and `npm run validate`. It can come up in the next round, nothing else needs to change.

`npm run number` appends the new ID to `question-numbers.json`. A question's number is its position in that list, so never reorder the list or remove entries, even when a question is deleted.

All questions share these fields:

| Field | Meaning |
| --- | --- |
| `id` | unique, starts with the category, for example `afrika-nil`. Don't change it later, saved games refer to it |
| `type` | question type, see below |
| `grade` | school year |
| `prompt` | the question |
| `explanation` | shown after the answer |
| `hint` | optional, short instruction below the question |
| `map` | map for the question, required for map types |

Each type adds its own fields:

| `type` | Task | Fields |
| --- | --- | --- |
| `choice` | pick an answer | `answer`, `distractors` (1 to 7 wrong answers) |
| `text` | type the answer | `answers` (accepted spellings, the first one is shown as the solution), optional `exact` to reject typos |
| `map-region` | tap a region | `answers` (region IDs), optional `tapTolerancePx` for very narrow regions |
| `map-pin` | place a pin | `target` (`name`, `position`, optional `line`), `toleranceKm` |
| `order` | sort | `items` in the correct order |
| `match` | match pairs | `pairs`, two matching terms each |
| `route` | travel overland between two countries | `from`, `to` (country codes) |

`route` needs no `prompt` or `explanation`, both come from the country data. Players type the countries in any order. Every connected route counts as correct, and the shortest one is shown as the solution. The map follows from the category.

For long features such as mountain ranges, `target.line` lists points along the feature. The pin then counts within `toleranceKm` of that line, and `position` only places the label.

Answers are shuffled during play. Positions are always `[longitude, latitude]`.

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

Besides `id` and `view`, `map` accepts `highlightRiver` (mark a river), `marker` (question mark at a position), `disabled` (regions that can't be tapped) and `showEquator`. Countries use ISO 3166 codes (`DE`, `FR`), and so do German states (`DE-BY`).

## Country questions

These questions are generated from `countries.json` for every country that has a `grade`. Each has its own ID:

| ID | Question |
| --- | --- |
| `flag:FR` | Which country does this flag belong to? |
| `flag:FR:reverse` | Which flag belongs to France? |
| `capital:FR` | What is the capital of France? (pick) |
| `capital:FR:text` | What is the capital of France? (type) |
| `capital:FR:reverse` | Which country does the capital Paris belong to? |
| `neighbors:FR` | Name all neighbouring countries (type, in any order) |

To add a country, fill in its entry, put its flag in `site/flags/<code>.svg` and run `npm run number`. The fields are described in `schema/countries.schema.json`. Other common names go in `aliases` and count when typed. Microstates (`micro`) can't be tapped and don't count as neighbours. Borders are land borders on the map, without overseas territories.

## Extend it

- **Category:** add it to `catalog.json` and create `site/data/questions/<id>.json`.
- **Question type:** add a module in `site/js/types/`, register it in `index.js`, and extend `schema/questions.schema.json`. `choice.js` is a good template. A module provides `label`, `solutionIn`, `isReady`, `isCorrect`, `solution`, `describe` and `mount`.

## Question type modules

A question type module can contain:

| Member | Purpose |
| --- | --- |
| `label` | name on the start page |
| `isReady`, `isCorrect` | is the answer complete, is it right |
| `solution`, `describe` | the solution and the player's answer as text |
| `solutionIn` | where the solution is shown: `headline`, `text`, `work` or `map` |
| `mount` | draws the question and handles input |
| `checkLabel` | optional, text of the submit button |
| `check` | optional, extra checks for `npm run validate` |
| `derive` | optional, fills in prompt, answers and explanation from the country data |
| `variants` | optional, generates questions for each country |

For country questions in a new category, set `map` and `location` in `catalog.json` as well.

## Data and font

- Maps: [Natural Earth](https://www.naturalearthdata.com/), public domain
- Flags: [flag-icons](https://github.com/lipis/flag-icons), MIT License, included in `site/flags`
- QR codes: [uqr](https://github.com/unjs/uqr), MIT License, included in `site/vendor`
- Font: [Barlow](https://github.com/jpt/barlow), SIL Open Font License, included in `site/fonts`
- Saved games and progress stay in the browser. The app loads nothing from other servers.

The code is released under the [MIT License](LICENSE).
