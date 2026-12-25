import { getElementsFromThing, setAttributes } from "./_utils.js?v=version";

const LABELS = {
  progress: 'Loading',
  success: 'Success',
  error: 'Error'
};
const ATTRIBUTES = ['aria-label', 'aria-labelledby', 'aria-live', 'aria-busy', 'aria-disabled'];
const sessions = new WeakMap();

function blockActivation(event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

/**
 * Set a button's loading or result state without moving keyboard focus.
 * Loading blocks click activation in capture, including native keyboard clicks.
 * Reset restores the attributes saved before the first non-default state.
 * @param {HTMLButtonElement} button Button to update; initialization is optional.
 * @param {'default'|'progress'|'success'|'error'} [state='default'] Button state.
 * @param {string} [text] Accessible status label; defaults to Loading, Success or Error.
 * @returns {void}
 */
function progress(button, state = 'default', text) {
  if (!Object.hasOwn(LABELS, state)) state = 'default';

  let session = sessions.get(button);
  session?.listeners?.abort();
  button.dataset.state = state;

  if (state === 'default') {
    if (session) {
      setAttributes(button, session.attributes);
      sessions.delete(button);
    }
    return;
  }

  if (!session) {
    session = {
      attributes: Object.fromEntries(ATTRIBUTES.map(name => [name, button.getAttribute(name)]))
    };
    sessions.set(button, session);
  }

  const busy = state === 'progress';
  setAttributes(button, {
    'aria-label': text ?? LABELS[state],
    'aria-labelledby': null,
    'aria-live': 'polite',
    'aria-busy': busy,
    'aria-disabled': busy ? true : session.attributes['aria-disabled']
  });

  if (busy) {
    session.listeners = new AbortController();
    button.addEventListener('click', blockActivation, {
      capture: true,
      signal: session.listeners.signal
    });
  }
}

/**
 * Attach the progress(button, state, text) function as each button's _progress property.
 * Calling init again leaves already initialized buttons unchanged.
 * @param {string|Element|Iterable<Element>} [elements='.btn-progress'] Selector, button or collection.
 * @returns {void}
 */
function init(elements = '.btn-progress') {
  for (const button of getElementsFromThing(elements) || []) {
    if (!button._progress) button._progress = progress;
  }
}

export default { progress, init };
