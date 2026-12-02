import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { Router, type RequestHandler } from 'express';

export type CreditPurchase = {
  id: string; workspaceId: string; actorId: string; requestKey: string;
  sku: 'klic-credits'; credits: number; amount: number; currency: string; priceId: string;
  policy?: 'persistent_allowance';
  status: 'pending' | 'checkout_ready' | 'active' | 'expired'; createdAt: string;
  checkoutStartedAt?: string; providerSessionId?: string; checkoutUrl?: string;
  paymentIntentId?: string; activatedAt?: string; providerEventId?: string;
  lastReconciledAt?: string; providerPaymentStatus?: string;
};
export type AddOnTransport = (method: 'GET' | 'POST', path: string, body?: URLSearchParams, idempotencyKey?: string) => Promise<Record<string, unknown>>;
const error = (code: string, status = 409) => Object.assign(new Error(code), { code, status });
const positiveInteger = (value: unknown, maximum: number) => Number.isSafeInteger(Number(value)) && Number(value) > 0 && Number(value) <= maximum;

export function creditOffer(env = process.env) {
  const ready = env.CLICKO_KLIC_ADDONS_ENABLED === 'true' && env.CLICKO_KLIC_ADDON_POLICY === 'persistent_allowance' && /^price_[A-Za-z0-9_]+$/.test(env.STRIPE_PRICE_KLIC_CREDITS || '')
    && positiveInteger(env.CLICKO_KLIC_ADDON_CREDITS, 1_000_000) && positiveInteger(env.CLICKO_KLIC_ADDON_AMOUNT_MINOR, 100_000_000)
    && /^[a-z]{3}$/.test(env.CLICKO_KLIC_ADDON_CURRENCY || '') && Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);
  return ready ? { sku: 'klic-credits' as const, policy: 'persistent_allowance' as const, credits: Number(env.CLICKO_KLIC_ADDON_CREDITS), amount: Number(env.CLICKO_KLIC_ADDON_AMOUNT_MINOR), currency: env.CLICKO_KLIC_ADDON_CURRENCY!, priceId: env.STRIPE_PRICE_KLIC_CREDITS! } : null;
}

/** Exact raw bytes and ANY valid v1 signature (rotation), never parsed JSON. */
export function validStripeSignature(raw: Buffer | undefined, header: string, secret: string, now = Date.now()) {
  const values = header.split(',').map(value => value.trim().split('=', 2));
  const timestamps = values.filter(([key]) => key === 't').map(([, value]) => value);
  if (!raw || timestamps.length !== 1 || !/^\d+$/.test(timestamps[0]) || Math.abs(now / 1000 - Number(timestamps[0])) > 300) return false;
  const expected = createHmac('sha256', secret).update(timestamps[0] + '.').update(raw).digest();
  return values.some(([key, value]) => key === 'v1' && /^[a-f0-9]{64}$/i.test(value || '') && timingSafeEqual(Buffer.from(value, 'hex'), expected));
}

export function newCreditPurchase(input: unknown, workspaceId: string, actorId: string, purchases: CreditPurchase[], offer = creditOffer()): CreditPurchase {
  const body = input as Record<string, unknown> | null;
  if (!body || body.sku !== 'klic-credits' || typeof body.idempotencyKey !== 'string' || !/^[A-Za-z0-9_-]{16,100}$/.test(body.idempotencyKey)) throw error('ADDON_REQUEST_INVALID', 400);
  if (Object.keys(body).some(key => !['sku', 'idempotencyKey'].includes(key))) throw error('ADDON_REQUEST_INVALID', 400);
  const existing = purchases.find(item => item.workspaceId === workspaceId && item.requestKey === body.idempotencyKey);
  if (existing) { if (existing.actorId !== actorId) throw error('ADDON_REQUEST_CONFLICT'); return existing; }
  if (!offer) throw error('ADDON_BILLING_NOT_CONFIGURED', 503);
  if (purchases.filter(item => item.workspaceId === workspaceId && ['pending', 'checkout_ready'].includes(item.status)).length >= 5) throw error('ADDON_PENDING_LIMIT', 429);
  return { id: 'credit-purchase-' + randomUUID(), workspaceId, actorId, requestKey: body.idempotencyKey, ...offer, status: 'pending', createdAt: new Date().toISOString() };
}

