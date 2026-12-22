// Easy Version
let allLinks = document.querySelectorAll('.nav-link.dropdown-toggle, .l2-action-item, .l3-action-item, .l4-action-item, .l5-action-item');
let navigationCats = { root: { l: 0, id: 'root', url: '/', n: '', p: null, sub: [] } };
allLinks.forEach( link => {
    let parent = link.closest('.nav-item').children[0].id;
    let id = link.id; //|| link.pathname.replaceAll('/', '');
    if ( !id || link.parentElement.classList.contains('top-category-link') ) return;
    navigationCats[id] = { 
      m: link.parentElement.classList.contains('m-menu-hide') ? 0 : 1, 
      d: link.parentElement.classList.contains('d-menu-hide') ? 0 : 1, 
      l: /-action-item/gi.test(link.className) ? parseInt(link.className.replace(/^.*l(\d)-action-item.*$/i ,"$1") || 1) : 1,
      id: id,
      n: link.dataset.cat || link.innerText, 
      p: parent, 
      sub: [] 
    };
});

let scopes  = [
  '', 
  '.navbar-nav .nav-link.dropdown-toggle', 
  ':scope .list-level-2 .l2-action-item[id]', 
  ':scope .l3-action-item[id]', 
  ':scope .l4-action-item[id]'
]


function getNavigationCats(el, level = 1, parent = 'root') {
  let navigationCats = { root: { l: 0, id: 'root', url: '/', n: '', p: null, sub: [] } };
  
  function traverser(el, level = 1, parent = 'root') {
    let links;
    if ( parent === 'root') {
      links = document.querySelectorAll('.nav-link.dropdown-toggle');
    } else {
      links = Array.from( el.querySelectorAll(`:scope .item-level-${level + 1} a.l${level + 1}-action-item`) );
    } 
    let pc = parent != null ? navigationCats[parent] : null;
    links.forEach( link => {
      let id = link.id || link.pathname.replaceAll('/', '');
      if ( id && id != parent ) {
        navigationCats[id] = { 
          m: link.parentElement.classList.contains('m-menu-hide') ? 0 : 1, 
          d: link.parentElement.classList.contains('d-menu-hide') ? 0 : 1, 
          l: level, 
          id: id, 
          n: link.dataset.cat || link.innerText, 
          p: parent, 
          sub: [] 
        };
        if ( pc && pc.sub) pc.sub.push(id);  
        let subcatsEl = link.closest(`.item-level-${level}`).querySelector(`.level-${level+1}-container .list-level-${level+1}`);
        if ( subcatsEl ) traverser(subcatsEl, level + 1, id);
      }
    });
  }
  traverser();
  Object.entries(navigationCats).forEach(e => { 
      // console.log(e)
    // if ( e[1].sub && e[1].sub.length === 0 ) delete e[1].sub 
  });
  return navigationCats;
}
  
function buildHierarchy(catIndex, device){
  // Needs to handle all device hidden subcats
  let cat = navigationCats[catIndex];
  if ( device ) {
    if ( device === 'desktop' && !cat.d) return '';
    else if ( device === 'mobile' && !cat.m ) return '';
  }
  return `<div class="nav-item lvl-${cat.l}">
      <a href="/${cat.id}?nav=top_nav">${cat.n}</a>
      ${cat.sub ? `
        <div class="list-level-${cat.l + 1}">
          ${cat.sub.map( ch => buildHierarchy(ch, device) ).join("\n")}
        </div>` : ''}
    </div>`
}