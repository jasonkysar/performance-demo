window.monitor = window.monitor || [];
window.monitor.push({text: 'critical.js loaded', group: 'scripts' });

function getAtHomeUtilities(){
  async function loadSVG(path) {
    let response = await fetch(path);
    let svg = await response.text();
    const fragment = document.createRange().createContextualFragment(svg);
    fragment.children[0].setAttribute('hidden', true);
    document.body.prepend(fragment);
    return Promise.resolve();
  }
  if (!window.requestIdleCallback) {
    window.requestIdleCallback = function (callback) {
      const start = Date.now();
      return setTimeout(() => {
        callback({ didTimeout: false, timeRemaining: () => Math.max(0, 50 - (Date.now() - start)) });
      }, 1);
    };
    window.cancelIdleCallback = id => clearTimeout(id);
  }

  // const { onceInView } = await import('../../js/once-in-view.js');

  let readyCallbacks = [];
  document.addEventListener('DOMContentLoaded', ()=> readyCallbacks.forEach(fn => fn()));
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else readyCallbacks.push(fn);
  }

  window.ah = {
    ready: ready,
    loadSVG: loadSVG,
    keystone: {}
  };
}

const setTemporaryViewTransitionNames = async (entries, vtPromise) => {
	for (const [$el, name] of entries) {
		$el.style.viewTransitionName = name;
	}

	await vtPromise;

	for (const [$el, name] of entries) {
		$el.style.viewTransitionName = '';
	}

}

getAtHomeUtilities();