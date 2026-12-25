import toast from '../../keystone/scripts/_toast.js';

/** @param {string} item */
export function showCartToast(item) {
  const content = document.createElement('div');
  const heading = document.createElement('strong');
  heading.className = 'tTitle';
  heading.textContent = 'Added to cart';
  const detail = document.createElement('p');
  detail.textContent = item;
  content.append(heading, detail);
  toast.create({ content, duration: 4000 }).show();
}
