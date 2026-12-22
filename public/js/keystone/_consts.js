const SUPPORTS = {
  beforeToggle: 'onbeforetoggle' in HTMLElement.prototype,
  toggle: 'ontoggle' in HTMLElement.prototype,
  command: 'command' in HTMLButtonElement.prototype,
}

if ( !SUPPORTS.command ) {
  document.body.addEventListener('click', e => {
    const el = e.target;
    if ( el.tagName === 'BUTTON' && el.hasAttribute('command') ) {
      let commandEvent = Object.assign(new Event('command'), {
        source: el,
        command: el.command
      });
      el.dispatchEvent(commandEvent);
      let target = el.commandFor ? document.querySelector(`#${el.commandFor}`) : el.closest('dialog');
      if ( el.command === 'show-modal') {
        if ( !target ) {
          // keystone.createModal()
        }
        target.showModal();
      } else {
        if ( el.command === 'close' ) {
          if ( !target ) return;
          let target = el.commandFor ? document.querySelector(`#${el.commandFor}`) : el.closest('dialog');
          if ( target ) {
            target.requestClose();
          }
        }
      }
    }
  }
}
