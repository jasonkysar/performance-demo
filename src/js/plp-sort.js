import customSelect from '../../keystone/scripts/_custom-select.js';

customSelect.init('#grid-sort-selector');

const sections = document.querySelectorAll('#filter-sheet details[name="plp-facet"]');
document.querySelector('.filter-buttons').addEventListener('click', event => {
  const trigger = event.target.closest('button[data-section]');
  if (!trigger) return;
  for (const section of sections) {
    section.open = section.id === 'facet-' + trigger.dataset.section;
  }
});

const sortControl = document.querySelector('#grid-sort-selector');
const toolbar = sortControl.parentElement;
const sheetSort = document.querySelector('#mobile-sort-slot');
const phone = matchMedia('(max-width: 767px)');
function positionSort() {
  (phone.matches ? sheetSort : toolbar).append(sortControl);
}
positionSort();
phone.addEventListener('change', positionSort);
