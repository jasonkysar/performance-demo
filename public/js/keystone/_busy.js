const rootContainer = document.body;
let mainSpinner, mainSpinnerText;

function create(){
  mainSpinner = rootContainer.createElement('div');
  mainSpinner.outerHTML = `<div
      id="Spinner"
      aria-live="polite"  
      aria-atomic="true"
      aria-busy="false"></div>`;
  mainSpinnerText = mainSpinner.createElement('span');
  mainSpinnerText.classList.add('sr');
}

function start(el = rootContainer){
  if ( el === rootContainer && !rootBusyEl ) create();
  rootBusyEl.setAttribute('aria-busy', true)
}

function stop(el = rootContainer){
  if ( el === rootContainer && !rootBusyEl ) create();
  rootBusyEl.removeAttribute('aria-busy')
}

function init(context){

  return {
    start, stop
  }
}

export default { init, show, hide };