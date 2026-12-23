// Shared by the sign-in redirect and the admin page. Firestore rules remain
// the authority for every protected read and write.
export async function resolveAdminAccess(user, { getIdTokenResult, readUser, readAdmin }) {
  if (!user?.uid) return { status: 'signed-out' };

  let unavailable = false;
  let userData = null;
  try {
    const token = await getIdTokenResult(user);
    if (token?.claims?.admin === true) return { status: 'admin', userData };
  } catch (_) {
    unavailable = true;
  }

  try {
    userData = await readUser(user.uid);
    if (userData?.role === 'admin' || userData?.admin === true) {
      return { status: 'admin', userData };
    }
  } catch (_) {
    unavailable = true;
  }

  // Support existing admin records where the deployed rules permit reading them.
  for (const id of new Set([user.uid, user.email].filter(Boolean))) {
    try {
      const record = await readAdmin(id);
      if (record?.role === 'admin' || record?.admin === true) {
        return { status: 'admin', userData };
      }
    } catch (error) {
      // An absent or unreadable optional record cannot grant access.
      if (error?.code !== 'permission-denied') unavailable = true;
    }
  }
  return { status: unavailable ? 'unavailable' : 'user', userData };
}
