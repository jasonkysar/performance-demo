/**
 * Align a popup with the logical start or end edge of its trigger.
 * @param {DOMRect} trigger Trigger bounds.
 * @param {number} width Popup width in pixels.
 * @param {'start'|'end'} alignment Edge to align.
 * @param {'ltr'|'rtl'} direction Text direction.
 * @returns {number} Left coordinate in viewport pixels.
 */
export function positionEdge(trigger, width, alignment, direction) {
  const alignRight = (alignment === 'end') !== (direction === 'rtl');
  return alignRight ? trigger.right - width : trigger.left;
}

/**
 * Center a popup on its trigger, keeping a 16px margin at the viewport edges.
 * @param {DOMRect} trigger Trigger bounds.
 * @param {number} width Popup width in pixels.
 * @param {number} viewportWidth Viewport width in pixels.
 * @returns {number} Left coordinate in viewport pixels.
 */
export function positionCenter(trigger, width, viewportWidth) {
  const left = trigger.left + (trigger.width - width) / 2;
  return Math.max(16, Math.min(left, viewportWidth - width - 16));
}

/**
 * Place an open dropdown relative to its current source button.
 * @param {import('../_dropdown.js').Dropdown} dropdown Dropdown instance to position.
 * @returns {void}
 */
export function positionDropdown(dropdown) {
  const { el, opener } = dropdown;
  if (!opener?.isConnected) {
    dropdown.hide();
    return;
  }

  const trigger = opener.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = document.documentElement.clientHeight;
  const style = getComputedStyle(el);
  const gap = parseFloat(style.marginTop) || 0;

  el.style.setProperty('--dropdown-trigger-height', `${trigger.height}px`);
  const { width, height } = el.getBoundingClientRect();
  const [side, alignment] = el.dataset.position.split('-');
  const centered = alignment === 'center';
  const left = centered
    ? positionCenter(trigger, width, viewportWidth)
    : positionEdge(trigger, width, alignment, style.direction);
  const top = side === 'top' ? trigger.top - gap - height : trigger.bottom + gap;
  const otherTop = side === 'top' ? trigger.bottom + gap : trigger.top - gap - height;
  const positions = [[left, top]];

  if (el.dataset.flip !== 'false') {
    positions.push([left, otherTop]);
    if (!centered) {
      const otherAlignment = alignment === 'end' ? 'start' : 'end';
      const otherLeft = positionEdge(trigger, width, otherAlignment, style.direction);
      positions.push([otherLeft, top], [otherLeft, otherTop]);
    }
  }

  const [x, y] = positions.find(([x, y]) => {
    return x >= 0 && y >= 0 && x + width <= viewportWidth && y + height <= viewportHeight;
  }) || positions[0];

  // Fixed-position offsets include margins; keep the visible gap equal to the CSS path.
  el.style.setProperty('--dropdown-left', `${x - (parseFloat(style.marginLeft) || 0)}px`);
  el.style.setProperty('--dropdown-top', `${y - gap}px`);
  const visible = trigger.right > 0 && trigger.left < viewportWidth
    && trigger.bottom > 0 && trigger.top < viewportHeight;
  el.style.setProperty('--popover-visibility', visible ? 'visible' : 'hidden');
}

/**
 * Center an open tooltip on its trigger, preferring its configured side.
 * @param {Object} tooltip Initialized tooltip instance.
 * @param {HTMLElement} tooltip.el Tooltip wrapper containing its data attributes.
 * @param {HTMLElement} tooltip.trigger Element to anchor to.
 * @param {HTMLElement} tooltip.message Open popover containing the message.
 * @param {Function} tooltip.hide Method to close the tooltip.
 * @returns {void}
 */
export function positionTooltip(tooltip) {
  const { trigger, message } = tooltip;
  if (!trigger.isConnected) {
    tooltip.hide();
    return;
  }

  const anchor = trigger.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  const style = getComputedStyle(message);
  const gap = parseFloat(style.marginTop) || 0;
  const { width, height } = message.getBoundingClientRect();
  const bottom = tooltip.el.dataset.position?.split(/\s+/).includes('bottom');
  const above = anchor.top - gap - height;
  const below = anchor.bottom + gap;
  const positions = bottom ? [below, above] : [above, below];
  const top = positions.find(y => y >= 16 && y + height <= clientHeight - 16)
    ?? Math.max(16, Math.min(positions[0], clientHeight - height - 16));
  const left = positionCenter(anchor, width, clientWidth);

  message.style.setProperty('--tooltip-left', `${left - (parseFloat(style.marginLeft) || 0)}px`);
  message.style.setProperty('--tooltip-top', `${top - gap}px`);
  const visible = anchor.right > 0 && anchor.left < clientWidth
    && anchor.bottom > 0 && anchor.top < clientHeight;
  message.style.setProperty('--popover-visibility', visible ? 'visible' : 'hidden');
}

/**
 * Follow trigger, content, viewport, and scroll changes while a popover is open.
 * @param {HTMLElement} trigger Element to observe for size changes, when available.
 * @param {HTMLElement} popup Open popover to observe and position.
 * @param {Function} position Callback that places the popover.
 * @returns {Function} Idempotent cleanup for listeners, observers, and pending placement.
 */
export function startPositioning(trigger, popup, position) {
  const controller = new AbortController();
  const { signal } = controller;
  let frame;
  const observer = new ResizeObserver(update);

  function stop() {
    if (signal.aborted) return;
    cancelAnimationFrame(frame);
    controller.abort();
    observer.disconnect();
    popup.style.removeProperty('--popover-visibility');
  }

  function update() {
    if (signal.aborted) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (signal.aborted) return;
      if (popup.matches(':popover-open')) position();
      else stop();
    });
  }

  window.addEventListener('resize', update, { signal });
  document.addEventListener('scroll', update, { capture: true, passive: true, signal });
  observer.observe(popup);
  if (trigger) observer.observe(trigger);
  update();
  return stop;
}
