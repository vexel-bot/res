import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createGovernanceRouter } from './governance';

test('team mutations reject a foreign Origin even with a real authenticated cookie', async t => {
  const app = express(); app.use(express.json()); app.use(createGovernanceRouter({ dataFile: null }));
  const server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const owner = { 'x-workspace-id': 'ws-1', 'x-user-id': 'usr-master' };
  const call = (route: string, body: object, extra: Record<string, string> = owner) => fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(body) });
  const invitation = await (await call('/invites', { name: 'Auditor Administrador', email: 'team-origin@example.test', role: 'administrator', modules: ['calendar'] })).json();
  assert.equal((await call('/invites/accept', { token: invitation.developmentInviteToken, password: 'AuditOrigin123' })).status, 200);
  const login = await call('/auth/login', { email: 'team-origin@example.test', password: 'AuditOrigin123' }, {});
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie')!.split(';')[0];
  const target = await (await call('/invites', { name: 'Destino Auditoria', email: 'team-target@example.test', role: 'custom', modules: ['calendar'] })).json();
  assert.equal((await call(`/users/${target.id}/resend-invite`, {}, { cookie, origin: 'https://foreign.example.test' })).status, 403);
  assert.equal((await call(`/users/${target.id}/resend-invite`, {}, { cookie, origin: base })).status, 200);
});

test('unconfirmed add-on requests cannot grant KLIC credits without a billing event', async t => {
  const app = express(); app.use(express.json()); app.use(createGovernanceRouter({ dataFile: null }));
  const server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const headers = { 'Content-Type': 'application/json', 'x-workspace-id': 'ws-1', 'x-user-id': 'usr-master' };
  const response = await fetch(base + '/subscription/add-ons', { method: 'POST', headers, body: JSON.stringify({ resource: 'klic_credits', quantity: 1000000 }) });
  assert.notEqual(response.status, 201, 'Confirmed defect: arbitrary KLIC allowance is activated without checkout/webhook. Shared quota/billing path intentionally not changed in this Studios-excluded audit.');
});
