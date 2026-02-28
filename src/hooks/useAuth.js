/**
 * CarOS — Auth hook
 */

import { onAuth } from '../services/firebase.js';
import { setState } from '../stores/store.js';

export function initAuth() {
  onAuth((user) => {
    setState({
      user: user ? { uid: user.uid, email: user.email } : null,
    });
  });
}
