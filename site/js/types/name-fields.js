import { $, esc, range } from '../util.js';

// Textfelder für mehrere Ländernamen. Ohne count kommt immer ein leeres Feld dazu, damit die Anzahl nichts verrät.
// states: nach der Antwort je Feld true (richtig) oder false
export function nameFields({ control, done, answer, setDraft, check, focusCheck }, { count, states = [] }) {
  if (done && answer() == null) return;
  const texts = answer() ?? [];
  const field = (i) => {
    const state = !done ? '' : states[i] ? 'ok' : 'no';
    const last = i === count - 1;
    return `<input id="n${i}" class="typed ${state}" aria-label="Land ${i + 1}" placeholder="${done ? 'fehlt' : `Land ${i + 1}`}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="${last ? 'done' : 'next'}" maxlength="40" value="${esc(texts[i] ?? '')}" ${done ? 'disabled' : ''}>`;
  };
  const shown = count ?? (done ? states.length : texts.length + 1);
  control.innerHTML = `<div class="names">${range(shown).map(field).join('')}</div>`;
  if (done) return;

  const box = control.firstChild;
  const values = () => [...box.children].map((input) => input.value);
  box.oninput = () => {
    if (!count && box.lastChild.value.trim()) box.insertAdjacentHTML('beforeend', field(box.children.length));
    const list = values();
    // Das leere Feld am Ende gehört nicht zur Antwort
    while (!count && list.length && !list.at(-1).trim()) list.pop();
    setDraft(list);
  };
  box.onkeydown = (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    const next = event.target.nextElementSibling;
    if (next) next.focus();
    else if (values().every((text) => text.trim())) check();
    else focusCheck();
  };
}
