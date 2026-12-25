import { getElementsFromThing } from './_utils.js?v=version';

/**
 * Synchronize an authored two-handle `.Input-Range` with its number fields.
 * Both range inputs must have the same explicit min, max and step. Pair each
 * range with a number input using data-range-min / data-range-max.
 * An optional shared `list` datalist supplies the allowed snap points. Handles
 * snap while dragging and keyboard navigation visits the next/previous point;
 * number fields snap when committed, leaving unfinished edits intact.
 * @param {Element|string|Element[]|NodeList} [target='.Input-Range'] Groups to initialize.
 * @returns {Object|Object[]|null} Instance(s), also stored as `element._inputRange`.
 */
function init(target = '.Input-Range') {
  const elements = getElementsFromThing(target);
  if (!elements) return null;
  const instances = Array.from(elements).map(el => {
    if (el._inputRange) return el._inputRange;
    const track = el.querySelector('.range-track');
    const ranges = ['min', 'max'].map(end => el.querySelector(`input[type="range"][data-range-${end}]`));
    const fields = ['min', 'max'].map(end => el.querySelector(`input[type="number"][data-range-${end}]`));
    if (!track || [...ranges, ...fields].some(input => !input)) return null;
    const min = Number(ranges[0].min);
    const max = Number(ranges[0].max);
    const step = Number(ranges[0].step);
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min || !Number.isFinite(step) || step <= 0
      || ranges.some(input => Number(input.min) !== min || Number(input.max) !== max || Number(input.step) !== step)) {
      throw new RangeError('Input-Range handles need matching min, max and positive step values.');
    }
    const points = [...new Set(Array.from(ranges[0].list?.options || [], option => Number(option.value))
      .filter(value => Number.isFinite(value) && value >= min && value <= max))].sort((a, b) => a - b);
    const controller = new AbortController();
    const { signal } = controller;
    const attributes = ranges.map(input => ['aria-valuemin', 'aria-valuemax', 'aria-valuetext'].map(name => [name, input.getAttribute(name)]));
    const styles = [[el, '--range-start'], [el, '--range-end'], ...ranges.map(input => [input, 'z-index'])]
      .map(([element, name]) => [element, name, element.style.getPropertyValue(name), element.style.getPropertyPriority(name)]);
    let drag;
    const clamp = (value, index) => Math.max(index === 0 ? min : Number(ranges[0].value),
      Math.min(index === 0 ? Number(ranges[1].value) : max, value));
    const allowedPoints = index => points.filter(point => point === clamp(point, index));
    const snap = (value, index) => {
      const bounded = clamp(value, index);
      const allowed = allowedPoints(index);
      return allowed.reduce((nearest, point) => Math.abs(point - bounded) < Math.abs(nearest - bounded) ? point : nearest, allowed[0] ?? bounded);
    };
    const paint = () => {
      const low = Number(ranges[0].value);
      const high = Number(ranges[1].value);
      el.style.setProperty('--range-start', `${(low - min) / (max - min) * 100}%`);
      el.style.setProperty('--range-end', `${(high - min) / (max - min) * 100}%`);
      ranges[0].setAttribute('aria-valuemax', high);
      ranges[1].setAttribute('aria-valuemin', low);
      ranges.forEach(input => input.setAttribute('aria-valuetext', `$${input.value}`));
    };
    const fromRange = index => {
      ranges[index].value = snap(Number(ranges[index].value), index);
      fields[index].value = ranges[index].value;
      paint();
    };
    const fromField = (index, commit = false) => {
      const field = fields[index];
      if (field.validity.badInput && !commit) return;
      const empty = field.value === '' || field.validity.badInput;
      const value = empty ? (index === 0 ? min : max) : Number(field.value);
      // Leave an unfinished edit alone until blur/change; keep the handles ordered.
      if (!commit && (value !== clamp(value, index) || !Number.isFinite(value))) return;
      ranges[index].value = snap(Number.isFinite(value) ? value : (index === 0 ? min : max), index);
      if (commit) field.value = empty ? '' : ranges[index].value;
      paint();
    };
    const update = () => {
      if (signal.aborted) return;
      ranges[0].value = min;
      ranges[1].value = max;
      fromField(1, true);
      fromField(0, true);
    };
    ranges.forEach((input, index) => {
      input.addEventListener('input', () => fromRange(index), { signal });
      input.addEventListener('keydown', event => {
        if (!points.length || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
        const allowed = allowedPoints(index);
        const value = Number(input.value);
        let next;
        if (['ArrowRight', 'ArrowUp', 'PageUp'].includes(event.key)) next = allowed.find(point => point > value) ?? value;
        else if (['ArrowLeft', 'ArrowDown', 'PageDown'].includes(event.key)) next = allowed.findLast(point => point < value) ?? value;
        else if (event.key === 'Home') next = allowed[0];
        else if (event.key === 'End') next = allowed.at(-1);
        else return;
        event.preventDefault();
        if (next === undefined || next === value) return;
        input.value = next;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }, { signal });
      input.addEventListener('focus', () => {
        ranges.forEach(range => range.style.zIndex = range === input ? '3' : '2');
      }, { signal });
      fields[index].addEventListener('input', () => fromField(index), { signal });
      fields[index].addEventListener('change', () => fromField(index, true), { signal });
    });

    const valueAt = event => {
      const rect = track.getBoundingClientRect();
      const fraction = Math.max(0, Math.min(1, (event.clientX - rect.left - 10) / Math.max(1, rect.width - 20)));
      return min + Math.round(fraction * (max - min) / step) * step;
    };
    const move = event => {
      if (!drag || event.pointerId !== drag.id) return;
      const { index } = drag;
      ranges[index].value = clamp(valueAt(event), index);
      ranges[index].dispatchEvent(new Event('input', { bubbles: true }));
    };
    track.addEventListener('pointerdown', event => {
      if (event.target !== track || event.button !== 0 || !event.isPrimary) return;
      const value = valueAt(event);
      const index = Math.abs(value - Number(ranges[0].value)) < Math.abs(value - Number(ranges[1].value)) ? 0 : 1;
      if (ranges[index].matches(':disabled')) return;
      event.preventDefault();
      ranges[index].focus();
      drag = { id: event.pointerId, index };
      track.setPointerCapture(event.pointerId);
      move(event);
    }, { signal });
    track.addEventListener('pointermove', move, { signal });
    const endDrag = event => {
      if (!drag || event.pointerId !== drag.id) return;
      const { index } = drag;
      drag = null;
      if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
      ranges[index].dispatchEvent(new Event('change', { bubbles: true }));
    };
    track.addEventListener('pointerup', endDrag, { signal });
    track.addEventListener('pointercancel', endDrag, { signal });
    track.addEventListener('lostpointercapture', () => { drag = null; }, { signal });
    fields[0].form?.addEventListener('reset', event => queueMicrotask(() => {
      if (!event.defaultPrevented) update();
    }), { signal });
    const instance = {
      el, ranges, fields, update,
      destroy() {
        if (signal.aborted) return;
        controller.abort();
        if (drag && track.hasPointerCapture(drag.id)) track.releasePointerCapture(drag.id);
        drag = null;
        attributes.forEach((values, index) => values.forEach(([name, value]) => {
          if (value === null) ranges[index].removeAttribute(name);
          else ranges[index].setAttribute(name, value);
        }));
        styles.forEach(([element, name, value, priority]) => {
          if (value) element.style.setProperty(name, value, priority);
          else element.style.removeProperty(name);
        });
        if (el._inputRange === instance) delete el._inputRange;
      }
    };
    el._inputRange = instance;
    update();
    return instance;
  }).filter(Boolean);
  return instances.length === 1 ? instances[0] : instances;
}

function destroy(target = '.Input-Range') {
  getElementsFromThing(target)?.forEach(el => el._inputRange?.destroy());
}

export default { init, destroy };
