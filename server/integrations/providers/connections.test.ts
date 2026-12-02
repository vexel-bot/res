import test from 'node:test';
import assert from 'node:assert/strict';
import { facebookProvider, instagramProvider } from './meta';
import { youtubeProvider } from './youtube';
import { pinterestProvider } from './pinterest';
import { tiktokProvider } from './tiktok';
import { paginatedItems } from './shared';
import { emptyCapabilities, type StoredSocialConnection } from '../types';

const json = (body: unknown) => new Response(JSON.stringify(body));
const credentials = { clientId: 'fixture', clientSecret: 'fixture', redirectUri: 'http://localhost/api/integrations/oauth/callback' };
const token = { accessToken: 'fixture-token', scopes: ['user.info.basic'] };

test('TikTok requests username only when the user actually granted the profile scope', async () => {
  for (const profile of [false, true]) {
    const fetcher = (async (input: string | URL | Request) => {
      assert.equal(new URL(String(input)).searchParams.get('fields')!.split(',').includes('username'), profile);
      return json({ data: { user: { open_id: 'fixture', display_name: 'Fixture' } }, error: { code: 'ok' } });
    }) as typeof fetch;
    const accounts = await tiktokProvider.accounts({ credentials, fetch: fetcher, signal: AbortSignal.timeout(1000) },
      { ...token, scopes: profile ? [...token.scopes, 'user.info.profile'] : token.scopes });
    assert.equal(accounts[0].id, 'fixture');
  }
});

test('Meta discovers later pages, tolerates empty intermediate pages, and never follows arbitrary next URLs', async () => {
  for (const provider of [facebookProvider, instagramProvider]) {
    let calls = 0;
    const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
      calls++;
      const url = new URL(String(input));
      assert.equal(url.hostname, 'graph.facebook.com');
      assert.ok(url.pathname.endsWith('/me/accounts'));
      assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer fixture-token');
      const cursor = url.searchParams.get('after');
      const page = (id: string) => ({ id, name: id, access_token: `page-${id}`, instagram_business_account: { id: `ig-${id}`, username: id } });
      if (!cursor) return json({ data: [page('first')], paging: { next: 'https://untrusted.example/steal', cursors: { after: 'page2' } } });
      if (cursor === 'page2') return json({ data: [], paging: { next: 'https://untrusted.example/steal', cursors: { after: 'page3' } } });
      assert.equal(cursor, 'page3');
      return json({ data: [page('first'), page('last')] });
    }) as typeof fetch;
    const accounts = await provider.accounts({ credentials, fetch: fetcher, signal: AbortSignal.timeout(1000) }, token);
    assert.equal(calls, 3);
    assert.deepEqual(accounts.map(item => item.id), provider.id === 'facebook' ? ['first', 'last'] : ['ig-first', 'ig-last']);
  }
});

test('YouTube channels and Pinterest boards consume their pagination cursors without losing later resources', async () => {
  const fetcher = (async (input: string | URL | Request) => {
    const url = new URL(String(input));
    if (url.hostname === 'www.googleapis.com') {
      const next = url.searchParams.get('pageToken');
      return json({ items: [{ id: next ? 'channel-2' : 'channel-1', snippet: { title: 'Fixture' } }], ...(!next ? { nextPageToken: 'next' } : {}) });
    }
    assert.equal(url.hostname, 'api.pinterest.com');
    const next = url.searchParams.get('bookmark');
    return json({ items: [{ id: next ? 'board-2' : 'board-1', name: 'Fixture' }], bookmark: next ? null : 'next' });
  }) as typeof fetch;
  const context = { credentials, fetch: fetcher, signal: AbortSignal.timeout(1000) };
  assert.deepEqual((await youtubeProvider.accounts(context, token)).map(item => item.id), ['channel-1', 'channel-2']);
  const account: StoredSocialConnection = { id: 'fixture', provider: 'pinterest', providerAccountId: 'fixture', ownerType: 'workspace', ownerId: 'fixture', displayName: 'Fixture', accessTokenEncrypted: 'fixture', scopes: [], status: 'connected', capabilities: emptyCapabilities(), providerMetadata: {}, createdAt: '', updatedAt: '' };
  assert.deepEqual((await pinterestProvider.resources!(context, token, account)).map(item => item.id), ['board-1', 'board-2']);
});

test('pagination fails closed on cursor loops, missing Meta cursors and excessive page counts', async () => {
  for (const looping of [true, false]) {
    let calls = 0;
    const fetcher = (async () => json({ items: [], next: looping ? 'same' : String(++calls) })) as typeof fetch;
    await assert.rejects(paginatedItems<unknown, { items: unknown[]; next: string }>(fetcher, 'https://provider.example/list', {}, 'cursor', page => page), /SOCIAL_PAGINATION_INCOMPLETE/);
    if (!looping) assert.equal(calls, 25);
  }
  await assert.rejects(facebookProvider.accounts({ credentials, signal: AbortSignal.timeout(1000), fetch: (async () => json({ data: [], paging: { next: 'https://untrusted.example' } })) as typeof fetch }, token), /SOCIAL_PAGINATION_INCOMPLETE/);
});