export async function stripeAddOnTransport(method: 'GET' | 'POST', path: string, body?: URLSearchParams, idempotencyKey?: string) {
  if (process.env.CLICKO_DEV_MODE === 'true' || process.env.CLICKO_LOCAL_OWNER_MODE === 'true' || process.env.CLICKO_NODE_OUTBOUND_ENABLED === 'false') throw error('EXTERNAL_PAYMENT_DISABLED', 403);
  if (!process.env.STRIPE_SECRET_KEY) throw error('ADDON_BILLING_NOT_CONFIGURED', 503);
  let response: Response;
  try {
    response = await fetch('https://api.stripe.com/v1/' + path, { method, signal: AbortSignal.timeout(15_000), redirect: 'error', headers: {
      Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY,
      ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    }, ...(body ? { body } : {}) });
  } catch { throw error('ADDON_PROVIDER_UNAVAILABLE', 503); }
  const value = await response.json().catch(() => null);
  if (!response.ok || !value || typeof value !== 'object' || Array.isArray(value)) throw error('ADDON_PROVIDER_REJECTED', 502);
  return value as Record<string, unknown>;
}

export async function startCreditCheckout(purchase: CreditPurchase, origin: string, transport: AddOnTransport) {
  if (purchase.policy !== 'persistent_allowance') throw error('ADDON_COMMERCIAL_POLICY_REQUIRED');
  // Never regenerate an old idempotency key after the provider's retention window.
  if (purchase.checkoutStartedAt && Date.now() - Date.parse(purchase.checkoutStartedAt) > 23 * 3600000) throw error('ADDON_RECONCILIATION_REQUIRED');
  const price = await transport('GET', 'prices/' + encodeURIComponent(purchase.priceId));
  if (price.id !== purchase.priceId || price.active !== true || price.type !== 'one_time' || price.unit_amount !== purchase.amount || price.currency !== purchase.currency) throw error('ADDON_PRICE_MISMATCH', 422);
  const body = new URLSearchParams({ mode: 'payment', success_url: origin + '/subscription?creditCheckout=return', cancel_url: origin + '/subscription?creditCheckout=canceled',
    'line_items[0][price]': purchase.priceId, 'line_items[0][quantity]': '1',
    'metadata[clickoAddOnPurchaseId]': purchase.id, 'metadata[workspaceId]': purchase.workspaceId, 'metadata[sku]': purchase.sku });
  const session = await transport('POST', 'checkout/sessions', body, purchase.id);
  const url = typeof session.url === 'string' ? new URL(session.url) : null;
  if (typeof session.id !== 'string' || !/^cs_[A-Za-z0-9_]+$/.test(session.id) || !url || url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com' || url.username || url.password) throw error('ADDON_PROVIDER_RESPONSE_INVALID', 502);
  return { providerSessionId: session.id, checkoutUrl: url.href };
}

export function creditEvent(event: { id: string; type: string; data: { object: Record<string, any> } }, purchases: CreditPurchase[]) {
  const object = event.data.object;
  const purchase = purchases.find(item => item.id === object.metadata?.clickoAddOnPurchaseId || item.providerSessionId && item.providerSessionId === object.id);
  if (!purchase) throw error('ADDON_PURCHASE_NOT_FOUND', 404);
  if (purchase.policy !== 'persistent_allowance') throw error('ADDON_COMMERCIAL_POLICY_REQUIRED');
  if (object.metadata?.clickoAddOnPurchaseId !== purchase.id || object.metadata?.workspaceId !== purchase.workspaceId || object.metadata?.sku !== purchase.sku
      || !purchase.providerSessionId || object.id !== purchase.providerSessionId) throw error('ADDON_EVENT_MISMATCH', 422);
  if (event.type === 'checkout.session.expired') {
    if (purchase.status === 'active') throw error('ADDON_ALREADY_ACTIVE');
    return { purchase, state: 'expired' as const };
  }
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) throw error('ADDON_EVENT_UNSUPPORTED', 400);
  if (object.payment_status !== 'paid') throw error('PAYMENT_NOT_CONFIRMED');
  if (object.mode !== 'payment' || object.status !== 'complete' || object.amount_total !== purchase.amount || object.currency !== purchase.currency
    || typeof object.payment_intent !== 'string' || !/^pi_[A-Za-z0-9_]+$/.test(object.payment_intent)) throw error('ADDON_PAYMENT_INTEGRITY_INVALID', 422);
  if (purchase.status === 'expired') throw error('ADDON_PURCHASE_EXPIRED');
  if (purchases.some(item => item.id !== purchase.id && item.paymentIntentId === object.payment_intent)) throw error('ADDON_PAYMENT_ALREADY_USED');
  if (purchase.status === 'active' && purchase.paymentIntentId !== object.payment_intent) throw error('ADDON_PAYMENT_CONFLICT');
  return { purchase, state: 'active' as const, duplicate: purchase.status === 'active', paymentIntentId: object.payment_intent as string };
}

