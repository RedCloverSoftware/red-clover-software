'use client';

import { useActionState } from 'react';
import { signOut } from '../actions/admin';

export function LogoutButton() {
  const [state, action, pending] = useActionState(signOut, { error: '' });
  return <form action={action}>
    <button type="submit" disabled={pending}>{pending ? 'Signing out…' : 'Sign out'}</button>
    {state.error && <p role="alert">{state.error}</p>}
  </form>;
}
