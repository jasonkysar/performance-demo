/** @param {HTMLInputElement} input */
export function init(input) {
  const form = input.form;
  const panel = form.querySelector('.search-suggestions');
  const list = panel.querySelector('[role="listbox"]');
  const status = panel.querySelector('[role="status"]');
  let active = -1;
  let options = [];
  let loaded = false;
  let pending = false;
  let dismissed = false;

  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', list.id);

  function close() {
    dismissed = true;
    panel.hidden = true;
    input.removeAttribute('aria-activedescendant');
    input.setAttribute('aria-expanded', 'false');
  }

  async function render() {
    if (document.activeElement !== input) return;
    dismissed = false;
    if (!loaded) {
      if (pending) return;
      pending = true;
      try {
        const response = await fetch('/partials/typeahead.html' + new URL(import.meta.url).search);
        if (!response.ok) throw new Error(String(response.status));
        list.innerHTML = await response.text();
        list.querySelectorAll('[role="option"]').forEach((option, index) => {
          option.id = list.id + '-' + index;
        });
        loaded = true;
        window.monitor?.push({ text: 'Search typeahead loaded (typeahead.html)', group: 'partials' });
      } catch {
        if (!dismissed && document.activeElement === input) {
          status.textContent = 'Suggestions unavailable. Press Enter to search.';
          panel.hidden = false;
          input.setAttribute('aria-expanded', 'true');
        }
        return;
      } finally {
        pending = false;
      }
    }
    if (dismissed || document.activeElement !== input) return;
    const query = input.value.trim().toLowerCase();
    const matches = [...list.querySelectorAll('[data-match]')];
    for (const option of matches) option.hidden = !option.dataset.match.includes(query);
    const hasMatches = matches.some(option => !option.hidden);
    const trending = list.querySelector('.trending');
    for (const option of trending.querySelectorAll('[role="option"]')) option.hidden = !hasMatches;
    for (const group of list.querySelectorAll('[role="group"]')) {
      group.hidden = !group.querySelector('[role="option"]:not([hidden])');
    }
    list.querySelector('.suggestion-all').dataset.url = '/plp?' + new URLSearchParams({ q: input.value.trim() });
    options = [...list.querySelectorAll('[role="option"]:not([hidden])')];
    for (const option of options) option.setAttribute('aria-selected', 'false');
    active = -1;
    input.removeAttribute('aria-activedescendant');
    status.textContent = hasMatches ? '' : 'No matches';
    panel.scrollTop = 0;
    panel.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  input.addEventListener('input', render);
  input.addEventListener('focus', render);
  input.addEventListener('blur', close);
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter' && !panel.hidden && options[active]) {
      event.preventDefault();
      location.assign(options[active].href || options[active].dataset.url);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    if (panel.hidden) render();
    if (panel.hidden || !options.length) return;
    event.preventDefault();
    options[active]?.setAttribute('aria-selected', 'false');
    if (event.key === 'ArrowDown') active = (active + 1) % options.length;
    else active = active <= 0 ? options.length - 1 : active - 1;
    const selected = options[active];
    selected.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', selected.id);
    selected.scrollIntoView({ block: 'nearest' });
  });
  list.addEventListener('mousedown', event => event.preventDefault());
  list.addEventListener('click', event => {
    const option = event.target.closest('[role="option"]');
    if (option?.dataset.url) location.assign(option.dataset.url);
  });
  form.addEventListener('submit', event => {
    if (!panel.hidden && options[active]) {
      event.preventDefault();
      location.assign(options[active].href || options[active].dataset.url);
    }
  });
  render();
}
