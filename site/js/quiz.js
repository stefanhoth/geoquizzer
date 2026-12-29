// Spielt eine Runde: Frage zeigen, prüfen, auswerten.
import { loadMap } from './catalog.js';
import { drawMap } from './map.js';
import { showScene } from './scene.js';
import { load, save } from './store.js';
import { typeOf } from './types/index.js';
import { $, esc, range, shuffle } from './util.js';

// Mischt so, dass Sortieraufgaben nie schon gelöst starten.
function mixedOrder(size) {
  if (!size) return [];
  let order;
  do order = shuffle(range(size));
  while (size > 1 && order.every((x, i) => x === i));
  return order;
}

export function createRun(ids, questions, all = ids) {
  return {
    all, // komplette Runde, für „Alle neu starten“
    ids, // Fragen dieses Durchgangs, beim Üben nur die falschen
    orders: ids.map((id) => {
      const q = questions.get(id);
      const size = typeOf(q).orderSize?.(q);
      return q.type === 'order' ? mixedOrder(size) : shuffle(range(size ?? 0));
    }),
    results: [], // je Frage { ok, answer }
    at: 0,
    draft: null,
  };
}

// Verwirft Spielstände, die nicht mehr zum Fragenkatalog passen.
export function loadRun(key, questions) {
  const run = load(key);
  const valid =
    Array.isArray(run?.ids) &&
    run.ids.length > 0 &&
    Array.isArray(run.all) &&
    Array.isArray(run.results) &&
    Array.isArray(run.orders) &&
    run.at >= 0 &&
    run.results.length >= run.at &&
    run.all.every((id) => questions.has(id)) &&
    run.ids.every((id, i) => {
      const q = questions.get(id);
      return q && (typeOf(q).orderSize?.(q) ?? 0) === run.orders[i]?.length;
    });
  return valid ? run : null;
}

