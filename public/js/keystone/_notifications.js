// TODO: type: info, alert; dir: from top, from bottom, from right
import { getElementFromThing, timeToMs, isPlainObject } from "./_utils";

const DEFAULT_OPTIONS = { showClose: true, duration: 3000 };
const CLOSE_SELECTOR = '.Notification-Close';
const CONTENT_SELECTOR = '.Notification-Content';

let notificationCounter = 0;
let notificationWrapper;

function create(){
  let opts = Object.assign({}, DEFAULT_OPTIONS, isPlainObject(arguments[0]) ? arguments[0] : { source: arguments[0] } );  
  opts.duration = timeToMs( arguments[1] !== undefined ? arguments[1] : opts.duration );
  opts.content = getElementFromThing(opts.source, true);  
  if ( !opts.content ) return null;
  const notification = document.createElement('div');
  notification.classList.add('Notification');
  notification.setAttribute('role', 'status');

  if ( opts.showClose ) {
    opts.closeButton = document.createElement('button');
    opts.closeButton.classList.add(CLOSE_SELECTOR);
    opts.closeButton.setAttribute('aria-label', 'Close notification');
    opts.closeButton.addEventListener('click', remove )
    notification.appendChild(opts.closeButton);
  }

  const content = document.createElement('div');
  content.classList.add(CONTENT_SELECTOR);
  content.appendChild(opts.content);
  notification.appendChild(content);

  notification._notification = opts;
  opts.el = notification;
  opts.hide = () => hide(notification);
  opts.show = () => show(notification);
  return opts;
}

function show(notification){
  const cfg = notification._notification;
  notification.style.viewTransitionName = `notification-${notificationCounter++}`;
  notification.addEventListener('mouseenter', mouseEnterHandler);
  notification.addEventListener('mouseleave', mouseLeaveHandler );
  if ( opts.closeButton ) opts.closeButton.addEventListener('click', hide);
  document.startViewTransition(() => {
    cfg.beforeShow && cfg.beforeShow(notification);
    getNotificationWrapper().appendChild(notification);
    if ( cfg.duration > 0 ) cfg.timer = removeAfterInterval(notification);
  });
  return cfg;
}

function hide(arg){
  const notification = arg instanceof Event ? arg.target.closest('.Notification') : arg;
  const cfg = notification._notification;
  notification.removeEventListener('mouseenter', mouseEnterHandler);
  notification.removeEventListener('mouseleave', mouseLeaveHandler);
  if ( opts.closeButton ) opts.closeButton.removeEventListener('click', hide);
  document.startViewTransition(() => {
    clearTimeout(cfg.timer)
    cfg.beforeHide && cfg.beforeHide(notification)
    getNotificationWrapper().removeChild(notification)
  });
  return cfg;
}

function removeAfterInterval(notification){
  const cfg = notification._notification;
  return setTimeout(() => {
    hide(notification);
  }, cfg.duration );
}

const mouseEnterHandler = e => clearTimeout(e.target?._notification?.timer);
const mouseLeaveHandler = e => {
  const notification = e.target, 
        cfg = notification._notification;
  if ( cfg.duration > 0 ) cfg.timer = removeAfterInterval(notification);
}

function getNotificationWrapper(){
  if ( !notificationWrapper ) {
    notificationWrapper = document.querySelector('.Notifications');
    if ( !notificationWrapper ) {
      notificationWrapper = document.createElement('div');
      notificationWrapper.classList.add('Notifications');
      document.body.appendChild(notificationWrapper);
    }
  }
  return notificationWrapper;
}

function hideAll(){
  Array.from(getNotificationWrapper().children).forEach(n => n._notification.hide() );
}

export default { create, hideAll };
