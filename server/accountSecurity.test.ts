import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createGovernanceRouter } from './governance';

test('real account security manages sessions and changes password without exposing or weakening credentials', async t => {
  process.env.AUTH_EMAIL_VERIFICATION_REQUIRED = 'false'; process.env.CLICKO_DEV_AUTH_BYPASS = 'false';
  const folder = mkdtempSync(path.join(tmpdir(), 'clicko-security-')); const dataFile = path.join(folder, 'governance.json');
  const app = express(); app.use(express.json()); app.use(createGovernanceRouter({ dataFile }));
  const server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const request = (route: string, body?: object, cookie = '', extra = {}) => fetch(base + route, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', cookie, 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0', ...extra }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const signup = (email: string) => request('/auth/signup', { name: 'Auditor Conta', email, password: 'OriginalAudit123', confirmation: 'OriginalAudit123', termsAccepted: true, privacyAccepted: true });
  const created = await signup('account-security@example.test'); assert.equal(created.status, 201);
  let cookie = created.headers.get('set-cookie')!.split(';')[0];
  const login = (password = 'OriginalAudit123') => request('/auth/login', { email: 'account-security@example.test', password });
  let otherCookie = (await login()).headers.get('set-cookie')!.split(';')[0];
  const third = await signup('foreign-security@example.test'); const foreignCookie = third.headers.get('set-cookie')!.split(';')[0];
  const security = async (session = cookie) => (await (await request('/auth/security', undefined, session)).json());
  await t.test('private session listing is real, account-scoped and never includes tokens or password hashes', async () => {
    assert.equal((await request('/auth/security')).status, 401);
    const value = await security(); assert.equal(value.sessions.length, 2); assert.equal(value.sessions.filter((item: any) => item.current).length, 1);
    assert.equal(value.sessions[0].device, 'Chrome · Windows'); assert.equal(value.twoFactorSupported, false);
    assert.doesNotMatch(JSON.stringify(value), /tokenHash|passwordHash|credentialId|OriginalAudit/);
    assert.equal((await security(foreignCookie)).sessions.length, 1);
  });
  await t.test('foreign and cross-origin session revocation are denied', async () => {
    const otherId = (await security()).sessions.find((item: any) => !item.current).id;
    assert.equal((await request(`/auth/security/sessions/${otherId}/revoke`, {}, foreignCookie)).status, 404);
    assert.equal((await request(`/auth/security/sessions/${otherId}/revoke`, {}, cookie, { origin: 'https://foreign.example.test' })).status, 403);
    assert.equal((await security()).sessions.length, 2);
  });
  await t.test('single revocation immediately invalidates only the selected session', async () => {
    const otherId = (await security()).sessions.find((item: any) => !item.current).id;
    assert.equal((await request(`/auth/security/sessions/${otherId}/revoke`, {}, cookie)).status, 200);
    assert.equal((await request('/auth/security', undefined, otherCookie)).status, 401);
    assert.equal((await request('/auth/security', undefined, cookie)).status, 200);
    otherCookie = (await login()).headers.get('set-cookie')!.split(';')[0];
  });
  await t.test('revoke-others keeps current session and never touches another account', async () => {
    assert.equal((await request('/auth/security/sessions/revoke-others', {}, cookie)).status, 200);
    assert.equal((await request('/auth/security', undefined, otherCookie)).status, 401);
    assert.equal((await request('/auth/security', undefined, foreignCookie)).status, 200);
    otherCookie = (await login()).headers.get('set-cookie')!.split(';')[0];
  });
  await t.test('current password, strong new password and confirmation are mandatory', async () => {
    for (const body of [ { currentPassword: 'wrong', newPassword: 'ChangedAudit456', confirmation: 'ChangedAudit456' }, { currentPassword: 'OriginalAudit123', newPassword: 'short', confirmation: 'short' }, { currentPassword: 'OriginalAudit123', newPassword: 'ChangedAudit456', confirmation: 'different' } ]) assert.equal((await request('/auth/security/password', body, cookie)).status, 400);
    assert.equal((await request('/auth/security/password', { currentPassword: 'OriginalAudit123', newPassword: 'ChangedAudit456', confirmation: 'ChangedAudit456' }, cookie, { origin: 'https://foreign.example.test' })).status, 403);
  });
  await t.test('password change rotates current cookie, invalidates old sessions, and persists secure audit events', async () => {
    const response = await request('/auth/security/password', { currentPassword: 'OriginalAudit123', newPassword: 'ChangedAudit456', confirmation: 'ChangedAudit456' }, cookie);
    assert.equal(response.status, 200); assert.match(response.headers.get('set-cookie')!, /HttpOnly/);
    assert.equal((await request('/auth/security', undefined, cookie)).status, 401);
    assert.equal((await request('/auth/security', undefined, otherCookie)).status, 401);
    cookie = response.headers.get('set-cookie')!.split(';')[0];
    assert.equal((await login()).status, 401); assert.equal((await login('ChangedAudit456')).status, 200);
    assert.ok((await security()).events.some((item: any) => item.action === 'password.changed'));
    const raw = readFileSync(dataFile, 'utf8'); assert.doesNotMatch(raw, /OriginalAudit123|ChangedAudit456/); assert.match(raw, /scrypt\$/);
    const saved = JSON.parse(raw); assert.ok(saved.accountSecurityEvents.some((item: any) => item.action === 'password.changed'));
  });
});
