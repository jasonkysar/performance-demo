monitor.push({text: 'hover-intent.js loaded', group: 'scripts' });

export function hoverIntent(el, on, off) {
  let last = {}, velocityInterval; 
  
  const trackMouseMove = e => last = { x: e.clientX, y: e.clientY, time: performance.now() };
  
  const trackMouseEnter = e => {
    document.addEventListener('mousemove', trackMouseMove);
    el.addEventListener('mouseleave', trackMouseLeave, { once: true });
    if ( !last.time ) trackMouseMove(e);
    let entry = { ...last };
    velocityInterval = setInterval(() => {
      const current = { ...last };
      const timeDiff = current.time - entry.time;
      if (timeDiff > 0) {
        if ( ( ( Math.hypot(current.x - entry.x, current.y - entry.y) ) / timeDiff ) < 0.1 ) {
          on ? on(el) : el.classList.add('is-active');
          clearInterval(velocityInterval);
        }
        entry = current;
      }
    }, 100);
  };

  const trackMouseLeave = e => {
    clearInterval(velocityInterval);
    off ? off(el) : el.classList.remove('is-active');
    document.removeEventListener('mousemove', trackMouseMove);
  };

  if ( el instanceof Event) {
    el = el.target;
    trackMouseEnter(el);
  }

  el.addEventListener('mouseenter', trackMouseEnter);
}
