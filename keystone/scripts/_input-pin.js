import { getElementsFromThing } from './_utils.js?v=version';

/**
 * Enhance `.Input-Pin` groups containing one named text input. The original
 * input holds the complete value for form submission; generated digit inputs
 * provide native required/pattern validation. Without JS the text input works.
 *
 * @param {Element|string|Element[]|NodeList} [target='.Input-Pin'] Groups to initialize.
 * @param {Object} [options] Configuration (takes precedence over data attributes).
 * @param {number} [options.length=4] Digit count; also configurable with `data-length`.
 * @returns {Object|Object[]|null} Instance(s), also stored as `element._inputPin`.
 */
function init(target = '.Input-Pin', options = {}) {
  const elements = getElementsFromThing(target);
  if (!elements) return null;

  const instances = Array.from(elements).map(el => {
    if (el._inputPin) return el._inputPin;
    const input = el.querySelector(':scope > input');
    const length = Number(options.length ?? el.dataset.length ?? 4);
    if (!input || input.type !== 'text') return null;
    if (!Number.isSafeInteger(length) || length < 1) {
      throw new RangeError('Input-Pin length must be a positive integer.');
    }

    const originalType = input.getAttribute('type');
    const originalPattern = input.getAttribute('pattern');
    // Hidden inputs mirror value into defaultValue, so retain the authored reset value.
    const defaultValue = input.defaultValue;
    const controller = new AbortController();
    const { signal } = controller;
    const fields = document.createElement('div');
    fields.className = 'pin-fields';
    const digits = Array.from({ length }, (_, index) => {
      const digit = document.createElement('input');
      digit.type = 'text';
      digit.inputMode = 'numeric';
      digit.pattern = '[0-9]';
      digit.maxLength = 1;
      digit.required = input.required;
      digit.disabled = input.disabled;
      digit.readOnly = input.readOnly;
      digit.autocomplete = index === 0 ? input.autocomplete : 'off';
      digit.setAttribute('aria-label', `Digit ${index + 1} of ${length}`);
      for (const attribute of ['aria-describedby', 'aria-invalid']) {
        if (input.hasAttribute(attribute)) digit.setAttribute(attribute, input.getAttribute(attribute));
      }
      fields.appendChild(digit);
      return digit;
    });

    const clean = value => String(value).replace(/[^0-9]/g, '');
    const focus = index => {
      digits[index].focus();
      digits[index].select();
    };
    let syncing = false;
    const sync = () => {
      const value = digits.map(digit => digit.value).join('');
      if (input.value === value) return;
      input.value = value;
      syncing = true;
      try {
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      } finally {
        syncing = false;
      }
    };
    const update = () => {
      if (signal.aborted || syncing) return;
      const value = clean(input.value).slice(0, length);
      input.value = value;
      digits.forEach((digit, index) => {
        digit.value = value[index] || '';
        digit.disabled = input.disabled;
        digit.readOnly = input.readOnly;
        digit.required = input.required;
      });
    };
    const fill = (value, index) => {
      const numbers = clean(value);
      if (!numbers) return;
      // A complete pasted/autofilled PIN replaces the whole group from any box.
      const start = numbers.length >= length ? 0 : index;
      const characters = numbers.slice(0, length - start);
      [...characters].forEach((character, offset) => { digits[start + offset].value = character; });
      sync();
      focus(Math.min(start + characters.length, length - 1));
    };

    digits.forEach((digit, index) => {
      digit.addEventListener('focus', () => digit.select(), { signal });
      digit.addEventListener('beforeinput', event => {
        if (digit.disabled || digit.readOnly || event.isComposing || !event.data) return;
        // Distribute autofill before maxlength can truncate it.
        if (event.data.length > 1) {
          event.preventDefault();
          fill(event.data, index);
        } else if (!/^[0-9]$/.test(event.data)) event.preventDefault();
      }, { signal });
      digit.addEventListener('input', event => {
        event.stopPropagation();
        if (event.isComposing) return;
        const value = clean(digit.value);
        if (value.length > 1) {
          fill(value, index);
          return;
        }
        digit.value = value;
        sync();
        if (value && index < length - 1) focus(index + 1);
      }, { signal });
      digit.addEventListener('compositionend', () => {
        const value = clean(digit.value);
        digit.value = value.slice(0, 1);
        if (value) fill(value, index);
        else sync();
      }, { signal });
      digit.addEventListener('change', event => event.stopPropagation(), { signal });
      digit.addEventListener('paste', event => {
        if (digit.disabled || digit.readOnly || !event.clipboardData) return;
        event.preventDefault();
        fill(event.clipboardData.getData('text'), index);
      }, { signal });
      digit.addEventListener('keydown', event => {
        if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'ArrowLeft' && index > 0) {
          event.preventDefault();
          focus(index - 1);
        } else if (event.key === 'ArrowRight' && index < length - 1) {
          event.preventDefault();
          focus(index + 1);
        } else if (event.key === 'Backspace' && !digit.value && index > 0 && !digit.readOnly && !digit.disabled) {
          event.preventDefault();
          digits[index - 1].value = '';
          sync();
          focus(index - 1);
        }
      }, { signal });
    });

    input.addEventListener('input', update, { signal });
    input.addEventListener('change', update, { signal });
    input.form?.addEventListener('reset', event => queueMicrotask(() => {
      if (signal.aborted || event.defaultPrevented) return;
      input.value = defaultValue;
      update();
    }), { signal });
    const instance = {
      el, input, digits, length, update,
      get value() { return input.value; },
      get complete() { return digits.every(digit => /^[0-9]$/.test(digit.value)); },
      destroy() {
        if (signal.aborted) return;
        controller.abort();
        fields.remove();
        const value = input.value;
        if (originalType === null) input.removeAttribute('type');
        else input.setAttribute('type', originalType);
        if (originalPattern === null) input.removeAttribute('pattern');
        else input.setAttribute('pattern', originalPattern);
        input.defaultValue = defaultValue;
        input.value = value;
        if (el._inputPin === instance) delete el._inputPin;
      }
    };
    input.type = 'hidden';
    input.setAttribute('pattern', `[0-9]{${length}}`);
    input.after(fields);
    el._inputPin = instance;
    update();
    return instance;
  }).filter(Boolean);

  return instances.length === 1 ? instances[0] : instances;
}

function destroy(target = '.Input-Pin') {
  getElementsFromThing(target)?.forEach(el => el._inputPin?.destroy());
}

export default { init, destroy };
