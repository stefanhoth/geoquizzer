import { $, esc, range } from '../util.js';

// Textfelder für mehrere Ländernamen. Ohne count kommt immer ein leeres Feld dazu, damit die Anzahl nichts verrät.
// states: nach der Antwort je Feld true (richtig) oder false
// Solange ein Feld leer ist, führt der auffällige Knopf zum nächsten Land. So schickt niemand aus Versehen zu früh ab.
export function nameFields({ control, done, answer, setDraft, check }, { count, states = [] }) {
  if (done && answer() == null) return;
  const texts = answer() ?? [];
  const field = (i) => {
    const state = !done ? '' : states[i] ? 'ok' : 'no';
    const last = i === count - 1;
    return `<input id="n${i}" class="typed ${state}" aria-label="Land ${i + 1}" placeholder="${done ? 'fehlt' : `Land ${i + 1}`}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="${last ? 'done' : 'next'}" maxlength="40" value="${esc(texts[i] ?? '')}" ${done ? 'disabled' : ''}>`;
  };
  const shown = count ?? (done ? states.length : texts.length + 1);
  control.innerHTML = `<div class="names">${range(shown).map(field).join('')}</div>${done ? '' : '<button class="go" id="more">Nächstes Land</button>'}`;
  if (done) return;

  const box = control.firstChild;
  const values = () => [...box.children].map((input) => input.value);
  const firstEmpty = () => [...box.children].find((input) => !input.value.trim());
  const updateButtons = () => {
    $('more').hidden = !firstEmpty();
    $('more').disabled = !values().some((text) => text.trim());
    $('check').classList.toggle('quiet', Boolean(firstEmpty()));
  };
  updateButtons();
  // Der Tipp soll die Handytastatur nicht schließen, sonst verrutscht die Seite unter dem Finger
  $('more').onpointerdown = $('more').onmousedown = (event) => event.preventDefault();
  $('more').onclick = () => firstEmpty().focus();
  box.oninput = () => {
    if (!count && box.lastChild.value.trim()) box.insertAdjacentHTML('beforeend', field(box.children.length));
    const list = values();
    // Das leere Feld am Ende gehört nicht zur Antwort
    while (!count && list.length && !list.at(-1).trim()) list.pop();
    setDraft(list);
    updateButtons();
  };
  box.onkeydown = (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    const next = event.target.nextElementSibling ?? firstEmpty();
    if (!next) check();
    else if (next === event.target) next.blur(); // Tastatur schließen, abgeschickt wird nur mit dem Knopf
    else next.focus();
  };
}
