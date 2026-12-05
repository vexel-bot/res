import React from "react";
import { accessLabel, editorialRoles, MaterialPreview, type EditorialRole, type MaterialAccess } from "./SceneMaterialSearch";
import type { SceneEvidence } from "./VideoSceneCards";
import { reviewSeconds, sameEvidence } from "./sceneReviewModel";

export type SceneAlternative = {
  id: string;
  evidence: SceneEvidence;
  clock: "source" | "cut";
  title: string;
  role?: EditorialRole | null;
  provenance?: string | null;
  shows: string;
  missing: string;
  access?: MaterialAccess;
};

export function validAlternative(evidence: SceneEvidence) {
  return evidence.startMs >= 0 && evidence.endMs > evidence.startMs && evidence.endMs - evidence.startMs <= 30_000;
}

export function SceneMaterialComparison({ items, evidence, clock, access, onChange, onUse, onAddShot }: {
  items: SceneAlternative[];
  evidence?: SceneEvidence;
  clock?: SceneAlternative["clock"];
  access?: Record<string, MaterialAccess>;
  onChange?: (items: SceneAlternative[]) => void;
  onUse?: (item: SceneAlternative, access: MaterialAccess) => void;
  onAddShot?: (item: SceneAlternative) => void;
}) {
  const [previews, setPreviews] = React.useState<string[]>([]);

  return <details className="space-y-2 rounded border border-current/20 p-2" open={onChange ? true : undefined}>
    <summary className="cursor-pointer">Comparação de materiais ({items.length})</summary>
    <ul aria-label="Alternativas da cena" className="grid gap-2 lg:grid-cols-2">{items.map(item => {
      const status = access?.[item.id] ?? item.access;
      const valid = validAlternative(item.evidence);
      const selected = !!evidence && sameEvidence(evidence, item.evidence) && (clock ?? "source") === item.clock;
      function update(changes: Partial<SceneAlternative>) {
        onChange?.(items.map(entry => entry.id === item.id ? { ...item, ...changes } : entry));
      }
      return <li key={item.id} className="grid content-start gap-2 rounded border border-current/15 p-2">
        <div>
          <strong>{item.title}</strong>
          <p className="text-sm">{reviewSeconds(item.evidence.startMs)}–{reviewSeconds(item.evidence.endMs)} s
            {item.clock === "cut" ? " · MP4 do corte" : " · Tempo de origem"}
            {` · ${selected ? "Trecho escolhido" : "Alternativa"}`}</p>
          <p className="text-sm">{status ? accessLabel[status] : "Conferindo disponibilidade…"}</p>
          {item.provenance && <p className="break-all text-sm">Origem · {item.provenance}</p>}
        </div>
        {onChange ? <>
          <div className="flex flex-wrap gap-2">
            <label className="grid gap-1">Início da alternativa (s)
              <input type="number" min="0" step="0.001" className="w-28" value={item.evidence.startMs / 1000}
                onChange={event => update({ evidence: { ...item.evidence, startMs: Math.round(Number(event.target.value) * 1000) } })} />
            </label>
            <label className="grid gap-1">Fim da alternativa (s)
              <input type="number" min="0.001" step="0.001" className="w-28" value={item.evidence.endMs / 1000}
                onChange={event => update({ evidence: { ...item.evidence, endMs: Math.round(Number(event.target.value) * 1000) } })} />
            </label>
            <label className="grid gap-1">Função da alternativa
              <select aria-label="Função da alternativa" value={item.role ?? ""}
                onChange={event => update({ role: (event.target.value as EditorialRole) || null })}>
                <option value="">A definir</option>
                {Object.entries(editorialRoles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="grid gap-1">Relógio da alternativa
              <select aria-label="Relógio da alternativa" value={item.clock}
                onChange={event => update({ clock: event.target.value as SceneAlternative["clock"] })}>
                <option value="source">Material de origem</option>
                <option value="cut">MP4 do corte existente</option>
              </select>
            </label>
          </div>
          <label className="grid gap-1">O que este trecho mostra?
            <textarea maxLength={500} rows={2} value={item.shows} onChange={event => update({ shows: event.target.value })} />
          </label>
          <label className="grid gap-1">O que ainda falta provar?
            <textarea maxLength={500} rows={2} value={item.missing} onChange={event => update({ missing: event.target.value })} />
          </label>
        </> : <div className="space-y-1 text-sm">
          {item.role && <p>{editorialRoles[item.role]}</p>}
          {item.shows && <p>Mostra · {item.shows}</p>}
          {item.missing && <p>Falta provar · {item.missing}</p>}
        </div>}
        <div className="flex flex-wrap gap-2">
          {status && !["changed", "unavailable"].includes(status) && valid && <button type="button" className="underline"
            onClick={() => setPreviews(current => current.includes(item.id) ? current.filter(id => id !== item.id) : [...current, item.id])}>
            {previews.includes(item.id) ? "Fechar prévia" : "Ver trecho da comparação"}
          </button>}
          {onUse && !selected && valid && (status === "linked" || status === "attach") && <button type="button" className="underline"
            onClick={() => onUse(item, status)}>Escolher este trecho</button>}
          {onAddShot && valid && (status === "linked" || status === "attach") && <button type="button" className="underline"
            onClick={() => onAddShot(item)}>Adicionar como plano</button>}
          {onChange && <button type="button" className="underline" onClick={() => onChange(items.filter(entry => entry.id !== item.id))}>
            Remover da comparação
          </button>}
        </div>
        {!valid && <p role="status" className="text-sm">Defina um intervalo de até 30 segundos.</p>}
        {status && !["changed", "unavailable"].includes(status) && valid && previews.includes(item.id) && <MaterialPreview bounded
          key={`${item.evidence.startMs}:${item.evidence.endMs}`}
          item={{ assetId: item.evidence.assetId, title: item.title, window: item.evidence }} />}
      </li>;
    })}</ul>
  </details>;
}
