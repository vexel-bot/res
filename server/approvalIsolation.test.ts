import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createGovernanceRouter, readKlicGovernance } from './governance';

test('approval metadata and actions respect the member client scope', async t => {
  const app = express(); app.use(express.json()); app.use(createGovernanceRouter({ dataFile: null }));
  const server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const owner = { 'x-workspace-id': 'ws-1', 'x-user-id': 'usr-master' };
  const call = (url: string, method = 'GET', body?: object, headers = owner) => fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) });
  for (const id of ['client-scope-a', 'client-scope-b']) assert.equal((await call('/clients/register', 'POST', { id, name: id })).status, 201);
  const invite = await (await call('/invites', 'POST', { name: 'Auditor Restrito', email: 'approval-scope@example.test', role: 'approver', modules: ['calendar', 'ai-chat'], scope: { allClients: false, clientIds: ['client-scope-a'], allSocialAccounts: false, socialAccountIds: [], allProjects: false, projectIds: [], resourceIds: [] } })).json();
  assert.equal((await call('/invites/accept', 'POST', { token: invite.developmentInviteToken, password: 'AuditScope123' })).status, 200);
  const memberHeaders = { ...owner, 'x-user-id': invite.id };
  const create = async (contentId: string, clientId?: string) => (await call('/approvals', 'POST', { title: contentId, copy: 'fixture', contentId, clientId, platform: 'instagram', format: 'post' })).json();
  const own = await create('permitted-content', 'client-scope-a');
  const foreign = await create('private-other-client', 'client-scope-b');
  const legacy = await create('legacy-without-client');
  await t.test('creation retains the authorized client association', () => assert.equal(own.clientId, 'client-scope-a'));
  await t.test('restricted member never receives another client or unscoped legacy metadata', async () => {
    const list = await (await call('/approvals', 'GET', undefined, memberHeaders)).json();
    assert.deepEqual(list.map((item: { id: string }) => item.id), [own.id]);
  });
  await t.test('another client cannot be approved or commented by guessing its ID', async () => {
    for (const item of [foreign, legacy]) for (const action of ['approve', 'comment']) assert.equal((await call(`/approvals/${item.id}/actions`, 'POST', { action, comment: 'unauthorized' }, memberHeaders)).status, 404);
  });
  await t.test('authorized review and Master access remain functional', async () => {
    assert.equal((await call(`/approvals/${own.id}/actions`, 'POST', { action: 'approve' }, memberHeaders)).status, 200);
    assert.equal((await (await call('/approvals')).json()).length, 3);
  });
  await t.test('KLIC receives only approvals inside the same client scope', async () => {
    const users = await (await call('/users')).json();
    const member = users.find((item: { id: string }) => item.id === invite.id);
    const data = readKlicGovernance({ workspaceId: 'ws-1', user: member });
    assert.deepEqual(data.approvals.map(item => item.id), [own.id]);
  });
});
