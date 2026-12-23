import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAdminAccess } from '../js/admin-access.js';

const user = { uid: 'uid', email: 'admin@example.com' };
const deps = (overrides = {}) => ({
  getIdTokenResult: async () => ({ claims: {} }),
  readUser: async () => null,
  readAdmin: async () => null,
  ...overrides
});

test('signed-out users cannot enter', async () => {
  assert.equal((await resolveAdminAccess(null, deps())).status, 'signed-out');
});
test('verified custom claim grants access', async () => {
  assert.equal((await resolveAdminAccess(user, deps({
    getIdTokenResult: async () => ({ claims: { admin: true } })
  }))).status, 'admin');
});
test('user role grants access even if token refresh fails', async () => {
  assert.equal((await resolveAdminAccess(user, deps({
    getIdTokenResult: async () => { throw Error('offline'); },
    readUser: async () => ({ role: 'admin' })
  }))).status, 'admin');
});
test('boolean user admin flag matches the Firebase role check', async () => {
  assert.equal((await resolveAdminAccess(user, deps({
    readUser: async () => ({ admin: true })
  }))).status, 'admin');
  assert.equal((await resolveAdminAccess(user, deps({
    readUser: async () => ({ admin: 'true' })
  }))).status, 'user');
});
test('existing admin records are checked by UID and email', async () => {
  assert.equal((await resolveAdminAccess(user, deps({
    readAdmin: async id => id === user.email ? { role: 'admin' } : null
  }))).status, 'admin');
});
test('ordinary users and denied optional records do not grant access', async () => {
  assert.equal((await resolveAdminAccess(user, deps({
    readUser: async () => ({ role: 'user' }),
    readAdmin: async () => { throw Object.assign(Error('denied'), { code: 'permission-denied' }); }
  }))).status, 'user');
});
test('failed required lookups remain unavailable', async () => {
  assert.equal((await resolveAdminAccess(user, deps({
    readUser: async () => { throw Error('offline'); }
  }))).status, 'unavailable');
});
