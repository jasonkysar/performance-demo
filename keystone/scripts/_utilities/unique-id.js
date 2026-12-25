let nextId = 0;

/**
 * Generate an ID using one counter shared across Keystone components.
 * The caller assigns the returned ID; keep an element's existing ID when present.
 * Authored IDs must not duplicate generated names; the document is not scanned.
 * @param {string} [prefix='keystone'] Readable prefix for the generated ID.
 * @returns {string} A new ID, including for elements not yet added to the DOM.
 */
export function uniqueId(prefix = 'keystone') {
  return `${prefix}-${++nextId}`;
}
