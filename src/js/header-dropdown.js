import { create } from '../../keystone/scripts/_dropdown.js';

/** @type {WeakMap<HTMLElement, Promise<void>>} */
const contentLoads = new WeakMap();

/** @param {HTMLElement} panel */
function loadContent(panel) {
  if (contentLoads.has(panel)) return;
  panel.setAttribute('aria-busy', 'true');
  const request = (async () => {
    if (panel.id === 'cart-dropdown') {
      panel.innerHTML = '<div class="cart-loader" role="status" aria-busy="true"><span class="sr">Loading cart</span></div>';
      // Let the browser paint the spinner even when the partial is cached.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    } else {
      panel.textContent = 'Loading…';
    }
    return fetch(panel.dataset.content);
  })()
    .then(async response => {
      if (!response.ok) throw new Error(String(response.status));
      panel.innerHTML = await response.text();
      panel.dispatchEvent(new Event('header-content-loaded', { bubbles: true }));
      if (panel.id === 'account-dropdown' || panel.id === 'cart-dropdown') {
        window.monitor?.push({ text: `${panel.id}.html loaded`, group: 'partials' });
      }
    })
    .catch(() => {
      contentLoads.delete(panel);
      panel.textContent = 'Could not load this section. Close and reopen to retry.';
    })
    .finally(() => panel.removeAttribute('aria-busy'));
  contentLoads.set(panel, request);
}

/** @param {HTMLButtonElement} trigger */
export function open(trigger) {
  const panel = trigger.popoverTargetElement;
  const dropdown = create({ target: panel });
  dropdown.show(trigger);
  loadContent(panel);
}
