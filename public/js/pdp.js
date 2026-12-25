const product = document.querySelector('.Product-Page');
const form = product.querySelector('.purchase-form');
const hero = product.querySelector('.pHero');
const source = product.querySelector('.hero-frame source');
const front = hero.getAttribute('src');
const title = hero.alt;
const thumbs = product.querySelector('.pgThumbs');
let view = '';

function renderImage() {
  const color = form.querySelector('.Swatch[aria-current]');
  const caption = [title, color.dataset.name, view].filter(Boolean).join(' ');
  const url = !color.dataset.color && !view ? front :
    '/placeholder/v2/600/600/c:' + (color.dataset.color || 'c8af85') + '/t:' + encodeURIComponent(view || color.dataset.name);
  source.srcset = url;
  hero.src = url;
  hero.alt = caption;
  product.querySelector('#selected-color').textContent = color.dataset.name;
}

const swatches = form.querySelectorAll('.Swatch');

/** @param {HTMLAnchorElement} selected */
function selectColor(selected) {
  for (const swatch of swatches) swatch.removeAttribute('aria-current');
  selected.setAttribute('aria-current', 'page');
  form.elements.namedItem('color').value = selected.dataset.name;
  renderImage();
}

const pageUrl = new URL(location.href);
for (const swatch of swatches) {
  const url = new URL(pageUrl);
  url.searchParams.set('color', swatch.dataset.name);
  swatch.href = url.href;
  if (pageUrl.searchParams.get('color') === swatch.dataset.name) selectColor(swatch);
  swatch.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectColor(swatch);
    const destination = new URL(location.href);
    destination.searchParams.set('color', swatch.dataset.name);
    history.replaceState(history.state, '', destination);
  });
}
thumbs.addEventListener('click', event => {
  const button = event.target.closest('[data-view]');
  if (!button) return;
  view = button.dataset.view;
  for (const thumb of thumbs.children) thumb.setAttribute('aria-pressed', String(thumb === button));
  renderImage();
});
const zoom = product.querySelector('.product-zoom');
product.querySelector('.zoom-trigger').addEventListener('click', () => {
  const image = zoom.querySelector('img');
  image.src = hero.src;
  image.alt = hero.alt;
  zoom.showModal();
});

const assetVersion = new URL(import.meta.url).search;

/** @param {string} item */
async function notifyAdded(item) {
  try {
    const [module] = await Promise.all([
      import('./cart-toast.js' + assetVersion),
      import('./load.js').then(({ default: loader }) =>
        loader.loadStyleSheet('/css/keystone/toast.css' + assetVersion)),
    ]);
    module.showCartToast(item);
  } catch (error) {
    console.warn('Could not show cart notification', error);
  }
}

product.querySelector('.product-recommendations').addEventListener('click', event => {
  const button = event.target.closest('.btn-atc');
  if (button) notifyAdded(button.closest('.ProductTile').querySelector('h3').textContent);
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  const quantity = Number(data.get('quantity'));
  const cushion = data.has('cushion') ? ' plus one matching cushion' : '';
  const total = quantity * 167.99 + (cushion ? 12 : 0);
  const item = quantity + ' × ' + title + ' (' + data.get('color') + ')' + cushion;
  form.querySelector('.cart-result').textContent =
    'Demo cart selection: ' + item + ' · ' + data.get('method') + ' · $' + total.toFixed(2);
  notifyAdded(item);
});
for (const button of product.querySelectorAll('.product-action-area [aria-pressed]')) {
  button.addEventListener('click', () => {
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
  });
}

const desktop = matchMedia('(min-width: 768px)');
for (const details of product.querySelectorAll('details.Expander')) {
  const summary = details.querySelector('summary');
  let userOpen = details.open;
  let fixed = false;
  function setLayout() {
    if (!fixed) userOpen = details.open;
    fixed = desktop.matches ? details.classList.contains('d-discreet') : details.classList.contains('m-discreet');
    details.open = fixed || userOpen;
    if (fixed) {
      summary.tabIndex = -1;
      summary.setAttribute('aria-disabled', 'true');
    } else {
      summary.removeAttribute('tabindex');
      summary.removeAttribute('aria-disabled');
    }
  }
  summary.addEventListener('click', event => { if (fixed) event.preventDefault(); });
  setLayout();
  desktop.addEventListener('change', setLayout);
}

function openReviews() { product.querySelector('#reviews-section').open = true; }
product.querySelector('.pHeading .Rating').addEventListener('click', openReviews);
if (location.hash === '#reviews-section') openReviews();
