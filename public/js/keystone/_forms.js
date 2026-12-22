// TODO: Add Validators, Formatters and Mask handling through dynamic import

function handleQuantityChange(e) {
  if (e.init || e.target.matches('.ah-qty select')) {
    const select = e.target;
    const input = select.nextElementSibling;
    const value = e.init ? parseInt(input.value || 1) : select.value
    if (e.init) {
      if (value < 10) select.value = value;
      else select.parentElement.classList.add('is-high-quantity');
    } else {
      input.value = value
      if (value >= 10) {
        select.parentElement.classList.add('is-high-quantity');
        input.focus();
        input.select();
      }
    }
  }
}

const initQuantitySelectors = (delegatee = document.body) => {
  delegatee.removeEventListener('input', handleQuantityChange);
  delegatee.addEventListener('input', handleQuantityChange);
  delegatee.querySelectorAll(':scope .ah-qty select').forEach(input => handleQuantityChange({ target: input, init: true }));
}

export default { initQuantitySelectors };


/*
const checkValidity = wrapper => {
  let fields;
  if (wrapper.checkValidity) fields = [wrapper];
  else fields = wrapper.querySelectorAll('input, select, textarea');
  fields.forEach(field => {
    field.ariaInvalid = field.checkValidity();
  });
}

const register = (type, fn) => {

}

const addMasking = (field) => {

}

const addHelper = (field) => {

}



const handleInvalid = (wrapper, callback) => {
  wrapper.addEventListener('invalid', callback);
  const off = wrapper.removeEventListener('invalid', callback);
  return { off };
}





function addDateFormatter(input, useYear) {
  let backspacing = false, lastGood;

  const SEPARATOR = '/';
  const RE_MONTH = /(?:^0?[1-9]?$)|(?:^1[0-2]?$)/i;
  const RE_DAY = /(?:^0[1-9]?$)|(?:^[1-2]?[0-9]?$)|(?:^3[0-1]?$)/i;
  const RE_YEAR = /(?:^[12]?$)|(?:^(?:19|20)(?:[0-9][0-9]?)?$)/i;
  const RE_30 = /(?:^0?(?:2|4|6|9)$)|(?:^11$)/i

  const inputToDate = value => {
    let [month, day, year] = value.split('/');
    if (!month || !RE_MONTH.test(month)) return false;
    if (month == '0') return `${month}`;

    if (day === undefined) return `${month}${month > 1 || month === '01' ? '/' : ''}`;
    if (day === '') return `${month}/`;

    if (!RE_DAY.test(day)) return false
    if (month == 2 && day > 29) return false;
    if (RE_30.test(month) && day > 30) return false;

    if (!useYear) return `${month}/${day}`;
    if (RE_YEAR.test(year)) return `${month}/${day}/${year || ''}`;
    if (year === undefined) {
      if (day > 3 || day.length === 2 || (month == 2 && day == 3)) return `${month}/${day}/`;
      return `${month}/${day}`;
    }
    return false;
  }

  const onKeydown = event => backspacing = event.key === 'Backspace';

  const onInput = event => {
    let value = input.value.trim().replace(/\/|-/, SEPARATOR);
    if (backspacing) {
      value = lastGood.endsWith('/') ? lastGood.slice(0, -2) : value;
      // input.value = lastGood.endsWith('/') ? value.slice(0,-1) : value;
      input.value = value;
      lastGood = value;
      event.preventDefault();
    } else {
      let goodValue = inputToDate(value);
      if (goodValue !== false) {
        input.value = goodValue;
        lastGood = goodValue;
      } else {
        input.value = lastGood || '';
      }
    }
  }

  input._formatter = {
    add: () => {
      input.addEventListener('keydown', onKeydown);
      input.addEventListener('input', onInput);
    },
    remove: () => {
      input.removeEventListener('keydown', onKeydown);
      input.removeEventListener('input', onInput);
    }
  }

  lastGood = inputToDate(input.value) || '';
  input._formatter.add();
  return input._formatter;
}
function addPhoneFormatter(input) {
  const RE_PHONE_PARTS = /(\d{1,3})(\d{1,3})?(\d{1,4})?/i;
  const RE_NON_NUMBERS = /\D/ig;
  const RE_TRAILING_NON = /(\D+)$/i;
  const RE_VALID_PHONE = /^[2-9](?:\d{1,9})?/i
  let lastGood = '';
  let backspacing = false;

  const onKeydown = event => backspacing = event.key === 'Backspace';

  const onInput = event => {
    let value = input.value;
    let numbers = value.replace(RE_NON_NUMBERS, '');
    let parts = numbers.match(RE_PHONE_PARTS);
    let output = '';

    if (value === '(') return;

    if (!RE_VALID_PHONE.test(numbers)) {
      if (!numbers) lastGood = '';
      input.value = lastGood;
      return;
    }
    if (parts) {
      output = parts[1] ? `(${parts[1]}` : '';
      output += parts[1] && parts[1].length === 3 ? ') ' : '';
      output += parts[2] ? `${parts[2]}` : '';
      output += parts[2] && parts[2].length === 3 ? '-' : '';
      output += parts[3] ? `${parts[3]}` : '';
      if (backspacing && input.selectionStart === value.length) {
        output = output.replace(RE_TRAILING_NON, '');
      }
    }
    if (input.value !== output) {
      let caratPosition = input.selectionStart == value.length ? output.length + 1 : input.selectionStart;
      input.value = output;
      input.setSelectionRange(caratPosition, caratPosition);
    }
    lastGood = output;
  }

  input._formatter = {
    add: () => {
      input.addEventListener('keydown', onKeydown);
      input.addEventListener('input', onInput);
    },
    remove: () => {
      input.removeEventListener('keydown', onKeydown);
      input.removeEventListener('input', onInput);
    }
  }

  input._formatter.add();
  return input._formatter;
}
function addPhoneValidator(input, callback, eventType = 'change') {
  const RE_PHONE_PARTS = /(\d{1,3})(\d{1,3})?(\d{1,4})?/i;
  const RE_PATTERN = input.pattern ? new RegExp(input.pattern) : null;
  const RE_NON_NUMBERS = /\D/ig;

  const onValidationEvent = () => {
    let issues = [],
      value = input.value,
      numbersOnly = value.replace(RE_NON_NUMBERS, '');

    if (numbersOnly.length === 0) issues.push('Phone number required');
    else if (numbersOnly.length < 10) issues.push('Missing some digits');
    if (callback) callback(issues);
  }

  input._validator = {
    add: () => input.addEventListener(eventType, onValidationEvent),
    remove: () => input.removeEventListener(eventType, onValidationEvent)
  }

  input._validator.add();
  return input._validator;
}

function addPhoneMask(input, maskEl) {
  let mask;

  function createMask() {
    let placeHolderStyles = window.getComputedStyle(input, 'placeholder');
    const styles = ['fontSize', 'color', 'fontWeight', 'lineHeight', 'padding', 'width', 'height', 'borderWidth'];
    maskEl = maskEl || input.parentElement.querySelector(':scope > .input-mask');
    if (!maskEl) {
      maskEl = document.createElement('span');
      styles.forEach(prop => maskEl.style[prop] = placeHolderStyles[prop]);
      maskEl.style.position = 'absolute';
      maskEl.style.left = '0';
      maskEl.style.borderColor = 'transparent';
      maskEl.style.display = 'inline-block';
      maskEl.style.pointerEvents = 'none';
      maskEl.innerText = maskEl.dataset.mask = input.placeholder;
      input.removeAttribute('placeholder');
      input.parentElement.appendChild(maskEl)
    }
    return maskEl;
  }

  const onInput = () => {
    let value = input.value;
    if (value.length >= 1) {
      let maskText = mask.dataset.mask;
      mask.innerHTML = `<em style="opacity: 0; font-style: normal;">${value.slice(0, value.length)}</em>${maskText.slice(value.length)}`
    } else {
      mask.innerHTML = mask.dataset.mask;
    }
  }
  mask = createMask();
  input.addEventListener('input', onInput);
}

function outputBirthday() {
  const readback = document.getElementById('readback')
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

  let value = dateEl.value.trim(),
    parts = value.split('/'),
    monthNumber = Number(parts[0]) - 1,
    ordinal, dayNumber

  if (!value) {
    readback.innerHTML = ''
    return
  }

  if (monthNumber !== monthNumber) {
    readback.innerHTML = 'invalid date'
    return false
  }
  if (parts.length != 2 || !MONTHS[monthNumber] || parts[1] !== parts[1] || parts[1] > 31 || parts[1] <= 0) {
    readback.innerHTML = 'invalid date'
    return false
  }
  dayNumber = Number(parts[1])
  if (dayNumber < 11 || dayNumber > 20) {
    switch (parts[1].substr(-1)) {
      case '1': ordinal = 'st'; break;
      case '2': ordinal = 'nd'; break;
      case '3': ordinal = 'rd'; break;
      default:  ordinal = 'th';
    }
  }
  if (new Date(2020, monthNumber, dayNumber).getMonth() === monthNumber) {
    readback.innerHTML = "Your birthday is " + MONTHS[monthNumber] + ' ' + dayNumber + '<sup>' + ordinal + '</sup>'
  } else {
    readback.innerHTML = 'invalid date'
  }
}

var birthdayEl = document.getElementById('bdate')
var eventDateEl = document.getElementById('edate')
var phoneEl = document.getElementById('phone')

addDateFormatter(birthdayEl);
addDateFormatter(eventDateEl, true);
addPhoneFormatter(phoneEl);
addPhoneValidator(phoneEl, errors => console.log(errors), 'blur');

var phone2El = document.getElementById('phone2')
addPhoneFormatter(phone2El);
addPhoneMask(phone2El, phone2El.nextElementSibling);
*/