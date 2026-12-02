// Reproducible audit allowlist. Never discovers or runs Studios tests.
const { spawnSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const project = path.resolve(__dirname, '..');
const output = mkdtempSync(path.join(tmpdir(), 'clicko-non-studios-audit-'));
const artifacts = path.resolve(process.argv[2] || path.join(project, 'artifacts/non-studios-audit'));
mkdirSync(artifacts, { recursive: true });
let sources = [
  'server/auth.test.ts', 'server/accountSecurity.test.ts', 'server/atomicJsonStore.test.ts', 'server/billing.test.ts', 'server/billing/addOns.test.ts',
  'server/governance.test.ts', 'server/approvalIsolation.test.ts', 'server/nonStudiosSecurity.test.ts', 'server/governancePersistence.test.ts',
  'server/governanceDataAccess.test.ts', 'server/profileAvatar.test.ts', 'server/serviceDiagnostics.test.ts',
  'server/production.test.ts', 'server/integrations.test.ts',
  'server/integrations/connections.test.ts', 'server/integrations/http.test.ts',
  'server/integrations/providers/connections.test.ts', 'server/radar/radar.test.ts',
  'server/klic/conversations.test.ts', 'server/klic/actions.test.ts',
  'server/klic/orchestrator.test.ts', 'server/klic/providerErrors.test.ts',
  'server/klic/providerRecovery.test.ts', 'server/klic/providerRetry.test.ts',
  'src/security/authValidation.test.ts', 'src/security/searchAccess.test.ts', 'src/utils/auditRegression.test.ts',
  'src/utils/themeBootstrap.test.ts', 'src/automations/automationModel.test.ts',
  'src/automations/journeyCatalog.test.ts', 'src/analytics/analyticsModel.test.ts',
  'src/analytics/analyticsWorkbench.test.ts', 'src/operations/brandIntelligence.test.ts',
  'src/operations/socialConnections.test.ts', 'src/operations/publicationRequest.test.ts',
  'src/components/dashboardOperationalModel.test.ts', 'src/components/dashboardHeroMotion.test.tsx', 'src/components/EnvironmentDataNotice.test.tsx',
  'src/klic/voiceFeedback.test.ts', 'src/klic/voiceConversation.test.ts',
  'src/klic/audioAnalysis.test.ts', 'src/klic/plasmaState.test.ts',
  'src/klic/plasmaVisibility.test.ts',
];
if (process.argv[3]) {
  sources = sources.filter(source => source === process.argv[3]);
  if (!sources.length) throw new Error('AUDIT_FOCUS_NOT_ALLOWLISTED');
}
// No dotenv: real credentials are deliberately unavailable to this process tree.
const env = { ...process.env, NODE_ENV: 'test', NODE_PATH: path.join(project, 'node_modules'),
  CLICKO_STUDIOS_AUTOSTART: 'false', CLICKO_DEV_AUTH_BYPASS: 'false',
  CLICKO_DEV_MODE: 'false', CLICKO_LOCAL_OWNER_MODE: 'false',
  CLICKO_NODE_OUTBOUND_ENABLED: 'false', STUDIO_NODE_OUTBOUND_ENABLED: 'false',
  KLIC_GOOGLE_TTS_ENABLED: 'false', SOCIAL_STORAGE_DRIVER: 'json',
  CLICKO_GOVERNANCE_DATA_FILE: path.join(output, 'private/governance.json'),
  CLICKO_SOCIAL_DATA_FILE: path.join(output, 'private/social.json'),
  CLICKO_KLIC_DATA_FILE: path.join(output, 'private/klic.json'),
  CLICKO_CONVERSATIONS_DIR: path.join(output, 'private/conversations'),
  CLICKO_RADAR_DATA_FILE: path.join(output, 'private/radar.json'),
};
for (const key of Object.keys(env)) if (/(?:API_KEY|CLIENT_SECRET|APP_SECRET|ACCESS_TOKEN|REFRESH_TOKEN|DATABASE_URL|TRANSACTIONAL_EMAIL|STRIPE_|BILLING_)/.test(key)) delete env[key];
writeFileSync(path.join(artifacts, 'manifest.json'), JSON.stringify({ createdAt: new Date().toISOString(), sources, output, exclusions: ['Studios', 'Image', 'Video', 'KLIC Studio briefing/production', 'real external inference/publication'] }, null, 2));
function run(args, name) {
  const result = spawnSync(process.execPath, args, { cwd: project, env, encoding: 'utf8', timeout: 300000, maxBuffer: 16 * 1024 * 1024 });
  writeFileSync(path.join(artifacts, name), (result.stdout || '') + (result.stderr || ''));
  return { exitCode: result.status, error: result.error?.message };
}
const compile = run([require.resolve('typescript/bin/tsc'), ...sources, '--target', 'ES2022', '--module', 'commonjs', '--moduleResolution', 'node', '--jsx', 'react-jsx', '--esModuleInterop', '--skipLibCheck', '--outDir', output], 'compile.log');
let result;
if (compile.exitCode === 0) result = run(['--test', '--test-concurrency=1', '--test-reporter=tap', ...sources.map(file => path.join(output, file.replace(/\.tsx?$/, '.js')))], 'tests.tap');
const tap = result ? readFileSync(path.join(artifacts, 'tests.tap'), 'utf8') : '';
const summary = { compile, result, totals: [...tap.matchAll(/^# (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms) (.*)$/gm)].map(match => [match[1], match[2]]), failures: tap.split('\n').filter(line => /^\s*not ok |^\s*error:|^\s*expected:|^\s*actual:/.test(line)), artifacts };
writeFileSync(path.join(artifacts, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
process.exitCode = compile.exitCode || result?.exitCode || 0;
