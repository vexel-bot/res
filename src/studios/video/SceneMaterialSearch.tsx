import React from "react";
import { apiFetch, apiFetchBlob } from "../../api";
import type { SceneEvidence } from "./VideoSceneCards";

export const editorialRoles = {
  contexto: "Contexto",
  acao: "Ação",
  comparacao: "Comparação",
  consequencia: "Consequência",
  revelacao: "Revelação",
  retorno: "Retorno",
};
export type EditorialRole = keyof typeof editorialRoles;

type Access = "linked" | "attach" | "reference" | "review_required" | "usage_required";
export type SceneMaterial = {
  assetId: string;
  checksum: string;
  title: string;
  description: string;
  editorialFunction: string;
  matchedTerms: string[];
  evidenceSource: "scene_card" | "catalog";
  sourceTitle: string | null;
  access: Access;
  provenance: string | null;
  window: SceneEvidence | null;
  evidenceClock?: "source" | "cut" | null;
};

const accessLabel: Record<Access, string> = {
  linked: "Vinculado ao projeto",
  attach: "Disponível para vínculo",
  reference: "Somente referência",
  review_required: "Revisão visual pendente",
  usage_required: "Uso ainda não confirmado para este projeto",
};
const time = (ms: number) => (ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

export function SceneMaterialSearch({ root, cardId, proposal, role, disabled, onUse, onExternalReference }: {
  root: string;
  cardId: string;
  proposal: string;
  role: EditorialRole | null;
  disabled: boolean;
  onUse: (material: SceneMaterial) => void;
  onExternalReference: () => void;
}) {
  const [query, setQuery] = React.useState<string>();
  const [scope, setScope] = React.useState("workspace");
  const [results, setResults] = React.useState<{ signature: string; items: SceneMaterial[] }>();
  const [preview, setPreview] = React.useState<SceneMaterial>();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const terms = query ?? proposal;
  const signature = JSON.stringify([terms, scope, role]);
  const current = results?.signature === signature ? results.items : undefined;

  async function search() {
    setBusy(true);
    setError("");
    setPreview(undefined);
    const params = new URLSearchParams({ q: terms.trim(), scope, exclude_card: cardId });
    if (role) params.set("role", role);
    try {
      const response = await apiFetch<{ items: SceneMaterial[] }>(root + "/scene-materials?" + params);
      setResults({ signature, items: response.items });
    } catch {
      setResults(undefined);
      setError("Não foi possível consultar o acervo.");
    } finally {
      setBusy(false);
    }
  }

  return <details className="space-y-2 rounded border border-current/20 p-3">
    <summary className="cursor-pointer font-medium">Busca por função editorial</summary>
    <label className="grid gap-1">Termos da busca
      <input value={terms} maxLength={1000} disabled={busy || disabled} onChange={event => setQuery(event.target.value)} />
    </label>
    <div className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1">Onde buscar
        <select aria-label="Onde buscar" value={scope} disabled={busy || disabled} onChange={event => setScope(event.target.value)}>
          <option value="workspace">Acervo do espaço de trabalho</option>
          <option value="project">Vídeos deste projeto</option>
        </select>
      </label>
      <button type="button" className="underline" disabled={busy || disabled || query === undefined}
        onClick={() => setQuery(undefined)}>Usar texto da ficha</button>
      <button type="button" disabled={busy || disabled} onClick={() => void search()}>
        {busy ? "Buscando…" : "Buscar materiais"}
      </button>
    </div>
    {error && <p role="alert">{error}</p>}
    {current && <p role="status">{current.length ? `${current.length} materiais encontrados.`
      : "Nenhum material corresponde à busca. Revise os termos ou registre o material que falta."}</p>}
    {current?.length === 0 && <button type="button" className="underline" disabled={disabled}
      onClick={onExternalReference}>Cadastrar referência externa</button>}
    {current && current.length > 0 && <ul className="grid gap-2">{current.map((item, index) =>
      <li key={index} className="rounded border border-current/15 p-2">
        <strong>{item.title}</strong>
        <p className="text-sm">{item.evidenceSource === "scene_card" && item.sourceTitle
          ? `Ficha de cena · ${item.sourceTitle}` : "Metadados do acervo"}
          {item.window && ` · ${time(item.window.startMs)}–${time(item.window.endMs)} s`}
          { ` · ${accessLabel[item.access]}`}</p>
        {item.editorialFunction && <p>{item.editorialFunction}</p>}
        {item.description && <p>{item.description}</p>}
        {item.matchedTerms.length > 0 && <p className="text-sm">Termos encontrados · {item.matchedTerms.join(", ")}</p>}
        {item.provenance && <p className="break-all text-sm">Origem · {item.provenance}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="underline" onClick={() => setPreview(preview === item ? undefined : item)}>
            {preview === item ? "Fechar prévia" : "Ver original"}
          </button>
          {(item.access === "linked" || item.access === "attach") && <button type="button" className="underline"
            disabled={disabled} onClick={() => onUse(item)}>
            {item.access === "attach" ? "Selecionar para vincular" : "Usar na ficha"}
          </button>}
        </div>
        {preview === item && <MaterialPreview item={item} />}
      </li>,
    )}</ul>}
  </details>;
}

function MaterialPreview({ item }: { item: SceneMaterial }) {
  const [source, setSource] = React.useState("");
  const [error, setError] = React.useState("");
  React.useEffect(() => {
    const controller = new AbortController();
    let url = "";
    void apiFetchBlob(`/api/v1/assets/${encodeURIComponent(item.assetId)}/content`, controller.signal)
      .then(blob => {
        if (!controller.signal.aborted) { url = URL.createObjectURL(blob); setSource(url); }
      })
      .catch(() => { if (!controller.signal.aborted) setError("Não foi possível abrir o original."); });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [item.assetId]);
  if (error) return <p role="alert">{error}</p>;
  if (!source) return <p role="status">Carregando o original…</p>;
  return <video aria-label={`Prévia de ${item.title}`} controls playsInline preload="metadata" src={source}
    className="mt-2 max-h-56 rounded" onError={() => setError("O navegador não conseguiu reproduzir o original.")}
    onLoadedMetadata={event => { if (item.window) event.currentTarget.currentTime = item.window.startMs / 1000; }} />;
}
