/* Same-origin browser coordination for synthetic commerce only; no server authority. */
(function (root) {
  'use strict';
  function create(locks, onError) {
    return function wrap(action) {
      let pending = false;
      return async function (event) {
        if (pending) return;
        pending = true;
        const button = event?.currentTarget;
        const disabled = button?.disabled;
        if (button) button.disabled = true;
        try {
          if (!locks || typeof locks.request !== 'function') {
            throw new Error('Synthetic commerce requires same-origin Web Locks');
          }
          return await locks.request('echoes-demo-commerce-v1', { mode: 'exclusive' },
            () => action.call(this, event));
        } catch (error) {
          onError(error);
        } finally {
          pending = false;
          if (button?.isConnected) button.disabled = disabled;
        }
      };
    };
  }
  const api = Object.freeze({ create, mode: 'synthetic_only' });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EchoesCommerceMutationLock = api;
})(globalThis);
