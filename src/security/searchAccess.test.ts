import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { accessibleSearchItems } from './searchAccess';
import type { WorkspaceMember } from '../types';

const user = { id: 'u', workspaceId: 'w', role: 'analyst', scope: { allClients: false, clientIds: ['allowed'], allProjects: false, projectIds: [], allSocialAccounts: false, socialAccountIds: [], resourceIds: ['explicit'] } } as WorkspaceMember;
test('search never offers a destination denied to the current profile', () => {
  const items = [{ tabToNavigate: 'workspace' as const }, { tabToNavigate: 'calendar' as const }];
  assert.deepEqual(accessibleSearchItems(items, tab => tab !== 'workspace', user), [items[1]]);
});
test('search excludes foreign workspaces, restricted clients and unscoped cached data', () => {
  const records = [
    { id: 'allowed', workspaceId: 'w' }, { id: 'denied', workspaceId: 'w' }, { id: 'allowed', workspaceId: 'foreign' },
  ].map(record => ({ tabToNavigate: 'workspace' as const, recordKind: 'client' as const, record }));
  assert.deepEqual(accessibleSearchItems(records, () => true, user), [records[0]]);
  const content = ['allowed', 'denied', undefined].map((clientId, index) => ({ tabToNavigate: 'calendar' as const, record: { id: String(index), workspaceId: 'w', clientId } }));
  assert.deepEqual(accessibleSearchItems(content, () => true, user), [content[0]]);
  assert.equal(accessibleSearchItems([{ tabToNavigate: 'calendar', record: { id: 'explicit', workspaceId: 'w' } }], () => true, user).length, 1);
});
test('masters retain all own-workspace results but never another workspace or a denied destination', () => {
  const items = [{ tabToNavigate: 'calendar' as const, record: { id: 'x', workspaceId: 'w' } }, { tabToNavigate: 'calendar' as const, record: { id: 'y', workspaceId: 'foreign' } }];
  assert.deepEqual(accessibleSearchItems(items, () => true, { ...user, role: 'master' }), [items[0]]);
  assert.deepEqual(accessibleSearchItems(items, () => false, { ...user, role: 'master' }), []);
});
test('global search integrates access filtering and KLIC icon controls retain mobile accessible names', () => {
  const source = readFileSync('src/components/SpotlightModal.tsx', 'utf8');
  assert.match(source, /accessibleSearchItems<CommandItem>/);
  assert.match(source, /canAccess, currentUser\)/);
  const klic = readFileSync('src/components/AIChatView.tsx', 'utf8');
  assert.match(klic, /aria-label="Conversas"/);
  assert.match(klic, /aria-label=\{`Histórico de memórias:/);
});
