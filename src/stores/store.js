/**
 * CarOS — Simple reactive store
 */

const state = {
  currentPage: 'dashboard',
  user: null,
  clients: [],
  rdv: [],
  factures: [],
  loading: false,
};

const listeners = new Set();

export function getState() {
  return state;
}

export function setState(partial) {
  Object.assign(state, partial);
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
