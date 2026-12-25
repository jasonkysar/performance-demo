import { getElementsFromThing } from './_utils.js?v=version';

function initGroup(group) {
  if (group._tabs) return;

  const tablist = group.querySelector(':scope > [role="tablist"]');
  if (!tablist) return;

  const panels = new Map([...group.querySelectorAll(':scope > [role="tabpanel"][id]')]
    .map(panel => [panel.id, panel]));
  const entries = [...tablist.querySelectorAll(':scope > button[role="tab"]')].map(tab => ({
    tab,
    panel: panels.get(tab.getAttribute('aria-controls'))
  }));
  if (!entries.length || entries.some(({ panel }) => !panel)
    || new Set(entries.map(({ panel }) => panel)).size !== entries.length
    || panels.size !== entries.length) return;

  function select(entry) {
    for (const { tab, panel } of entries) {
      const active = tab === entry.tab;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panel.hidden = !active;
    }
  }

  select(entries.find(({ tab }) => tab.getAttribute('aria-selected') === 'true') || entries[0]);

  tablist.addEventListener('click', event => {
    const button = event.target.closest('button[role="tab"]');
    const entry = entries.find(({ tab }) => tab === button);
    if (!entry) return;
    select(entry);
    entry.tab.focus();
  });

  tablist.addEventListener('keydown', event => {
    const current = entries.findIndex(({ tab }) => tab === event.target);
    if (current === -1 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    let next;
    switch (event.key) {
      case 'Home': next = 0; break;
      case 'End': next = entries.length - 1; break;
      case 'ArrowLeft':
      case 'ArrowRight': {
        const rtl = getComputedStyle(tablist).direction === 'rtl';
        const step = (event.key === 'ArrowRight') !== rtl ? 1 : -1;
        next = (current + step + entries.length) % entries.length;
        break;
      }
      default: return;
    }
    event.preventDefault();
    select(entries[next]);
    entries[next].tab.focus();
  });

  group._tabs = { initialized: true };
}

/** Initialize authored horizontal tab groups. With no target, scan the document. */
function init(targets = '.Tabs') {
  getElementsFromThing(targets)?.forEach(initGroup);
}

export default { init };
