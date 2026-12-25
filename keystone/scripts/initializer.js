// Participation belongs here; importing the initializer loads no components.
const PARTICIPATION = {
  tooltip: { selector: '.Tooltip', active: '_tooltip' },
  expander: { selector: 'details.Expander', active: '_expander' },
  tabs: { selector: '.Tabs', active: '_tabs' },
  customSelect: { selector: '.Custom-Select', active: '_select' },
  inputPin: { selector: '.Input-Pin', active: '_inputPin' },
  inputRange: { selector: '.Input-Range', active: '_inputRange' },
  dialog: { delegated: true },
  dropdown: { delegated: true }
};

/**
 * Enhance existing and newly inserted markup for the supplied components.
 * Call after the root exists. Component imports and CSS are owned by the caller.
 *
 * Dialog/dropdown delegation is reserved for their proposed listen(root, { signal })
 * exports. Their current addGlobalClickListener methods are deliberately not called:
 * those listeners are permanent and cannot be released by stop().
 *
 * @param {Object} [options] Initialization options.
 * @param {Element|Document|DocumentFragment} [options.root=document.body] Subtree to observe.
 * @param {Object} [options.components={}] Selected component namespaces.
 * @returns {Function} Stop discovery and delegated listeners; retain existing instances.
 */
export function start({ root = document.body, components = {} } = {}) {
  const controller = new AbortController();
  const { signal } = controller;
  const participants = Object.entries(PARTICIPATION)
    .filter(([name]) => components[name])
    .map(([name, participation]) => ({ ...participation, component: components[name] }));
  const discoveries = participants.filter(({ selector }) => selector);

  function initialize(subtree) {
    if (signal.aborted) return;

    for (const { selector, active, component } of discoveries) {
      const elements = [...subtree.querySelectorAll(selector)];
      if (subtree.matches?.(selector)) elements.unshift(subtree);

      for (const element of elements) {
        if (signal.aborted) return;
        if (!element[active]) component.init(element);
      }
    }
  }

  const observer = discoveries.length ? new MutationObserver(records => {
    if (signal.aborted) return;
    const added = new Set();

    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === 1 && root.contains(node)) added.add(node);
      }
    }

    for (const element of added) {
      // An added ancestor's scan already includes this element.
      let parent = element.parentNode;
      while (parent && !added.has(parent)) parent = parent.parentNode;
      if (!parent) initialize(element);
    }
  }) : null;

  function stop() {
    controller.abort();
    observer?.disconnect();
  }

  try {
    for (const { delegated, component } of participants) {
      if (delegated) component.listen?.(root, { signal });
    }

    // Observe before the first scan so initializer-created markup is discovered too.
    observer?.observe(root, { childList: true, subtree: true });
    initialize(root);
  } catch (error) {
    stop();
    throw error;
  }

  return stop;
}

export default { start };
