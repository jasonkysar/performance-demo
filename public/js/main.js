const assetVersion = new URL(document.currentScript.src).search;
const searchInput = document.querySelector('#site-search-input');

async function initializeSearch() {
  searchInput.removeEventListener('focus', initializeSearch);
  try {
    const { init } = await import('./typeahead.js' + assetVersion);
    init(searchInput);
    monitor.push({ text: 'Search initialized on focus', group: 'scripts' });
  } catch (error) {
    searchInput.addEventListener('focus', initializeSearch);
    console.error('Could not initialize search', error);
  }
}

searchInput?.addEventListener('focus', initializeSearch);
if (searchInput && document.activeElement === searchInput) initializeSearch();

let pendingDialogActivation = 0;

document.addEventListener('click', async event => {
  const trigger = event.target instanceof Element && event.target.closest('.dialog-trigger');
  if (!trigger) return;
  event.preventDefault();
  const activation = ++pendingDialogActivation;
  try {
    const [dialog] = await Promise.all([
      import('./keystone/_dialog.js' + assetVersion),
      import('./load.js').then(({ default: loader }) =>
        loader.loadStyleSheet('/css/keystone/dialog.css' + assetVersion)),
    ]);
    if (activation !== pendingDialogActivation || document.querySelector('dialog[open]')) return;
    ah.keystone.dialog = dialog.default;
    await dialog.default.open(event, trigger);
  } catch (error) {
    console.error('Could not open Keystone dialog', error);
  }
});

window.ah.ready(()=>{
  handlePageRecs();
  getUserInfo();
  handleProductLists()
});

window.requestIdleCallback(() => {
  getSchema();
});

window.ah = window.ah || {};

async function loadRecommendations(){
  const recsCarousel = document.querySelector('.ajax-carousel');
  monitor.push('Adding Recs to Intersection Observer');
  const { onceInView } = import('../../js/once-in-view.js');
  onceInView(recsCarousel, -200).then(async () => {
    monitor.push({text: 'Recs Intersecting. Fetching html' });
    const response = await fetch('/recommendations?delay=800');
    const html = await response.text();
    recsCarousel.innerHTML = html;
    recsCarousel.classList.add('is-loaded');
    monitor.push({text: 'Recs Intersecting. Fetching html', group: 'partials' });
  })
}

async function handlePageRecs(){
  const recContainers =  document.querySelectorAll('[data-recs-strategy-id]');
  if ( !recContainers.length ) return
  const recsLoader = await import('./recs-loader.js' + assetVersion);
  recsLoader.initRecsWatcher(recContainers);
}

async function getUserInfo() {
  const { createDataRepository } = await import('./data-repo.js' + assetVersion);
  const store = createDataRepository('local');
  const key = 'ah-user';
  const cached = store.get(key, true);
  // Earlier refreshes could cache an ID with blank profile fields for the full TTL.
  if (cached?.firstName && cached?.storeId && cached?.zipCode) {
    renderUserData(cached);
    if (store.getExpiry(key) > Date.now()) return;
  }
  try {
    const params = cached?.userId ? { id: cached.userId } : {};
    renderUserData(await store.setRemote('/user', key, params));
  } catch (error) {
    console.warn('Could not refresh the demo profile', error);
  }
}

let currentUser;

/** @param {number} count */
function renderCartPreview(count) {
  const preview = document.querySelector('.cart-preview');
  if (!preview) return;
  preview.querySelector('.cart-empty').hidden = count > 0;
  preview.querySelector('.cart-filled').hidden = count === 0;
  if (!count) return;

  const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const quantities = [Math.max(1, count - 1), Number(count > 1)];
  let subtotal = 0;
  preview.querySelectorAll('[data-price-cents]').forEach((row, index) => {
    const cents = Number(row.dataset.priceCents);
    const quantity = quantities[index];
    row.hidden = !quantity;
    row.querySelector('small span').textContent = quantity;
    row.querySelector('.price').textContent = currency.format(cents / 100);
    subtotal += cents * quantity;
  });
  preview.querySelector('.cart-edit').textContent = `Edit Cart (${count} ${count === 1 ? 'Item' : 'Items'})`;
  preview.querySelector('.cart-subtotal').textContent = currency.format(subtotal / 100);
}

/** @param {Record<string, string|number>} data */
function renderUserData(data) {
  currentUser = data;
  renderCartPreview(Math.max(0, Math.trunc(Number(data.cartItems)) || 0));
  document.querySelectorAll('[data-ui^="user."]').forEach(el => {
    const value = data[el.dataset.ui.slice(5)] ?? '';
    if (el instanceof HTMLProgressElement) el.value = Number(value) || 0;
    el.textContent = value || el.dataset.emptyValue || value;
    if (el.dataset.uiHideEmpty) el.hidden = !value;
  });
}

document.addEventListener('header-content-loaded', () => {
  if (currentUser) renderUserData(currentUser);
});

const header = document.querySelector('.site-header');
const menuButton = header.querySelector('.mobile-menu');
const searchButton = header.querySelector('.mobile-search');

/** @param {boolean} expanded */
function setSearchExpanded(expanded) {
  searchButton.setAttribute('aria-expanded', String(expanded));
  if (expanded) searchInput.focus();
}

searchButton.addEventListener('click', () => {
  setSearchExpanded(searchButton.getAttribute('aria-expanded') !== 'true');
});
header.querySelector('a[href="#site-search-input"]').addEventListener('click', () => {
  if (searchButton.offsetWidth) setSearchExpanded(true);
});

