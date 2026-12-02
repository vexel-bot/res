import React from 'react';
import { useGovernance } from '../context/GovernanceContext';
import { hasPermission } from '../security/accessControl';

type Purchase = { id: string; status: 'pending' | 'checkout_ready' | 'active' | 'expired'; credits: number; amount: number; currency: string; createdAt: string; checkoutUrl?: string };
type Catalogue = { configured: boolean; offer: { sku: string; credits: number; amount: number; currency: string } | null; purchases: Purchase[] };
const money = (amount: number, currency: string) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(amount / 100);

export function KlicCreditPurchasePanel() {
  const { activeAccount, currentUser } = useGovernance();
  if (!hasPermission(currentUser, 'subscription.manage')) return null;
  return <CreditPurchaseWorkspace key={activeAccount.workspaceId} workspaceId={activeAccount.workspaceId} />;
}

function CreditPurchaseWorkspace({ workspaceId }: { workspaceId: string }) {
  const { refresh } = useGovernance();
  const [catalogue, setCatalogue] = React.useState<Catalogue>();
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState('');
  const requestKey = React.useRef<string | undefined>(undefined);
  const mounted = React.useRef(true);
  const controller = React.useRef<AbortController | undefined>(undefined);
  async function request<T>(route = '', body?: object): Promise<T> {
    const response = await fetch('/api/governance/billing/add-ons' + route, { credentials: 'same-origin', signal: controller.current?.signal,
      method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'x-workspace-id': workspaceId }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Não foi possível carregar a compra de créditos.');
    return result;
  }
  async function load() { const active = controller.current; const result = await request<Catalogue>(); if (mounted.current && controller.current === active && !active?.signal.aborted) setCatalogue(result); }
  React.useEffect(() => {
    mounted.current = true; const active = new AbortController(); controller.current = active;
    void load().catch(reason => { if (mounted.current && !active.signal.aborted) setNotice(reason.message); });
    return () => { mounted.current = false; active.abort(); };
  }, []);
  async function act(work: () => Promise<void>) {
    if (busy) return; setBusy(true); setNotice('');
    try { await work(); if (mounted.current) await load(); }
    catch (reason) { if (mounted.current) setNotice(reason instanceof Error ? reason.message : 'Não foi possível concluir.'); }
    finally { if (mounted.current) setBusy(false); }
  }
  return <section className="cu-group" aria-labelledby="credit-purchases-title">
    <header><div><h3 id="credit-purchases-title">Créditos adicionais da KLIC</h3><p>O saldo só aumenta após a confirmação financeira no servidor.</p></div></header>
    {notice && <p role="status">{notice}</p>}
    {!catalogue ? <p>Carregando disponibilidade…</p> : <>
      {!catalogue.configured || !catalogue.offer ? <p>A compra de créditos ainda não está configurada neste ambiente. Nenhum pagamento será iniciado.</p>
        : <button type="button" disabled={busy} onClick={() => void act(async () => {
          requestKey.current ||= crypto.randomUUID();
          await request('/requests', { sku: catalogue.offer!.sku, idempotencyKey: requestKey.current });
          if (mounted.current) { requestKey.current = undefined; setNotice('Solicitação pendente registrada. Continue no checkout seguro para pagar. Nenhum crédito foi concedido.'); }
        })}>Solicitar acréscimo de {catalogue.offer.credits} à cota · {money(catalogue.offer.amount, catalogue.offer.currency)}</button>}
      {catalogue.configured && <p>A oferta configurada aumenta permanentemente a cota do plano. Não se trata de um saldo consumível avulso.</p>}
      {catalogue.purchases.length > 0 && <ul>{catalogue.purchases.map(purchase => <li key={purchase.id}>
        <span>{purchase.credits} créditos · {money(purchase.amount, purchase.currency)} · {purchase.status === 'active' ? 'Pagamento confirmado' : purchase.status === 'expired' ? 'Checkout expirado' : 'Aguardando confirmação financeira'}</span>
        {['pending', 'checkout_ready'].includes(purchase.status) && <button type="button" disabled={busy} onClick={() => void act(async () => {
          const result = await request<{ purchase: Purchase }>(`/${encodeURIComponent(purchase.id)}/checkout`, {});
          if (!mounted.current || !result.purchase.checkoutUrl) return;
          const url = new URL(result.purchase.checkoutUrl);
          if (url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com') throw new Error('O servidor não retornou um checkout seguro.');
          window.location.assign(url.href);
        })}>Continuar no checkout seguro</button>}
        {purchase.status === 'checkout_ready' && <button type="button" disabled={busy} onClick={() => void act(async () => {
          const result = await request<{ granted: boolean }>(`/${encodeURIComponent(purchase.id)}/reconcile`, {});
          if (mounted.current) setNotice(result.granted ? 'Pagamento confirmado e créditos disponíveis.' : 'Verificação concluída. Aguardando o evento financeiro assinado; o saldo não foi alterado.');
          if (result.granted) await refresh();
        })}>Verificar pagamento</button>}
      </li>)}</ul>}
    </>}
  </section>;
}
