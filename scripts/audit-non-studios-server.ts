/** Isolated UI audit host. Does not import server.ts or mount/contact Studios. */
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = mkdtempSync(path.join(tmpdir(), 'clicko-non-studios-ui-'));
Object.assign(process.env, {
  NODE_ENV: 'development', CLICKO_DEV_AUTH_BYPASS: 'true',
  CLICKO_DEV_MODE: 'false', CLICKO_LOCAL_OWNER_MODE: 'false',
  CLICKO_STUDIOS_AUTOSTART: 'false', DISABLE_HMR: 'true',
  CLICKO_GOVERNANCE_DATA_FILE: path.join(root, 'governance.json'),
  CLICKO_SOCIAL_DATA_FILE: path.join(root, 'social.json'), SOCIAL_STORAGE_DRIVER: 'json',
  CLICKO_KLIC_DATA_FILE: path.join(root, 'klic.json'),
  CLICKO_CONVERSATIONS_DIR: path.join(root, 'conversations'),
  CLICKO_RADAR_DATA_FILE: path.join(root, 'radar.json'),
  AUTH_EMAIL_VERIFICATION_REQUIRED: 'false',
  KLIC_GOOGLE_TTS_ENABLED: 'false', CLICKO_NODE_OUTBOUND_ENABLED: 'false', STUDIO_NODE_OUTBOUND_ENABLED: 'false',
});
for (const key of Object.keys(process.env)) if (/(?:API_KEY|CLIENT_SECRET|APP_SECRET|ACCESS_TOKEN|REFRESH_TOKEN|DATABASE_URL|TRANSACTIONAL_EMAIL|STRIPE_|BILLING_)/.test(key)) delete process.env[key];
const { createGovernanceRouter } = await import('../server/governance');
const { createIntegrationsRouter } = await import('../server/integrations');
const { createKlicRuntime } = await import('../server/klic/router');
const { securityHeaders, requestContext } = await import('../server/production');
const app = express(); app.disable('x-powered-by'); app.use(requestContext, securityHeaders);
app.use(express.json({ limit: '10mb' }));
// Refuse excluded APIs at this host boundary, without contacting another service.
app.use(['/api/v1', '/api/development', '/api/klic/studio', '/api/klic/local-production'], (_req, res) => res.status(503).json({ code: 'AUDIT_EXCLUDED_STUDIOS', error: 'Studios excluído desta auditoria isolada.' }));
app.use('/api/governance', createGovernanceRouter());
app.use('/api/integrations', createIntegrationsRouter({ fetch: async () => { throw new Error('AUDIT_EXTERNAL_CALL_BLOCKED'); } }));
app.use('/api/klic', createKlicRuntime().router);
app.get('/api/capabilities', (_req, res) => res.json({ geminiConfigured: false, webhooksConfigured: false, analyticsConfigured: false, socialPublishingConfigured: false, socialProviders: {}, storageMode: 'json', transactionalEmailConfigured: false }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok', mode: 'isolated-non-studios-audit' }));
app.use('/api', (_req, res) => res.status(404).json({ code: 'AUDIT_ROUTE_UNAVAILABLE', error: 'Serviço não habilitado neste ambiente isolado.' }));
const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
app.use(vite.middlewares);
const server = app.listen(3036, '127.0.0.1', () => console.log('Isolated audit: http://127.0.0.1:3036/dashboard | Studios not mounted | external calls disabled'));
process.on('SIGINT', () => server.close(() => { void vite.close().then(() => process.exit()); }));
