import React from "react";
import { apiFetch } from "../../api";
import { decisionLabel, reviewStatusLabel, type SceneReviewHistoryPage } from "./sceneReviewModel";

const seconds = (ms: number) => (ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

export function SceneReviewHistory({ root, cardId, revision, refresh }: {
  root: string; cardId: string; revision: number; refresh: number;
}) {
  const [open, setOpen] = React.useState(false);
  const [history, setHistory] = React.useState<SceneReviewHistoryPage>();
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const path = `${root}/scene-cards/${encodeURIComponent(cardId)}/reviews`;

  React.useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setHistory(undefined);
    setError("");
    void apiFetch<SceneReviewHistoryPage>(path, { signal: controller.signal })
      .then(page => { if (!controller.signal.aborted) setHistory(page); })
      .catch(() => { if (!controller.signal.aborted) setError("Não foi possível abrir o histórico."); });
    return () => controller.abort();
  }, [open, path, revision, refresh]);

  async function older() {
    if (!history?.next) return;
    setBusy(true);
    setError("");
    try {
      const page = await apiFetch<SceneReviewHistoryPage>(path + "?before=" + encodeURIComponent(history.next));
      setHistory(current => current?.next === history.next ? { items: [...current.items, ...page.items], next: page.next } : current);
    } catch {
      setError("Não foi possível carregar as revisões anteriores.");
    } finally {
      setBusy(false);
    }
  }

  return <details className="space-y-2" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer">Histórico de observações</summary>
    {error && <p role="alert">{error}</p>}
    {!history && !error && <p role="status">Carregando observações…</p>}
    {history && history.items.length > 0 && <ul className="grid gap-2">{history.items.map(item =>
      <li key={item.id} className="space-y-1 rounded border border-current/15 p-2">
        <p className="text-sm">
          {item.materialTitle} · {seconds(item.evidence.startMs)}–{seconds(item.evidence.endMs)} s
          {item.clock === "cut" ? " · MP4 do corte" : " · Tempo de origem"}
        </p>
        <p className="text-sm" title={item.evidence.checksum}>
          {new Date(item.createdAt).toLocaleString("pt-BR")} · SHA-256 {item.evidence.checksum.slice(0, 12)}
        </p>
        <p className="text-sm">{reviewStatusLabel[item.status]}</p>
        {item.decision && <p className="font-medium">{decisionLabel[item.decision]}</p>}
        {item.observation && <p className="whitespace-pre-wrap">{item.observation}</p>}
        {item.screenText.length > 0 && <ul className="text-sm">{item.screenText.map((note, index) =>
          <li key={index}>{seconds(note.startMs)}–{seconds(note.endMs)} s · {note.text}</li>,
        )}</ul>}
      </li>,
    )}</ul>}
    {history?.items.length === 0 && <p>A ficha ainda não tem observações salvas.</p>}
    {history?.next && <button type="button" disabled={busy} onClick={() => void older()}>Carregar observações anteriores</button>}
  </details>;
}
