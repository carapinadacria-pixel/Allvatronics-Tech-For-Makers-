import { auth } from '../firebase';

export async function getAuthHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extra,
  };

  try {
    const currentUser = auth?.currentUser;
    if (currentUser && !auth?.isDummy && typeof currentUser.getIdToken === 'function') {
      const token = await currentUser.getIdToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
  } catch (err) {
    console.warn('[authClient] Could not obtain ID token:', err);
  }

  return headers;
}

export function getCurrentUserIdentity() {
  const user = auth?.currentUser;
  const email = (user?.email || '').trim().toLowerCase();
  const userId = user?.uid || email || 'guest';
  const displayName = user?.displayName || (email ? email.split('@')[0] : 'Maker AllvaTronics');
  return { userId, email, displayName, photoDataUrl: user?.photoURL || '' };
}
