import assert from 'node:assert/strict';
import test from 'node:test';
import { SocialIntegrationError } from './errors';
import { providerJson } from './http';

test('non-object provider errors retain public HTTP classification without payload leaks', async () => {
  for (const body of ['null', '"PRIVATE"', '42', 'false', '[]', '<html>SECRET</html>']) {
    for (const [status, code] of [[401, 'SOCIAL_AUTHORIZATION_REVOKED'], [403, 'SOCIAL_PERMISSION_INSUFFICIENT'],
      [422, 'SOCIAL_CONTENT_REJECTED'], [503, 'SOCIAL_PROVIDER_UNAVAILABLE']] as const) {
      let requests = 0;
      const fetcher = (async () => { requests++; return new Response(body, { status }); }) as typeof fetch;
      await assert.rejects(providerJson(fetcher, 'https://provider.example/test', { method: 'POST' }), error => {
        assert.ok(error instanceof SocialIntegrationError);
        assert.equal(error.code, code);
        assert.doesNotMatch(error.publicMessage, /SECRET|PRIVATE/);
        return true;
      });
      assert.equal(requests, 1, 'writes must not be retried');
    }
  }
});

test('successful provider arrays, objects and null are returned without rewriting their shape', async () => {
  for (const body of [[{ id: 'account-1' }], { data: [] }, null]) {
    const fetcher = (async () => new Response(JSON.stringify(body))) as typeof fetch;
    assert.deepEqual(await providerJson(fetcher, 'https://provider.example/test'), body);
  }
});

test('null transient read errors retain the existing bounded retry policy', async () => {
  let requests = 0;
  const fetcher = (async () => ++requests < 3
    ? new Response('null', { status: 503, headers: { 'retry-after': '0' } })
    : new Response('{"ok":true}')) as typeof fetch;
  assert.deepEqual(await providerJson(fetcher, 'https://provider.example/test'), { ok: true });
  assert.equal(requests, 3);
});

test('TikTok success envelopes are accepted only on TikTok and HTTP failures are never masked', async () => {
  const success = { data: { user: { open_id: 'fixture' } }, error: { code: 'ok', message: '', log_id: 'fixture' } };
  assert.deepEqual(await providerJson((async () => new Response(JSON.stringify(success))) as typeof fetch, 'https://open.tiktokapis.com/v2/user/info/'), success);
  for (const [url, status] of [['https://provider.example', 200], ['https://open.tiktokapis.com/v2/user/info/', 401]] as const) {
    await assert.rejects(providerJson((async () => new Response(JSON.stringify(success), { status })) as typeof fetch, url));
  }
});

test('scope and expired token codes retain actionable classifications without private provider payloads', async () => {
  for (const [providerCode, status, code] of [
    ['scope_not_authorized', 401, 'SOCIAL_PERMISSION_INSUFFICIENT'],
    ['scope_permission_missed', 400, 'SOCIAL_PERMISSION_INSUFFICIENT'],
    ['access_token_invalid', 401, 'SOCIAL_AUTHORIZATION_REVOKED'],
    [190, 400, 'SOCIAL_AUTHORIZATION_REVOKED'],
  ] as const) {
    await assert.rejects(providerJson((async () => new Response(JSON.stringify({ error: { code: providerCode, message: 'PRIVATE TOKEN' } }), { status })) as typeof fetch, 'https://provider.example'), error => {
      assert.ok(error instanceof SocialIntegrationError);
      assert.equal(error.code, code);
      assert.doesNotMatch(error.publicMessage, /PRIVATE TOKEN/);
      return true;
    });
  }
});

test('one-time OAuth exchanges using GET can explicitly disable transient retries', async () => {
  let calls = 0;
  await assert.rejects(providerJson((async () => { calls++; return new Response('{}', { status: 503 }); }) as typeof fetch,
    'https://graph.facebook.com/oauth/access_token', { retryTransient: false }));
  assert.equal(calls, 1);
});
