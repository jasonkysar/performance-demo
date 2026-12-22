

function getUniqueRandomGridElements(arr, n) {
  const shuffled = [...arr]; 
  const count = Math.min(n, shuffled.length);
  
  for (let i = 0; i < count; i++) {
    const j = Math.floor(Math.random() * (shuffled.length - i)) + i;
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  
  return shuffled.slice(0, count).map( item => item.cloneNode(true) );
}

function initProductFilters() {
  let grid, allGridItems;
  function renderSubset(n) {
    if ( !grid ) {
      grid = document.querySelector('.ProductGrid');
      allGridItems = Array.from(grid.children);
    }
    const subset = n ? getUniqueRandomGridElements(allGridItems, n) : allGridItems;
    // console.log(subset)
    grid.replaceChildren(...subset);
  }

  // 3. Filter controller wrapped in the View Transition API
  function filterSelection(event) {
    console.log(event, event.target)
    const n = parseInt(event.target.dataset.itemCount || 0 );
    // const filteredData = category === 'all'
    //   ? allItems
    //   : allItems.filter(item => item.category === category);

    // Fallback for browsers that don't support it yet
    if (!document.startViewTransition) {
      renderSubset(n);
      return;
    }

    // API captures old state -> runs callback (wipes & replaces HTML) -> animates to new state
    document.startViewTransition(() => {
      renderSubset(n);
    });
  }

  // 4. Event Listeners
  document.querySelectorAll('.Refinements a[data-item-count]').forEach(a => {
    a.addEventListener('click', filterSelection);
  });
}

initProductFilters();
