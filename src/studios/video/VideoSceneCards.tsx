import React from "react";
import { apiFetch } from "../../api";
import type { StudioDocumentRecord } from "../../api/productApi";
import {
  referenceError, SceneExternalReferenceFields, SceneExternalReferenceList, type ReferenceIntakeReceipt, type SceneExternalReference,
} from "./SceneExternalReferences";
import { editorialRoles, SceneMaterialSearch, type EditorialRole, type MaterialAccess, type SceneMaterial } from "./SceneMaterialSearch";
import { SceneMaterialComparison, validAlternative, type SceneAlternative } from "./SceneMaterialComparison";
import { SceneCoverage, type SceneShot } from "./SceneCoverage";
import { SceneScriptEditor, type ScriptExcerpt } from "./SceneScriptEditor";
import { SceneReviewHistory } from "./SceneReviewHistory";
import { SceneReferenceSearch } from "./SceneReferenceSearch";
import { sameEvidence, reviewStatusLabel, type ReviewStatus, type SceneReviewContext } from "./sceneReviewModel";

export type SceneEvidence = {
  assetId: string;
  startMs: number;
  endMs: number;
  checksum: string;
};

type SceneCard = {
  id: string;
  title: string;
  discovery: string;
  visualProof: string;
  direction: string;
  editorialRole?: EditorialRole | null;
  materialGap?: string;
  visualAnchor?: string;
  alternatives?: SceneAlternative[];
  shots?: SceneShot[];
  externalReferences?: SceneExternalReference[];
  script?: ScriptExcerpt | null;
  evidenceClock?: "source" | "cut";
  evidence: SceneEvidence | null;
};

type FrameRange = { clipIndex: number; startFrame: number; endFrame: number; sourceStartFrame: number; sourceEndFrame: number };
type SceneLocation = { status: "no_evidence" | "no_plan" | "no_match" | "stale_media" | "stale_plan" }
  | { status: "cut"; startMs: number; endMs: number }
  | { status: "mapped"; fps: number; occurrences: (FrameRange & { overlaps: FrameRange[] })[] };
type Position = SceneLocation & { reviewStatus?: ReviewStatus; alternativeAccess?: Record<string, MaterialAccess>;
  shotPositions?: Record<string, { range: SceneLocation; reading?: SceneLocation }>; };

type MaterialChoice = Pick<SceneMaterial, "assetId" | "checksum" | "access" | "title" | "window" | "evidenceClock">;