export const publicCreditPurchase = ({ requestKey: _key, priceId: _price, paymentIntentId: _payment, providerEventId: _event, ...purchase }: CreditPurchase) => purchase;

export function validCreditPurchases(value: unknown): value is CreditPurchase[] {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  return value.every(item => item && typeof item.id === 'string' && !ids.has(item.id) && ids.add(item.id) && typeof item.workspaceId === 'string' && typeof item.actorId === 'string'
    && typeof item.requestKey === 'string' && item.sku === 'klic-credits' && positiveInteger(item.credits, 1_000_000) && positiveInteger(item.amount, 100_000_000)
    && /^[a-z]{3}$/.test(item.currency) && /^price_[A-Za-z0-9_]+$/.test(item.priceId) && Number.isFinite(Date.parse(item.createdAt))
    && ['pending', 'checkout_ready', 'active', 'expired'].includes(item.status)
    && (item.status !== 'active' || typeof item.paymentIntentId === 'string' && typeof item.providerEventId === 'string'));
}

export function createCreditPurchaseRouter(options: {
  authenticate: RequestHandler; authorize: (req: any) => { workspaceId: string; actorId: string };
  purchases: CreditPurchase[]; commit: <T>(change: () => T) => T; transport?: AddOnTransport;
}) {
  const router = Router(); router.use(options.authenticate);
  const running = new Map<string, Promise<{ providerSessionId: string; checkoutUrl: string }>>();
  const transport = options.transport || stripeAddOnTransport;
  const failure = (res: any, reason: unknown) => {
    const known = reason as { code?: string; status?: number };
    const code = known.code?.startsWith('ADDON_') || known.code === 'EXTERNAL_PAYMENT_DISABLED' ? known.code : 'ADDON_STORAGE_UNAVAILABLE';
    return res.status(known.status || 503).json({ code, error: code === 'ADDON_BILLING_NOT_CONFIGURED' ? 'A compra de créditos ainda não está configurada. Nenhum pagamento ou crédito foi realizado.' : 'Não foi possível concluir a operação de créditos. Nenhum benefício foi concedido sem confirmação financeira.' });
  };
  router.get('/', (req, res) => {
    try {
      const actor = options.authorize(req); const offer = creditOffer();
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ configured: Boolean(offer), offer: offer ? { sku: offer.sku, policy: offer.policy, credits: offer.credits, amount: offer.amount, currency: offer.currency } : null,
        purchases: options.purchases.filter(item => item.workspaceId === actor.workspaceId).map(publicCreditPurchase) });
    } catch (reason) { failure(res, reason); }
  });
  router.post('/requests', (req, res) => {
    try {
      const actor = options.authorize(req);
      const purchase = options.commit(() => {
        const result = newCreditPurchase(req.body, actor.workspaceId, actor.actorId, options.purchases);
        if (!options.purchases.includes(result)) options.purchases.push(result);
        return result;
      });
      res.status(202).json({ purchase: publicCreditPurchase(purchase), granted: false });
    } catch (reason) { failure(res, reason); }
  });
  router.post('/:purchaseId/checkout', async (req, res) => {
    try {
      const actor = options.authorize(req);
      const purchase = options.purchases.find(item => item.id === req.params.purchaseId && item.workspaceId === actor.workspaceId && item.actorId === actor.actorId);
      if (!purchase) throw error('ADDON_PURCHASE_NOT_FOUND', 404);
      if (!creditOffer()) throw error('ADDON_BILLING_NOT_CONFIGURED', 503);
      if (purchase.status === 'active' || purchase.status === 'expired') throw error('ADDON_PURCHASE_CLOSED');
      if (purchase.checkoutUrl && purchase.status === 'checkout_ready') return res.json({ purchase: publicCreditPurchase(purchase), granted: false });
      options.commit(() => { purchase.checkoutStartedAt ||= new Date().toISOString(); });
      let request = running.get(purchase.id);
      if (!request) {
        request = startCreditCheckout(structuredClone(purchase), `${req.protocol}://${req.get('host')}`, transport);
        running.set(purchase.id, request);
        void request.finally(() => running.delete(purchase.id)).catch(() => {});
      }
      const result = await request;
      // The session and entitlement may have changed while the provider was running.
      const current = options.authorize(req);
      if (current.workspaceId !== actor.workspaceId || current.actorId !== actor.actorId) throw error('ADDON_CONTEXT_CHANGED', 403);
      const updated = options.commit(() => {
        const saved = options.purchases.find(item => item.id === purchase.id)!;
        if (saved.status !== 'pending' && saved.status !== 'checkout_ready') throw error('ADDON_PURCHASE_CLOSED');
        if (saved.providerSessionId && saved.providerSessionId !== result.providerSessionId) throw error('ADDON_SESSION_CONFLICT');
        Object.assign(saved, result, { status: 'checkout_ready' }); return saved;
      });
      res.json({ purchase: publicCreditPurchase(updated), granted: false });
    } catch (reason) { failure(res, reason); }
  });
  router.post('/:purchaseId/reconcile', async (req, res) => {
    try {
      const actor = options.authorize(req);
      const purchase = options.purchases.find(item => item.id === req.params.purchaseId && item.workspaceId === actor.workspaceId);
      if (!purchase?.providerSessionId) throw error('ADDON_PURCHASE_NOT_FOUND', 404);
      const session = await transport('GET', 'checkout/sessions/' + encodeURIComponent(purchase.providerSessionId));
      if (session.id !== purchase.providerSessionId || (session.metadata as any)?.clickoAddOnPurchaseId !== purchase.id) throw error('ADDON_EVENT_MISMATCH', 422);
      const current = options.authorize(req);
      if (current.workspaceId !== actor.workspaceId) throw error('ADDON_CONTEXT_CHANGED', 403);
      const updated = options.commit(() => {
        const saved = options.purchases.find(item => item.id === purchase.id)!;
        saved.lastReconciledAt = new Date().toISOString(); saved.providerPaymentStatus = String(session.payment_status || 'unknown'); return saved;
      });
      // A read from Stripe is diagnostic; activation still requires the signed event.
      res.json({ purchase: publicCreditPurchase(updated), awaitingSignedEvent: updated.status !== 'active', granted: updated.status === 'active' });
    } catch (reason) { failure(res, reason); }
  });
  return router;
}