function setMenuExpanded(expanded) {
  menuButton.setAttribute('aria-expanded', String(expanded));
  menuButton.classList.toggle('open', expanded);
}
menuButton.addEventListener('click', () => {
  setMenuExpanded(menuButton.getAttribute('aria-expanded') !== 'true');
});
header.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !header.querySelector(':popover-open') &&
      menuButton.offsetWidth && menuButton.getAttribute('aria-expanded') === 'true') {
    setMenuExpanded(false);
    menuButton.focus();
  }
});
header.querySelector('a[href="#site-navigation"]').addEventListener('click', () => {
  if (menuButton.offsetWidth) setMenuExpanded(true);
});
let dropdownIntent = 0;
let hoverTimer;

/** @param {HTMLButtonElement} button */
async function openHeaderDropdown(button) {
  const intent = ++dropdownIntent;
  try {
    const [dropdown] = await Promise.all([
      import('./header-dropdown.js' + assetVersion),
      import('./load.js').then(({ default: loader }) =>
        loader.loadStyleSheet('/css/keystone/dropdown.css' + assetVersion)),
    ]);
    if (intent === dropdownIntent) dropdown.open(button);
  } catch (error) {
    console.error('Could not load header dropdown', error);
  }
}

function cancelDropdownIntent() {
  clearTimeout(hoverTimer);
  dropdownIntent++;
}

document.addEventListener('pointerdown', cancelDropdownIntent);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') cancelDropdownIntent();
});
header?.addEventListener('click', event => {
  const button = event.target.closest('button[popovertarget]');
  if (!button || !button.popoverTargetElement) return;
  cancelDropdownIntent();
  if (button.popoverTargetElement.matches(':popover-open')) return;
  event.preventDefault();
  openHeaderDropdown(button);
});

for (const item of header?.querySelectorAll('.nav-item-l1') ?? []) {
  const button = item.querySelector('button');
  item.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') {
      hoverTimer = setTimeout(() => openHeaderDropdown(button), 180);
    }
  });
  item.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    cancelDropdownIntent();
    const panel = button.popoverTargetElement;
    if (panel?.matches(':popover-open') && !item.contains(document.activeElement)) panel.hidePopover();
  });
}

function getSchema(){
  fetch('/getSchema?for=homepage').then( response => {
    response.json().then( tags => {
      document.head.insertAdjacentHTML('beforeend', tags.map( t => `<script type="application/ld+json">${t}</script>`).join('') );
      monitor.push({text: 'Schema.json loaded', group: 'partials'});
    });
  });
} 

async function handleProductLists(){
  const grid = document.querySelector('.ProductGrid');
  if ( !grid ) return;
  grid.addEventListener('mousedown', tilePreClickHandler);
  // grid.addEventListener('click', tileClickHandler);
  await initGridLazyLoading(grid);
}

async function initGridLazyLoading(grid){
  const allTiles = grid.getElementsByClassName('ProductTile');
  const onceInView = await import('../../js/once-in-view.js');
  const loader = await import('../../js/load.js');
  
  const perPage = 60;
  const perLoad = 12;
  let loaded = 0;

  const placeholderTiles = grid.getElementsByClassName('placeholder');
  loaded = allTiles.length - placeholderTiles.length;

  async function loadMoreTiles(){
    const response = await fetch(`/multipleTiles?delay=500&num=${perLoad}&start=${loaded}`);
    if ( response.ok ) {
      const tileData = await response.json();
      if ( tileData.error ) {
        console.warn(tileData.error);
      } else {
        replaceTiles(tileData);
      }
    }
    return [];
  }

  function replaceTiles(tiles){
    for (let i = 0; i < tiles.length; i++) {
      const newTile = tiles[i];
      placeholderTiles[0].outerHTML = newTile;
    }
    monitor.push({text: 'fetching more tiles', group: 'partials' });
    watchTile();
  }

  function watchTile(){
    loaded = allTiles.length - placeholderTiles.length;
    if ( loaded != perPage) {
      monitor.push({text: 'pre-fetching next tiles', group: 'partials' });
      loader.default.preload(`/multipleTiles?delay=500&num=${perLoad}&start=${loaded}`, { crossOrigin: true, type: "application/json" }, 'fetch');
      onceInView.default(allTiles[loaded - 1] ).then(loadMoreTiles);
    }
  }
  watchTile();
}

function tilePreClickHandler(event){
  const productTile = event.target.closest('.ProductTile');
  if ( !productTile ) return;
  const rating = event.target.closest('.Rating');
  const anchor = rating ? productTile.querySelector(':scope a') : event.target.closest('a');
  if ( anchor ) {
    const searchParams = new URLSearchParams(anchor.search);
    searchParams.set('nav', 'tile');
    anchor.search = searchParams.toString();
    if ( rating ) {
      window.location.href = anchor.href + '#reviews-section';
    }
  } else {
    if ( event.target.closest('.btn-atc') ) { 
      console.log('adding to cart');
    } else if ( event.target.closest('.add-to-wishlist') ) {
      console.log('adding to wishlist');
    } 
  }
}

function loadPDPIcons(){
  if ( !document.location.pathname.startsWith('pdp') ) return
  window.requestIdleCallback(() => {
    let loadStart = performance.now();
    ah.loadSVG('/images/product-icons.svg').then( () => {
      loadEnd = performance.now() - loadStart;
      monitor.push({ text: 'Loaded product icons SVG', timestamp: loadStart, total: loadEnd, group: 'images' });
    });
  });
}

monitor.push({text: 'main.js loaded', group: 'scripts' });
