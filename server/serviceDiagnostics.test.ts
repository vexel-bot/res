import test from 'node:test';
import assert from 'node:assert/strict';
import { serviceDiagnostics } from './serviceDiagnostics';

test('service preflight names missing settings without claiming live health or exposing values', () => {
  const data = serviceDiagnostics({ GEMINI_API_KEY: 'private-fixture-secret', STRIPE_SECRET_KEY: 'another-private-secret', CLICKO_NODE_OUTBOUND_ENABLED: 'false' });
  assert.equal(data.verification, 'configuration_only');
  assert.ok(data.services.every(item => item.liveValidation === 'not_performed'));
  assert.ok(data.services.every(item => item.outboundDisabled));
  assert.doesNotMatch(JSON.stringify(data), /private-fixture-secret|another-private-secret/);
  assert.ok(data.services.find(item => item.name === 'Meta')!.missing.includes('META_APP_ID'));
});
test('OAuth callbacks and PostgreSQL are not configured merely because a key or URL exists', () => {
  const data = serviceDiagnostics({ META_APP_ID: 'fixture', META_APP_SECRET: 'fixture', META_REDIRECT_URI: 'https://wrong.example/api/integrations/oauth/callback', PUBLIC_APP_URL: 'https://clicko.example', SOCIAL_TOKEN_ENCRYPTION_KEY: 'fixture', SOCIAL_DATABASE_URL: 'postgres://fixture', SOCIAL_STORAGE_DRIVER: 'json' });
  assert.equal(data.services.find(item => item.name === 'Meta')!.configured, false);
  assert.equal(data.services.find(item => item.name === 'PostgreSQL social')!.configured, false);
});
