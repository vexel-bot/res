import React from "react";
import { apiFetch } from "../../api";
import type { StudioDocumentRecord } from "../../api/productApi";

export type ScriptExcerpt = { id: string; title: string; text: string; version: number };
const newExcerpt = (): Omit<ScriptExcerpt, "version"> => ({ id: crypto.randomUUID(), title: "", text: "" });

export function SceneScriptEditor({ root, excerpts, revision, disabled, onSaved }: {
  root: string;
  excerpts: ScriptExcerpt[];
  revision: number;
  disabled: boolean;
  onSaved: (document: StudioDocumentRecord) => void;
}) {
  const [draft, setDraft] = React.useState(newExcerpt);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [error, setError] = React.useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await apiFetch<StudioDocumentRecord>(root + "/scene-script", {
        method: "PUT", body: JSON.stringify({ expectedRevision: revision, excerpt: draft }),
      });
      onSaved(result);
      setMessage("Trecho de roteiro salvo.");
    } catch (cause) {
      setError(cause instanceof Error && cause.message === "studio_document_conflict"
        ? "O projeto mudou. Reabra a versão mais recente antes de salvar o trecho."
        : "Não foi possível salvar o trecho.");
    } finally {
      setBusy(false);
    }
  }

  return <details className="space-y-3 rounded border border-current/20 p-3">
    <summary className="cursor-pointer font-medium">Trechos de roteiro</summary>
    {excerpts.length > 0 && <ul className="grid gap-1">{excerpts.map(({ id, title, text, version }) =>
      <li key={id}>
        <button type="button" className="underline" disabled={disabled || busy} onClick={() => {
          setDraft({ id, title, text });
          setError("");
          setMessage("");
        }}>Editar trecho · {title} · v{version}</button>
      </li>,
    )}</ul>}
    <form onSubmit={event => void save(event)}>
      <fieldset className="grid max-w-2xl gap-2" disabled={busy || disabled}>
        <label className="grid gap-1">Título do trecho de roteiro
          <input value={draft.title} maxLength={120} onChange={e => setDraft({ ...draft, title: e.target.value })} />
        </label>
        <label className="grid gap-1">Texto do trecho de roteiro
          <textarea rows={3} value={draft.text} maxLength={4000} onChange={e => setDraft({ ...draft, text: e.target.value })} />
        </label>
        <div className="flex gap-3">
          <button type="submit" disabled={!draft.title.trim() || !draft.text.trim()}>Salvar trecho de roteiro</button>
          <button type="button" onClick={() => { setDraft(newExcerpt()); setError(""); setMessage(""); }}>Novo trecho</button>
        </div>
      </fieldset>
    </form>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
  </details>;
}
