import React from "react";
import { apiFetch } from "../../api";
import { ReferenceOrigin, usageLabels, webUrl, type SceneExternalReference } from "./SceneExternalReferences";
import { editorialRoles, type EditorialRole } from "./SceneMaterialSearch";

type Candidate = Omit<SceneExternalReference, "id"> & { kind: "image" | "video"; description: string; matchedTerms: string[] };
type SearchResult = { items: Candidate[]; terms: string[] };

export function SceneReferenceSearch({ root, gap, role, references, onAdd }: {
  root: string;
  gap: string;
  role: EditorialRole | null;
  references: SceneExternalReference[];
  onAdd: (item: SceneExternalReference) => void;
}) {
  const [terms, setTerms] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [result, setResult] = React.useState<SearchResult>();

  async function search() {
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      setResult(await apiFetch<SearchResult>(root + "/scene-reference-search", {
        method: "POST", body: JSON.stringify({ gap, role, terms: terms.trim() || null }),
      }));
    } catch (cause) {
      setError(cause instanceof Error && cause.message === "scene_reference_search_terms_required"
        ? "Informe termos com o objeto ou a ação a pesquisar."
        : "O Wikimedia Commons está indisponível. Tente novamente ou cadastre o link manualmente.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="mt-2 grid gap-2 rounded border border-current/20 p-2">
    <p className="text-sm">Busca no Wikimedia Commons{role && ` · ${editorialRoles[role]}`}. O catálogo recebe os termos da busca.</p>
    <label className="grid gap-1">Termos da busca externa
      <input maxLength={160} placeholder="Usar os termos do material que falta" value={terms} disabled={busy}
        onChange={event => { setTerms(event.target.value); setResult(undefined); setError(""); }} />
    </label>
    <button type="button" className="w-fit" disabled={busy || !gap.trim()} onClick={() => void search()}>
      {busy ? "Buscando referências…" : "Buscar referências externas"}
    </button>
    {!gap.trim() && <p className="text-sm">Descreva o material que falta para buscar referências.</p>}
    {error && <p role="alert">{error}</p>}
    {result && <p role="status">{result.items.length ? `${result.items.length} sugestões para ${result.terms.join(", ")}.`
      : "Nenhuma referência encontrada. Experimente outros termos ou adicione um link manualmente."}</p>}
    {result && result.items.length > 0 && <ul aria-label="Resultados da busca externa" className="grid gap-2">{result.items.map(item => {
      const href = webUrl(item.url);
      const saved = references.some(reference => webUrl(reference.url) === href);
      const { kind, description, matchedTerms, ...reference } = item;
      return <li key={item.url} className="rounded border border-current/20 p-2">
        {href ? <a href={href} className="underline" target="_blank" rel="noopener noreferrer">{item.title}</a> : item.title}
        <p className="text-sm">{kind === "video" ? "Vídeo" : "Imagem"} · {usageLabels[item.usage]}</p>
        <ReferenceOrigin origin={item.origin} />
        {description && <p className="text-sm">{description}</p>}
        {matchedTerms.length > 0 && <p className="text-sm">Termos encontrados · {matchedTerms.join(", ")}</p>}
        <button type="button" className="underline" disabled={!href || saved || references.length >= 12}
          onClick={() => onAdd({ ...reference, id: crypto.randomUUID() })}>
          {saved ? "Adicionada à ficha" : "Adicionar resultado à ficha"}
        </button>
      </li>;
    })}</ul>}
  </div>;
}
