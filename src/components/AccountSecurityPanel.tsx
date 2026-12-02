import React from 'react';
import { useGovernance } from '../context/GovernanceContext';

type SecurityState = { passwordChangeSupported: boolean; twoFactorSupported: boolean;
  sessions: Array<{ id: string; current: boolean; device: string; createdAt: string; expiresAt: string }>;
  events: Array<{ id: string; action: string; device?: string; createdAt: string }> };

export function AccountSecurityPanel() {
  const { activeAccount } = useGovernance();
  return <AccountSecurityWorkspace key={activeAccount.id} />;
}
function AccountSecurityWorkspace() {
  const [data, setData] = React.useState<SecurityState>();
  const [notice, setNotice] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmation, setConfirmation] = React.useState('');
  const active = React.useRef(false);
  const running = React.useRef(false);
  const controller = React.useRef<AbortController | undefined>(undefined);
  const api = async <T,>(route = '', body?: object): Promise<T> => {
    const response = await fetch('/api/governance/auth/security' + route, { credentials: 'same-origin', signal: controller.current?.signal, method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Não foi possível concluir a operação de segurança.'); return result;
  };
  React.useEffect(() => {
    active.current = true; const task = new AbortController(); controller.current = task;
    void api<SecurityState>().then(value => { if (!task.signal.aborted) setData(value); }).catch(reason => { if (!task.signal.aborted) setNotice(reason.message); });
    return () => { active.current = false; task.abort(); };
  }, []);
  async function action(run: () => Promise<void>) {
    if (running.current) return; running.current = true; setBusy(true); setNotice('');
    try { await run(); const result = await api<SecurityState>(); if (active.current) setData(result); }
    catch (reason) { if (active.current) setNotice(reason instanceof Error ? reason.message : 'Não foi possível concluir.'); }
    finally { running.current = false; if (active.current) setBusy(false); }
  }
  const field = 'h-10 w-full rounded-lg border border-white/[0.08] bg-transparent px-3 text-[12px] outline-none focus:border-[#FF7F50]/50';
  const button = 'rounded-lg border border-white/[0.08] px-4 py-2 text-[11px] disabled:opacity-40';
  const time = (date: string) => new Date(date).toLocaleString('pt-BR');
  const events: Record<string, string> = { 'session.created': 'Sessão iniciada', 'session.logged_out': 'Saída da conta', 'session.revoked': 'Sessão encerrada', 'sessions.others_revoked': 'Outras sessões encerradas', 'password.changed': 'Senha alterada' };
  return <div className="space-y-6" aria-busy={busy}>
    {notice && <p role="status" className="rounded-xl border border-white/[0.08] p-4 text-[12px]">{notice}</p>}
    {!data ? <p className="text-[12px]">{notice ? 'Os controles exigem uma sessão autenticada real.' : 'Carregando dados de segurança…'}</p> : <>
      <section className="rounded-xl border border-white/[0.06] p-4"><h3 className="text-[14px] font-semibold">Alteração de senha</h3><p className="mt-2 text-[12px] text-[#808080]">Confirme sua senha atual. A alteração encerra as outras sessões e renova a sessão atual.</p>
        <form className="mt-4 grid max-w-xl gap-3" onSubmit={event => { event.preventDefault(); void action(async () => {
          await api('/password', { currentPassword, newPassword, confirmation });
          if (!active.current) return;
          setCurrentPassword(''); setNewPassword(''); setConfirmation(''); setNotice('Senha alterada. As outras sessões foram encerradas.');
        }); }}>
          <label className="text-[12px]">Senha atual<input className={field} type="password" autoComplete="current-password" required maxLength={1024} value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} /></label>
          <label className="text-[12px]">Nova senha<input className={field} type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={newPassword} onChange={event => setNewPassword(event.target.value)} /></label>
          <label className="text-[12px]">Confirmar nova senha<input className={field} type="password" autoComplete="new-password" required maxLength={128} value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
          <button type="submit" className={button} disabled={busy || !data.passwordChangeSupported}>Atualizar senha</button>
        </form>
      </section>
      <section className="rounded-xl border border-white/[0.06] p-4"><h3 className="text-[14px] font-semibold">Sessões ativas</h3><p className="mt-2 text-[12px] text-[#808080]">Dispositivo identificado pelo navegador, sem localização presumida.</p>
        <button type="button" className={button + ' mt-3'} disabled={busy || data.sessions.filter(session => !session.current).length === 0} onClick={() => void action(async () => { await api('/sessions/revoke-others', {}); if (active.current) setNotice('As outras sessões foram encerradas.'); })}>Encerrar todas as outras sessões</button>
        <ul className="mt-4 space-y-3">{data.sessions.map(session => <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3 text-[12px]"><div><strong>{session.device}{session.current ? ' · Sessão atual' : ''}</strong><p className="text-[#808080]">Início: {time(session.createdAt)} · Expira: {time(session.expiresAt)}</p></div>{!session.current && <button type="button" className={button} disabled={busy} aria-label={`Encerrar sessão de ${session.device} iniciada em ${time(session.createdAt)}`} onClick={() => void action(async () => { await api(`/sessions/${encodeURIComponent(session.id)}/revoke`, {}); if (active.current) setNotice('Sessão encerrada.'); })}>Encerrar sessão</button>}</li>)}</ul>
      </section>
      <section className="rounded-xl border border-white/[0.06] p-4"><h3 className="text-[14px] font-semibold">Autenticação em dois fatores</h3><p className="mt-2 text-[12px] text-[#808080]">A autenticação 2FA ainda não foi implementada. Nenhum segundo fator é declarado ativo.</p></section>
      <section className="rounded-xl border border-white/[0.06] p-4"><h3 className="text-[14px] font-semibold">Histórico de segurança</h3><ul className="mt-4 space-y-3">{data.events.map(event => <li className="text-[12px]" key={event.id}>{events[event.action] || event.action} · {time(event.createdAt)}{event.device ? ' · ' + event.device : ''}</li>)}</ul>{data.events.length === 0 && <p className="text-[12px]">Nenhum evento de segurança registrado.</p>}</section>
    </>}
  </div>;
}
