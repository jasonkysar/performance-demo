function handleQuantityChange(event) {
  if (!event.init && !event.target.matches('.ah-qty select')) return;

  const select = event.target;
  const input = select.nextElementSibling;
  const value = event.init ? parseInt(input.value || 1) : select.value;

  if (event.init) {
    if (value < 10) select.value = value;
    else select.parentElement.classList.add('is-high-quantity');
  } else {
    input.value = value;
    if (value >= 10) {
      select.parentElement.classList.add('is-high-quantity');
      input.focus();
      input.select();
    }
  }
}

function initQuantitySelectors(delegatee = document.body) {
  delegatee.removeEventListener('input', handleQuantityChange);
  delegatee.addEventListener('input', handleQuantityChange);
  delegatee.querySelectorAll(':scope .ah-qty select').forEach(select => {
    handleQuantityChange({ target: select, init: true });
  });
}

export default { initQuantitySelectors };