// quiz: { key, title, theme, landscape, questions }
export function playQuiz(quiz, questions, isCurrent) {
  const main = $('main');
  let run = loadRun(quiz.key, questions);
  const sameRound = run && [...run.all].sort().join() === [...quiz.questions].sort().join();
  if (!sameRound) run = createRun(quiz.questions, questions);
  let onKey = null;
  let repaint = null;

  const store = () => save(quiz.key, run);
  const scene = () => {
    showScene(quiz.landscape, run.results.map((r) => r.ok), run.ids.length);
    $('count').textContent = run.at < run.ids.length ? `${run.at + 1} von ${run.ids.length}` : 'Am Ziel';
  };

  function start(ids) {
    run = createRun(ids, questions, quiz.questions);
    store();
    show(true);
  }

  function finish(answer) {
    if (run.results[run.at]) return;
    const q = questions.get(run.ids[run.at]);
    const given = typeof answer === 'string' ? answer.trim() : answer;
    run.results[run.at] = { ok: given != null && typeOf(q).isCorrect(q, given), answer: given };
    run.draft = null;
    store();
    scene();
    ask(true);
  }

  async function ask(focus) {
    const position = run.at;
    const activeRun = run;
    const q = questions.get(run.ids[position]);
    const type = typeOf(q);
    let map = null;
    if (q.map) {
      try {
        map = await loadMap(q.map.id);
      } catch {
        if (isCurrent()) showLoadError(() => ask(focus));
        return;
      }
      if (!isCurrent() || run !== activeRun || run.at !== position) return;
    }

    const instant = type.isInstant?.(q) ?? type.instant;
    const result = run.results[position];
    const done = Boolean(result);
    const answer = () => (done ? result.answer : run.draft);
    const hint = done ? '' : (q.hint ?? type.hint?.(q) ?? '');
    main.innerHTML = `<div class="question ${q.map ? 'with-map' : ''}" data-question="${q.id}">
<div><p class="topic">${esc(q.category.name)}</p><h2 id="heading" tabindex="-1">${esc(q.prompt)}</h2>${hint ? `<p class="tip">${esc(hint)}</p>` : ''}</div>
<div id="work"></div>
<div id="foot" aria-live="polite"><div id="control"></div>${done ? feedback(q, type, result, map) : buttons(instant)}</div></div>`;

    const check = () => type.isReady(q, answer()) && finish(answer());
    const updateCheck = () => {
      if ($('check')) $('check').disabled = !type.isReady(q, answer());
    };
    const { ownsMap } = type;
    let paintBackground = null;
    if (q.map && !ownsMap) {
      const view = drawMap($('work'), map, q, { done });
      paintBackground = () => view.paint();
      paintBackground();
    }
    const context = {
      q,
      map,
      order: run.orders[position],
      work: q.map && !ownsMap ? $('control') : $('work'),
      control: $('control'),
      done,
      correct: result?.ok,
      answer,
      setDraft(value) {
        run.draft = value;
        store();
        updateCheck();
      },
      submit: finish,
      check,
      focusCheck: () => $('check').focus({ preventScroll: true }),
    };
    repaint = type.mount(context) ?? paintBackground;
    onKey = type.onKey && !done ? (key) => type.onKey(key, context) : null;

    if (done) {
      $('next').onclick = () => {
        run.at++;
        store();
        show(true);
      };
    } else {
      updateCheck();
      if ($('check')) $('check').onclick = check;
      $('skip').onclick = () => finish(null);
    }
    if (focus) {
      (done ? $('next') : $('heading')).focus({ preventScroll: true });
      if (done) $('foot').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  const buttons = (instant) =>
    `${instant ? '' : '<button class="go" id="check" disabled>Antwort prüfen</button>'}<button class="link" id="skip">Weiß ich nicht</button>`;

  function feedback(q, type, { ok, answer }, map) {
    const solution = esc(type.solution(q, { map }));
    const skipped = answer == null;
    let headline = 'Richtig!';
    let extra = '';
    if (!ok && skipped) headline = `Die Lösung: ${solution}`;
    else if (!ok && type.solutionIn === 'headline') headline = `Nicht ganz. Richtig ist: ${solution}`;
    else if (!ok) headline = 'Nicht ganz.';
    if (!ok && !skipped && type.solutionIn === 'text' && !type.hideSolutionText) extra = `${solution}.`;
    const note = skipped ? '' : esc(type.note?.(q, answer, ok) ?? '');
    const last = run.at === run.ids.length - 1;
    return `<p><strong>${headline}</strong>${[extra, esc(q.explanation), note].filter(Boolean).join(' ')}</p><button class="go next" id="next">${last ? 'Zur Auswertung' : 'Weiter'}</button>`;
  }

  async function showResult() {
    const activeRun = run;
    const total = run.ids.length;
    const right = run.results.filter((r) => r.ok).length;
    const wrong = run.ids.filter((_, i) => !run.results[i].ok);
    const share = right / total;
    if (total === run.all.length) {
      const best = load(`${quiz.key}:best`);
      if (!best || best.total !== total || right > best.right) save(`${quiz.key}:best`, { right, total });
    }
    const maps = new Map();
    await Promise.all(
      run.ids.map(async (id) => {
        const q = questions.get(id);
        if (q.map) maps.set(id, await loadMap(q.map.id).catch(() => ({ regions: [] })));
      }),
    );
    if (!isCurrent() || run !== activeRun) return;

    const praise =
      share === 1
        ? 'Alles richtig!'
        : share >= 0.8
          ? 'Stark, du kennst dich aus!'
          : share >= 0.5
            ? 'Gute Runde!'
            : 'Der Anfang ist gemacht!';
    main.innerHTML = `<div class="score"><span class="big">${right}/${total}</span><div><h2 id="heading" tabindex="-1">${praise}</h2><p>${wrong.length ? 'Unten stehen alle Lösungen. Was noch nicht geklappt hat, kannst du gleich gezielt üben.' : 'Du hast jede Aufgabe auf dem Weg geschafft.'}</p></div></div>
<div class="acts">${wrong.length ? `<button class="go" id="again">${wrong.length === 1 ? 'Die falsche Aufgabe üben' : `Die ${wrong.length} falschen üben`}</button>` : ''}<button class="${wrong.length ? 'alt' : 'go'}" id="all">${run.all.length === 1 ? 'Neu starten' : `Alle ${run.all.length} neu starten`}</button><a class="alt" href="#/">Andere Runde wählen</a></div>
<ol class="review">${run.ids
      .map((id, i) => {
        const q = questions.get(id);
        const { ok, answer } = run.results[i];
        const context = { map: maps.get(id) };
        const own = answer == null ? 'keine Antwort' : typeOf(q).describe(q, answer, context);
        return `<li class="${ok ? '' : 'wrong'}"><b>${ok ? '✓' : '✗'}</b><div><small>${esc(q.prompt)}</small><span>${esc(typeOf(q).solution(q, context))}</span>${ok ? '' : `<small>Bei dir: ${esc(own)}</small>`}</div></li>`;
      })
      .join('')}</ol>`;
    if (wrong.length) $('again').onclick = () => start(wrong);
    $('all').onclick = () => start(quiz.shuffled ? shuffle(run.all) : quiz.questions);
    $('heading').focus({ preventScroll: true });
  }

  function show(focus) {
    onKey = null;
    repaint = null;
    scene();
    if (run.at < run.ids.length) ask(focus);
    else showResult();
    if (focus) scrollTo({ top: 0 });
  }

  show(false);
  return {
    onKey: (key) => onKey?.(key),
    onResize: () => repaint?.(),
  };
}

export function showLoadError(retry) {
  $('main').innerHTML = `<h2>Das Laden hat nicht geklappt.</h2><p class="tip">Prüfe die Internetverbindung und versuche es noch einmal.</p><div class="acts"><button class="go" id="retry">Nochmal versuchen</button></div>`;
  $('retry').onclick = retry;
}
