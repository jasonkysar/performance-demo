import { getElementsFromThing } from './_utils.js?v=version';

/**
 * Format input as the user types. Use `#` for each digit slot; all other
 * characters are added as the user reaches them. A format pattern can be passed
 * directly or set on the input with `data-format`.
 *
 * @param {Element|string|Element[]|NodeList} target Input elements or a selector.
 * @param {string} [formatPattern] Format pattern, such as `(###) ###-####`.
 * @returns {Object|Object[]|null} Formatter instance(s), with a `remove()` method.
 */
function addFormatter(target, formatPattern) {
  const inputs = getElementsFromThing(target);
  if (!inputs) return null;

  const formatters = Array.from(inputs).map(input => {
    const pattern = formatPattern || input.dataset.format;
    if (!pattern || !input.matches('input[type="text"], input[type="tel"], input[type="search"], textarea')) return null;
    if (input._formatter?.pattern === pattern) return input._formatter;
    input._formatter?.remove();

    const isDate = pattern === 'date';
    const eager = input.dataset.formatEager !== 'false';
    const digitSlots = (pattern.match(/#/g) || []).length;
    if (!isDate && !digitSlots) return null;

    let active = false;
    let lastGood = '';
    const formatValue = (value, selectionStart, selectionEnd = selectionStart) => {
      if (isDate) {
        const separatorIndex = value.search(/[/-]/);
        let month;
        let day;
        if (separatorIndex >= 0) {
          month = value.slice(0, separatorIndex).replace(/\D/g, '').slice(0, 2);
          day = value.slice(separatorIndex + 1).replace(/\D/g, '').slice(0, 2);
        } else {
          const digits = value.replace(/\D/g, '').slice(0, 4);
          month = digits.length > 1 && Number(digits[0]) > 1 ? digits.slice(0, 1) : digits.slice(0, 2);
          day = digits.slice(month.length, month.length + 2);
        }
        const startDigits = value.slice(0, selectionStart).replace(/\D/g, '').length;
        const endDigits = value.slice(0, selectionEnd).replace(/\D/g, '').length;
        const hasSeparator = /[/-]/.test(value);
        if (month.length === 2 && (Number(month) < 1 || Number(month) > 12)) return null;
        if (month === '0' && hasSeparator) return null;

        let output = month;
        const completeMonth = month.length === 2 || Number(month) > 1 || (hasSeparator && month !== '0');
        if (completeMonth && month) output += '/';
        if (day) {
          if (!month || (month.length === 1 && Number(month) === 1 && !hasSeparator)) return null;
          const maxDay = Number(month) === 2 ? 29 : [4, 6, 9, 11].includes(Number(month)) ? 30 : 31;
          if (Number(day) > maxDay || day === '00') return null;
          output += day;
        }

        const caretFor = count => {
          if (count <= 0) return 0;
          if (count === month.length && output[month.length] === '/') return month.length + 1;
          let seen = 0;
          for (let i = 0; i < output.length; i++) {
            if (/\d/.test(output[i]) && ++seen === count) return i + 1;
          }
          return output.length;
        };
        return {
          value: output,
          start: Math.min(caretFor(startDigits), output.length),
          end: Math.min(caretFor(endDigits), output.length)
        };
      }

      const rawDigits = value.replace(/\D/g, '');
      const digits = rawDigits.slice(0, digitSlots);
      const startDigits = value.slice(0, selectionStart).replace(/\D/g, '').length;
      const endDigits = value.slice(0, selectionEnd).replace(/\D/g, '').length;
      let output = '';
      let consumed = 0;
      let start = startDigits === 0 ? 0 : null;
      let end = endDigits === 0 ? 0 : null;

      for (let i = 0; i < pattern.length; i++) {
        const character = pattern[i];
        if (character === '#') {
          if (consumed >= digits.length) break;
          output += digits[consumed++];
          if (consumed <= startDigits) start = output.length;
          if (consumed <= endDigits) end = output.length;
          continue;
        }

        const slotsBefore = (pattern.slice(0, i).match(/#/g) || []).length;
        const literalWasEntered = value.includes(character);
        const reachedLiteral = eager
          ? digits.length >= slotsBefore
          : literalWasEntered || digits.length > slotsBefore;
        if (digits.length && (slotsBefore === 0 || reachedLiteral)) {
          output += character;
          if (startDigits > 0 && consumed === startDigits) start = output.length;
          if (endDigits > 0 && consumed === endDigits) end = output.length;
        }
      }

      return {
        value: output,
        start: Math.min(start ?? output.length, output.length),
        end: Math.min(end ?? output.length, output.length)
      };
    };

    const inputHandler = () => {
      const previous = input.value;
      const selectionStart = input.selectionStart ?? previous.length;
      const selectionEnd = input.selectionEnd ?? selectionStart;
      const formatted = formatValue(previous, selectionStart, selectionEnd);
      if (!formatted) {
        input.value = lastGood;
        input.setSelectionRange(lastGood.length, lastGood.length);
        return;
      }
      if (previous === formatted.value) {
        lastGood = formatted.value;
        return;
      }
      input.value = formatted.value;
      input.setSelectionRange(formatted.start, formatted.end);
      lastGood = formatted.value;
    };

    const keydownHandler = event => {
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey
        || !['Backspace', 'Delete'].includes(event.key)) return;
      const start = input.selectionStart;
      const end = input.selectionEnd;
      if (start == null || end == null || start !== end) return;

      if (isDate && event.key === 'Backspace' && input.value.endsWith('/') && start === input.value.length) {
        event.preventDefault();
        input.setRangeText('', Math.max(0, start - 2), start, 'start');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }

      let index = event.key === 'Backspace' ? start - 1 : start;
      const step = event.key === 'Backspace' ? -1 : 1;
      while (index >= 0 && index < input.value.length && !/\d/.test(input.value[index])) index += step;
      if (index < 0 || index >= input.value.length) return;
      if (index === (event.key === 'Backspace' ? start - 1 : start)) return;

      event.preventDefault();
      input.setRangeText('', index, index + 1, 'start');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };

    const formatter = {
      input,
      pattern,
      add() {
        if (active) return formatter;
        active = true;
        input.addEventListener('input', inputHandler);
        input.addEventListener('keydown', keydownHandler);
        const initial = formatValue(input.value, input.value.length);
        if (initial) input.value = lastGood = initial.value;
        return formatter;
      },
      remove() {
        if (!active) return formatter;
        active = false;
        input.removeEventListener('input', inputHandler);
        input.removeEventListener('keydown', keydownHandler);
        if (input._formatter === formatter) delete input._formatter;
        return formatter;
      }
    };

    input._formatter = formatter;
    return formatter.add();
  }).filter(Boolean);

  return formatters.length === 1 ? formatters[0] : formatters;
}

const EMAIL_PROVIDER_SUGGESTIONS = [
  [/^(?:ol|ao|ail)(?:\.c?o?m?)?$/, 'aol.com'],
  [/^(?:gmai|gail|gnail|mgail|gmial|gamil|gmal|gmil|gmail)(?:\.c?o?m?)?$/, 'gmail.com'],
  [/^(?:iclod|iclloud|iclou|iclud|iclood|icloud)(?:\.c?o?m?)?$/, 'icloud.com'],
  [/^(?:htmail|otmail|hotmal|hotmai|hotmial|hoitmail|homail|hotrmail|hotmil|hotmaill|hotmail)(?:\.c?o?m?)?$/, 'hotmail.com'],
  [/^(?:verizon|verizo|verzon|verion|verzion|veriozn)(?:\.n?e?t?)?$/, 'verizon.net'],
  [/^(?:outook|outlok|outloook?|outloo|outlook)(?:\.c?o?m?)?$/, 'outlook.com'],
  [/^(?:li?ve?)(?:\.c?o?m?)?$/, 'live.com'],
  [/^(?:yaahoo|yahooo|yaho|yhoo|yahoo)(?:\.c?o?m?)?$/, 'yahoo.com'],
  [/^(?:ymai|yail|ymal|ymial|ymail)(?:\.c?o?m?)?$/, 'ymail.com']
];

const EMAIL_TLD_SUGGESTIONS = [
  [/\.c\.om$/i, '.com'],
  [/\.n\.et$/i, '.net'],
  [/\.o\.rg$/i, '.org'],
  [/\.(?:con|cm|cop|cim|ckm|coi|cmo|comm)$/i, '.com'],
  [/\.(?:et|nt|nett)$/i, '.net'],
  [/\.(?:ogr|og|orgg)$/i, '.org']
];

const VALID_SUGGESTED_EMAIL_RE = /^[^\s@]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

function getEmailSuggestion(value) {
  const parts = String(value).match(/^([^\s@]+)@([a-z0-9.-]+)$/i);
  if (!parts || parts[2].includes('..') || parts[2].startsWith('.') || parts[2].endsWith('.')) return null;

  const local = parts[1];
  const domain = parts[2].toLowerCase();
  let suggestedDomain = domain;

  const providerSuggestion = EMAIL_PROVIDER_SUGGESTIONS.find(([pattern]) => pattern.test(domain));
  if (providerSuggestion) {
    suggestedDomain = providerSuggestion[1];
  } else {
    for (const [pattern, replacement] of EMAIL_TLD_SUGGESTIONS) {
      if (pattern.test(suggestedDomain)) {
        suggestedDomain = suggestedDomain.replace(pattern, replacement);
        break;
      }
    }
  }

  const suggestion = `${local}@${suggestedDomain}`;
  if (suggestion === value || !VALID_SUGGESTED_EMAIL_RE.test(suggestion)) return null;
  return suggestion;
}

/**
 * Suggest likely email corrections in an authored Keystone tooltip.
 * Mark the input with `data-suggest="email"` and provide a `.Tooltip` wrapper
 * with a `.tt-message`, `[data-email-suggestion-value]`, and a `.close` button.
 *
 * @param {Element|string|Element[]|NodeList} target Email inputs or a selector.
 * @returns {Object|Object[]|null} Suggestion instance(s), with a `remove()` method.
 */
function addEmailSuggestion(target) {
  const inputs = getElementsFromThing(target);
  if (!inputs) return null;

  const suggestions = Array.from(inputs).map(input => {
    if (input.type !== 'email' || input.dataset.suggest !== 'email') return null;
    if (input._emailSuggestion) return input._emailSuggestion;

    const tooltip = input.closest('.Tooltip');
    const message = tooltip?.querySelector(':scope > .tt-message');
    const suggestionButton = message?.querySelector('[data-email-suggestion-value]');
    if (!tooltip?._tooltip || !message || !suggestionButton) return null;

    let active = true;
    let suggestedValue = '';

    const inputHandler = () => {
      suggestedValue = '';
      tooltip._tooltip.hide();
    };

    const blurHandler = () => {
      if (!active || !input.value) return;
      suggestedValue = getEmailSuggestion(input.value);
      if (!suggestedValue) return;
      suggestionButton.textContent = suggestedValue;
      tooltip._tooltip.show();
    };

    const suggestionClickHandler = () => {
      if (!suggestedValue) return;
      input.value = suggestedValue;
      suggestedValue = '';
      tooltip._tooltip.hide();
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    };

    const suggestion = {
      input,
      add() {
        input.addEventListener('input', inputHandler);
        input.addEventListener('blur', blurHandler);
        suggestionButton.addEventListener('click', suggestionClickHandler);
        return suggestion;
      },
      remove() {
        active = false;
        input.removeEventListener('input', inputHandler);
        input.removeEventListener('blur', blurHandler);
        suggestionButton.removeEventListener('click', suggestionClickHandler);
        tooltip._tooltip.hide();
        if (input._emailSuggestion === suggestion) delete input._emailSuggestion;
        return suggestion;
      }
    };

    input._emailSuggestion = suggestion;
    return suggestion.add();
  }).filter(Boolean);

  return suggestions.length === 1 ? suggestions[0] : suggestions;
}

/**
 * Update an authored tooltip's requirement checklist as an input changes.
 * Initialize the `.Tooltip` first (use `data-trigger="focus"`). Each checklist
 * item needs a `data-requirement` regular expression (Unicode mode, partial
 * matches allowed) and a `[data-requirement-status]` text element.
 *
 * @param {Element|string|Element[]|NodeList} target Inputs or a selector.
 * @returns {Object|Object[]|null} Helper instance(s), with a `remove()` method.
 */
function addRequirementsTooltip(target) {
  const inputs = getElementsFromThing(target);
  if (!inputs) return null;

  const helpers = Array.from(inputs).map(input => {
    if (!input.matches('input, textarea')) return null;
    if (input._requirementsTooltip) return input._requirementsTooltip;
    const tooltip = input.closest('.Tooltip');
    const message = tooltip?.querySelector(':scope > .tt-message');
    if (!tooltip?._tooltip || !message) return null;

    const requirements = Array.from(message.querySelectorAll('[data-requirement]')).map(item => ({
      item,
      pattern: new RegExp(item.dataset.requirement, 'u'),
      status: item.querySelector('[data-requirement-status]')
    }));
    if (!requirements.length) return null;

    let active = true;
    const update = () => {
      if (!active) return;
      requirements.forEach(({ item, pattern, status }) => {
        const met = pattern.test(input.value);
        item.classList.toggle('is-met', met);
        const text = met ? 'Met' : 'Not met';
        if (status && status.textContent !== text) status.textContent = text;
      });
    };
    // A reset event fires before the browser restores the default value.
    const reset = () => queueMicrotask(update);
    const form = input.form;
    const helper = {
      input,
      update,
      remove() {
        active = false;
        input.removeEventListener('input', update);
        input.removeEventListener('change', update);
        input.removeEventListener('focus', update);
        form?.removeEventListener('reset', reset);
        if (input._requirementsTooltip === helper) delete input._requirementsTooltip;
        return helper;
      }
    };
    input._requirementsTooltip = helper;
    input.addEventListener('input', update);
    input.addEventListener('change', update);
    input.addEventListener('focus', update);
    form?.addEventListener('reset', reset);
    update();
    return helper;
  }).filter(Boolean);

  return helpers.length === 1 ? helpers[0] : helpers;
}

export default { addFormatter, addEmailSuggestion, addRequirementsTooltip };
