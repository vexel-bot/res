import { creditOffer } from './billing/addOns';
import { klicProviderConfig } from './klic/providerConfig';

/** Configuration preflight, never a claim of consent, quota or provider health. */
export function serviceDiagnostics(env = process.env) {
  const klic = klicProviderConfig(env);
  const present = (key: string) => Boolean(env[key]?.trim());
  const origin = env.PUBLIC_APP_URL || env.APP_URL;
  const outboundDisabled = env.CLICKO_DEV_MODE === 'true' || env.CLICKO_LOCAL_OWNER_MODE === 'true' || env.CLICKO_NODE_OUTBOUND_ENABLED === 'false';
  const oauth: Array<[string, string, string, string]> = [
    ['Meta', 'META_APP_ID', 'META_APP_SECRET', 'META_REDIRECT_URI'], ['Google/YouTube', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'],
    ['X', 'X_CLIENT_ID', 'X_CLIENT_SECRET', 'X_REDIRECT_URI'], ['TikTok', 'TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET', 'TIKTOK_REDIRECT_URI'],
    ['LinkedIn', 'LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET', 'LINKEDIN_REDIRECT_URI'], ['Threads', 'THREADS_APP_ID', 'THREADS_APP_SECRET', 'THREADS_REDIRECT_URI'],
    ['Pinterest', 'PINTEREST_APP_ID', 'PINTEREST_APP_SECRET', 'PINTEREST_REDIRECT_URI'],
  ];
  const entries = oauth.map(([name, ...keys]) => {
    const missing = keys.filter(key => !present(key));
    if (!present('SOCIAL_TOKEN_ENCRYPTION_KEY')) missing.push('SOCIAL_TOKEN_ENCRYPTION_KEY');
    let callbackValid = false;
    try { const url = new URL(env[keys[2]] || ''); callbackValid = url.pathname === '/api/integrations/oauth/callback' && !url.search && !url.hash && !url.username && !url.password && ['http:', 'https:'].includes(url.protocol) && (!origin || url.origin === new URL(origin).origin); if (name === 'TikTok' && url.protocol !== 'https:') callbackValid = false; } catch { /* Invalid callbacks fail closed. */ }
    return { name, configured: missing.length === 0 && callbackValid, outboundDisabled, missing, configurationIssue: missing.length ? 'missing_configuration' : !callbackValid ? 'callback_requires_review' : null, liveValidation: 'not_performed', requires: 'Aplicativo oficial, permissões aprovadas e consentimento real do titular.' };
  });
  const configuration = (name: string, keys: string[], requires: string) => ({ name, configured: keys.every(present), missing: keys.filter(key => !present(key)), outboundDisabled, configurationIssue: keys.every(present) ? null : 'missing_configuration', liveValidation: 'not_performed', requires });
  return { checkedAt: new Date().toISOString(), verification: 'configuration_only', services: [
    ...entries,
    { ...configuration('Gemini', klic.mode === 'vertex' ? ['GOOGLE_CLOUD_PROJECT'] : ['GEMINI_API_KEY'], 'Credencial válida, modelo disponível, quota, autorização explícita de inferência e orçamento.'), configured: klic.configured, providerMode: klic.mode, model: klic.model },
    configuration('Google TTS', ['GOOGLE_APPLICATION_CREDENTIALS'], 'Credencial privada válida, API habilitada e autorização de uso de voz; presença do caminho não valida o arquivo.'),
    configuration('E-mail transacional', ['TRANSACTIONAL_EMAIL_API_KEY'], 'Transporte implementado, domínio remetente validado e autorização para envio. A chave sozinha não comprova entrega.'),
    configuration('Stripe', ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'], 'Webhook assinado e configuração de produtos; nenhuma cobrança é feita pelo diagnóstico.'),
    { name: 'Compra de créditos KLIC', configured: Boolean(creditOffer(env)), missing: ['CLICKO_KLIC_ADDONS_ENABLED','CLICKO_KLIC_ADDON_POLICY','STRIPE_PRICE_KLIC_CREDITS','CLICKO_KLIC_ADDON_CREDITS','CLICKO_KLIC_ADDON_AMOUNT_MINOR','CLICKO_KLIC_ADDON_CURRENCY'].filter(key => !present(key) || key === 'CLICKO_KLIC_ADDONS_ENABLED' && env[key] !== 'true'), outboundDisabled, liveValidation: 'not_performed', requires: 'Política comercial aprovada e preço Stripe de pagamento único conferido com valor, moeda e créditos configurados no servidor.' },
    { ...configuration('PostgreSQL social', ['SOCIAL_DATABASE_URL', 'SOCIAL_DATABASE_SSL'], 'Conexão TLS e migrações homologadas; não é feito acesso a dados reais neste diagnóstico.'), configured: env.SOCIAL_STORAGE_DRIVER === 'postgres' && present('SOCIAL_DATABASE_URL') && present('SOCIAL_DATABASE_SSL') && env.SOCIAL_DATABASE_SSL !== 'disable' },
  ] };
}