const seconds = (ms: number) => (ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const ms = (text: string) => text.trim() ? Math.round(Number(text) * 1000) : NaN;
const emptyCard = (): SceneCard => ({
  id: crypto.randomUUID(), title: "", discovery: "", visualProof: "", direction: "", evidence: null,
});
const errors: Record<string, string> = {
  studio_document_conflict: "O projeto mudou. Reabra a versão mais recente antes de salvar a ficha.",
  sequence_invalid_window: "Escolha um trecho de até 30 segundos dentro do vídeo.",
  sequence_video_not_found: "O vídeo selecionado não está disponível no projeto.",
  direction_material_changed: "O arquivo mudou. Confira o material e o trecho antes de salvar.",
  scene_alternative_unavailable: "Uma das alternativas deixou de estar disponível no acervo.",
  scene_material_reference: "Este vídeo está disponível apenas para referência.",
  scene_material_review_required: "O vídeo ainda precisa de revisão visual.",
  scene_material_usage_required: "Confirme as condições de uso antes de vincular o vídeo.",
  scene_script_changed: "O trecho de roteiro mudou. Selecione a versão atual e salve novamente.",
  scene_reference_format_unsupported: "O arquivo está em um formato que este fluxo de importação ainda não aceita.",
  scene_reference_file_size_invalid: "O tamanho do original não permite a importação.",
  scene_reference_permission_required: "Confirme a permissão de uso na ficha e salve antes de importar.",
  scene_reference_provider_unavailable: "O original está temporariamente indisponível no Wikimedia Commons.",
  scene_reference_file_changed: "O arquivo original mudou durante a importação. Consulte a página de origem.",
  scene_reference_license_changed: "O catálogo informou condições diferentes. Confira a fonte antes de importar.",
};

export function VideoSceneCards({ root, document, videos, disabled, onSaved, onReview, reviewRefresh }: {
  root: string;
  document: StudioDocumentRecord;
  videos: { assetId: string; title: string }[];
  disabled: boolean;
  onSaved: (document: StudioDocumentRecord) => void;
  onReview: (range: SceneEvidence, scene: SceneReviewContext) => void;
  reviewRefresh: number;
}) {
  const stored = document.composition.narrative?.sceneCards as { schemaVersion?: number; items?: SceneCard[] } | undefined;
  const script = document.composition.narrative?.sceneScript as { schemaVersion?: number; items?: ScriptExcerpt[] } | undefined;
  const excerpts = script?.schemaVersion === 1 && Array.isArray(script.items) ? script.items : [];
  const cards = stored?.schemaVersion === 1 && Array.isArray(stored.items) ? stored.items : [];
  const [positions, setPositions] = React.useState<{ revision: number; items: Record<string, Position> }>();
  const [positionError, setPositionError] = React.useState("");
  const [draft, setDraft] = React.useState(emptyCard);
  const [selected, setSelected] = React.useState<MaterialChoice>();
  const [assetId, setAssetId] = React.useState("");
  const [start, setStart] = React.useState("0");
  const [end, setEnd] = React.useState("10");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");
  const externalReferences = React.useRef<HTMLDetailsElement>(null);
  const startMs = ms(start);
  const endMs = ms(end);
  const valid = !assetId || (startMs >= 0 && endMs > startMs && endMs - startMs <= 30_000);
  const alternatives = draft.alternatives ?? [];
  const validAlternatives = alternatives.every(item => validAlternative(item.evidence));
  const selectionChecksum = selected?.assetId === assetId ? selected.checksum : draft.evidence?.assetId === assetId ? draft.evidence.checksum : undefined;
  const currentEvidence = assetId && valid && selectionChecksum ? { assetId, startMs, endMs, checksum: selectionChecksum } : undefined;
  const comparisonsAccess = positions?.revision === document.revision ? positions.items[draft.id]?.alternativeAccess : undefined;
  const outsideProject = !!assetId && !videos.some(video => video.assetId === assetId);
  const attachFromLibrary = outsideProject && selected?.assetId === assetId && selected.access === "attach";

  React.useEffect(() => {
    if (!cards.length) return;
    const controller = new AbortController();
    const revision = document.revision;
    setPositionError("");
    void apiFetch<Record<string, Position>>(root + "/scene-positions", { signal: controller.signal })
      .then(items => { if (!controller.signal.aborted) setPositions({ revision, items }); })
      .catch(() => { if (!controller.signal.aborted) setPositionError("Não foi possível consultar as posições."); });
    return () => controller.abort();
  }, [root, document.revision, cards.length, reviewRefresh]);

  function load(card: SceneCard) {
    setDraft(card);
    setSelected(undefined);
    setAssetId(card.evidence?.assetId ?? "");
    setStart(String((card.evidence?.startMs ?? 0) / 1000));
    setEnd(String((card.evidence?.endMs ?? 10_000) / 1000));
    setError("");
    setMessage("");
  }

  function useMaterial(material: MaterialChoice) {
    setSelected(material);
    setAssetId(material.assetId);
    setDraft(value => ({ ...value, evidenceClock: material.evidenceClock ?? "source" }));
    setStart(String((material.window?.startMs ?? 0) / 1000));
    setEnd(String((material.window?.endMs ?? 10000) / 1000));
    setMessage("Material selecionado. Confira o intervalo e salve a ficha.");
    setError("");
  }

  function compareMaterial(material: SceneMaterial) {
    const evidence = material.window ?? { assetId: material.assetId, checksum: material.checksum, startMs: 0, endMs: 10_000 };
    const clock = material.evidenceClock ?? "source";
    if (alternatives.some(item => item.clock === clock && sameEvidence(item.evidence, evidence))) {
      setMessage("Este trecho já está na comparação.");
      setError("");
      return;
    }
    if (alternatives.length >= 6) {
      setMessage("A ficha comporta até seis trechos na comparação.");
      setError("");
      return;
    }
    setDraft(value => ({ ...value, alternatives: [...(value.alternatives ?? []), {
      id: crypto.randomUUID(), evidence, clock, title: material.title, provenance: material.provenance,
      role: material.editorialRole ?? value.editorialRole, shows: "", missing: "", access: material.access,
    }] }));
    setMessage("Trecho adicionado à comparação. Confira o intervalo antes de salvar.");
    setError("");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const invalidReference = referenceError(draft.externalReferences ?? []);
    if (invalidReference) {
      if (externalReferences.current) externalReferences.current.open = true;
      setMessage("");
      setError(invalidReference);
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await apiFetch<StudioDocumentRecord>(root + "/scene-cards", {
        method: "PUT",
        body: JSON.stringify({
          expectedRevision: document.revision,
          attachFromLibrary,
          candidateChecksum: selected?.assetId === assetId ? selected.checksum : undefined,
          card: {
            id: draft.id, title: draft.title.trim(), discovery: draft.discovery, direction: draft.direction,
            visualProof: draft.visualProof, visualAnchor: draft.visualAnchor, editorialRole: draft.editorialRole,
            materialGap: draft.materialGap, evidenceClock: draft.evidenceClock, externalReferences: draft.externalReferences,
            evidence: assetId ? { assetId, startMs, endMs } : null,
            alternatives: alternatives.map(({ id, evidence, clock, role, shows, missing }) => ({ id, evidence, clock, role, shows, missing })),
            script: draft.script ? { id: draft.script.id, version: draft.script.version } : null,
          },
        }),
      });
      onSaved(saved);
      const savedCards = (saved.composition.narrative?.sceneCards as { items: SceneCard[] }).items;
      const savedCard = savedCards.find(card => card.id === draft.id);
      if (savedCard) setDraft(savedCard);
      setSelected(undefined);
      setMessage("Ficha de cena salva.");
    } catch (cause) {
      setError(errors[cause instanceof Error ? cause.message : ""] || "Não foi possível salvar a ficha de cena.");
    } finally {
      setBusy(false);
    }
  }

  async function importReference(cardId: string, referenceId: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { document: saved } = await apiFetch<{ document: StudioDocumentRecord }>(
        `${root}/scene-cards/${encodeURIComponent(cardId)}/references/${encodeURIComponent(referenceId)}/import`,
        { method: "POST", body: JSON.stringify({ expectedRevision: document.revision }) },
      );
      onSaved(saved);
      setMessage("Original vinculado ao projeto com origem e condição de uso.");
    } catch (cause) {
      setError(errors[cause instanceof Error ? cause.message : ""] || "Não foi possível importar a referência.");
    } finally {
      setBusy(false);
    }
  }

  return <details className="space-y-3 rounded-lg border border-current/20 p-3">
    <summary className="cursor-pointer font-medium">Fichas de cena</summary>
    <SceneScriptEditor root={root} excerpts={excerpts} revision={document.revision} disabled={busy || disabled} onSaved={onSaved} />
    {positionError && <p role="alert">{positionError}</p>}
    {cards.length > 0 && <ul className="grid gap-2">
      {cards.map(card => {
        const evidence = card.evidence;
        const video = videos.find(item => item.assetId === evidence?.assetId);
        const latest = excerpts.find(item => item.id === card.script?.id);
        const previousPosition = positions?.items[card.id];
        const position = positions?.revision === document.revision ? previousPosition : undefined;
        return <li key={card.id} className="space-y-1 rounded border border-current/20 p-2">
          <div className="flex flex-wrap items-center gap-2">
            <strong>{card.title}</strong>
            {evidence && <span className="text-sm">
              {video?.title || "Vídeo indisponível"} · {seconds(evidence.startMs)}–{seconds(evidence.endMs)} s
            </span>}
            <button type="button" className="underline" disabled={busy} onClick={() => load(card)}
              aria-label={`Editar ficha: ${card.title}`}>Editar</button>
            {evidence && video && <button type="button" className="underline"
              onClick={() => onReview(evidence, { id: card.id, title: card.title, clock: card.evidenceClock ?? "source" })}
              aria-label={`Revisar trecho: ${card.title}`}>Revisar trecho</button>}
          </div>
          {card.script && <p className="text-sm">Roteiro · {card.script.title} · v{card.script.version}
            {latest && latest.version !== card.script.version && ` · v${latest.version} disponível para revisar o vínculo`}</p>}
          {position && <ScenePosition position={position} />}
          {card.visualAnchor?.trim() && <p className="text-sm">Âncora visual · {card.visualAnchor}</p>}
          {!!card.alternatives?.length && <SceneMaterialComparison items={card.alternatives} evidence={card.evidence ?? undefined}
            clock={card.evidenceClock} access={position?.alternativeAccess} />}
          {!!card.shots?.length && <SceneCoverage shots={card.shots} position={shot => {
            const projected = position?.shotPositions?.[shot.id];
            if (!projected) return null;
            return <><ScenePosition position={projected.range} />
              {projected.reading?.status === "mapped" && <div className="text-sm">Leitura na montagem
                <ScenePosition position={projected.reading} /></div>}
              {projected.reading?.status === "no_match" && <p className="text-sm">A janela de leitura ficou fora da montagem salva.</p>}
            </>;
          }} canPreview={shot => {
            const projected = position?.shotPositions?.[shot.id];
            return !!projected && projected.range.status !== "stale_media";
          }} />}
          {card.materialGap?.trim() && <p className="text-sm">Material que falta · {card.materialGap}</p>}
          {!!card.externalReferences?.length && <SceneExternalReferenceList items={card.externalReferences} busy={busy || disabled}
            onImport={id => void importReference(card.id, id)} receipt={ref => {
              if (ref.usage !== "permission_noted") return undefined;
              for (const asset of document.assets) {
                const bound = asset.provenance?.sceneReferenceBinding as { cardId?: string; referenceId?: string } | undefined;
                const source = asset.provenance?.sceneReferenceSource as ReferenceIntakeReceipt | undefined;
                if (bound?.cardId === card.id && bound.referenceId === ref.id && source?.pageUrl === ref.url && source.usageNote === ref.usageNote) {
                  return source;
                }
              }
              return undefined;
            }} />}
          {position?.reviewStatus && position.reviewStatus !== "current" &&
            <p role="status" className="font-medium">{reviewStatusLabel[position.reviewStatus]}</p>}
          {previousPosition?.reviewStatus &&
            <SceneReviewHistory root={root} cardId={card.id} revision={document.revision} refresh={reviewRefresh} />
          }
        </li>;
      })}
    </ul>}
    <form className="space-y-3" onSubmit={event => void save(event)}>
      <fieldset className="grid max-w-2xl gap-2" disabled={busy || disabled}>
        <label className="grid gap-1">Título da cena
          <input value={draft.title} maxLength={120} onChange={e => setDraft({ ...draft, title: e.target.value })} />
        </label>
        <label className="grid gap-1">O que o público precisa descobrir?
          <textarea rows={2} value={draft.discovery} maxLength={1000} onChange={e => setDraft({ ...draft, discovery: e.target.value })} />
        </label>
        <label className="grid gap-1">O que precisa aparecer na imagem?
          <textarea rows={2} value={draft.visualProof} maxLength={1000} onChange={e => setDraft({ ...draft, visualProof: e.target.value })} />
        </label>
        <label className="grid gap-1">Âncora visual
          <input maxLength={500} value={draft.visualAnchor ?? ""} onChange={event => setDraft({ ...draft, visualAnchor: event.target.value })} />
        </label>
        <label className="grid gap-1">Decisão de direção
          <textarea rows={2} value={draft.direction} maxLength={1000} onChange={e => setDraft({ ...draft, direction: e.target.value })} />
        </label>
        <label className="grid gap-1">Trecho de roteiro vinculado
          <select aria-label="Trecho de roteiro vinculado"
            value={draft.script ? `${draft.script.id}:${draft.script.version}` : ""}
            onChange={event => {
              const version = excerpts.find(item => `${item.id}:${item.version}` === event.target.value);
              setDraft({ ...draft, script: version ?? null });
            }}>
            <option value="">Vincular depois</option>
            {draft.script && !excerpts.some(item => item.id === draft.script?.id && item.version === draft.script.version)
              && <option value={`${draft.script.id}:${draft.script.version}`}>{draft.script.title} · v{draft.script.version} (vínculo salvo)</option>}
            {excerpts.map(item => <option key={item.id} value={`${item.id}:${item.version}`}>{item.title} · v{item.version}</option>)}
          </select>
        </label>
        {draft.script && <blockquote className="whitespace-pre-wrap text-sm">{draft.script.text}</blockquote>}
        <label className="grid gap-1">Função editorial
          <select aria-label="Função editorial" value={draft.editorialRole ?? ""}
            onChange={e => setDraft({ ...draft, editorialRole: (e.target.value as EditorialRole) || null })}>
            <option value="">Qualquer função</option>
            {Object.entries(editorialRoles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <SceneMaterialSearch key={draft.id} root={root} cardId={draft.id}
          proposal={([draft.visualProof.trim(), draft.discovery.trim()].filter(Boolean).join(" ") || draft.title).slice(0, 1000)}
          role={draft.editorialRole ?? null} disabled={disabled || busy} onUse={useMaterial} onCompare={compareMaterial} onExternalReference={() => {
            if (!externalReferences.current) return;
            externalReferences.current.open = true;
            externalReferences.current.querySelector("summary")?.focus();
          }} />
        {alternatives.length > 0 && <SceneMaterialComparison key={`comparacao-${draft.id}`} items={alternatives} evidence={currentEvidence}
          clock={draft.evidenceClock} access={comparisonsAccess} onChange={items => setDraft(value => ({ ...value, alternatives: items }))}
          onUse={(item, access) => useMaterial({ assetId: item.evidence.assetId, checksum: item.evidence.checksum,
            title: item.title, window: item.evidence, evidenceClock: item.clock, access })} />}
        <label className="grid gap-1">Material que falta
          <input value={draft.materialGap ?? ""} maxLength={500}
            onChange={e => setDraft({ ...draft, materialGap: e.target.value })} />
        </label>
        <details key={`references-${draft.id}`} ref={externalReferences} className="rounded border border-current/20 p-2"
          onInvalid={event => { event.currentTarget.open = true; }}>
          <summary className="cursor-pointer">Referências externas da ficha</summary>
          <SceneReferenceSearch key={JSON.stringify([draft.materialGap, draft.editorialRole])}
            root={root} gap={draft.materialGap ?? ""} role={draft.editorialRole ?? null} references={draft.externalReferences ?? []}
            onAdd={item => setDraft(value => ({ ...value, externalReferences: [...(value.externalReferences ?? []), item] }))} />
          <SceneExternalReferenceFields items={draft.externalReferences ?? []}
            onChange={items => setDraft(value => ({ ...value, externalReferences: items }))} />
        </details>
        <div className="flex flex-wrap gap-3">
          <label className="grid gap-1">Material da cena
            <select aria-label="Material da cena" value={assetId} onChange={e => {
              setAssetId(e.target.value);
              setDraft({ ...draft, evidenceClock: "source" });
            }}>
              <option value="">Vincular depois</option>
              {outsideProject && <option value={assetId}>{selected?.assetId === assetId ? selected.title : "Vídeo indisponível"}</option>}
              {videos.map(video => <option key={video.assetId} value={video.assetId}>{video.title}</option>)}
            </select>
          </label>
          {assetId && <>
            <label className="grid gap-1">Relógio do intervalo
              <select aria-label="Relógio do intervalo" value={draft.evidenceClock ?? "source"}
                onChange={e => setDraft({ ...draft, evidenceClock: e.target.value as "source" | "cut" })}>
                <option value="source">Material de origem</option>
                <option value="cut">MP4 do corte existente</option>
              </select>
            </label>
            <label className="grid gap-1">Início no material (s)
              <input type="number" className="w-28" min="0" step="0.001" value={start} onChange={e => setStart(e.target.value)} />
            </label>
            <label className="grid gap-1">Fim no material (s)
              <input type="number" className="w-28" min="0.001" step="0.001" value={end} onChange={e => setEnd(e.target.value)} />
            </label>
          </>}
        </div>
        {!valid && <p role="status">Informe um intervalo de até 30 segundos, com o fim após o início.</p>}
        <div className="flex gap-3">
          <button type="submit" disabled={!draft.title.trim() || !valid || !validAlternatives}>{busy ? "Salvando…" : "Salvar ficha de cena"}</button>
          <button type="button" onClick={() => load(emptyCard())}>Nova ficha</button>
        </div>
      </fieldset>
    </form>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
  </details>;
}

function ScenePosition({ position }: { position: SceneLocation }) {
  if (position.status === "cut") return <p className="text-sm">
    No MP4 do corte · {seconds(position.startMs)}–{seconds(position.endMs)} s · Origem dos planos internos indeterminada
  </p>;
  if (position.status === "mapped") return <ul className="text-sm">{position.occurrences.map(item =>
    <li key={item.clipIndex}>
      Na montagem salva · plano {item.clipIndex + 1} · {seconds(item.startFrame * 1000 / position.fps)}–{seconds(item.endFrame * 1000 / position.fps)} s
      <span> · Quadros {item.startFrame}–{item.endFrame} · Origem {item.sourceStartFrame}–{item.sourceEndFrame}</span>
      {item.overlaps.map(other => <span key={other.clipIndex}> · Sobreposição com plano {other.clipIndex + 1} nos quadros {other.startFrame}–{other.endFrame}</span>)}
    </li>,
  )}</ul>;
  const status = {
    no_evidence: "Vincule um intervalo para localizar a cena.",
    no_plan: "Posição na montagem pendente de plano salvo.",
    no_match: "O plano salvo não contém esse intervalo do material.",
    stale_media: "O material vinculado mudou ou deixou de estar disponível.",
    stale_plan: "Um material do plano mudou. Confira a montagem e salve o plano novamente.",
  };
  return <p className="text-sm">{status[position.status]}</p>;
}
