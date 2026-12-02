import React from "react";
import { studioCreationUrl } from '../library/studioLibrary';
import {
  Download,
  Copy,
  Lock,
  Unlock,
  Maximize,
  Film,
  Music2,
  Plus,
  Save,
  Scissors,
  Trash2,
  Type,
  Upload,
  Undo2,
  Redo2,
} from "lucide-react";
import { apiFetch, APIError } from "../../api";
import {
  productApi,
  type AssetRecord,
  type StudioGenerationJobRecord,
} from "../../api/productApi";
import type { CraftDocument } from "../craft/craftApi";
import { ClickoSelectMenu } from "../../components/ClickoSelectMenu";
import { useGovernance } from "../../context/GovernanceContext";
import { useOperations } from "../../context/OperationsContext";
import { klicPageScope, useKlicPageDetails } from '../../klic/pageContext';
import {
  animate,
  moveToTrack,
  fpsOf,
  hasRenderableContent,
  items,
  patchItem,
  split,
  duplicateClip,
  snapVideoFrame,
  trimClip,
  type Item,
  type Motion,
  type Timeline,
  type Track,
} from "./canonicalTimeline";
import { videoOutputUrl } from "./canonicalVideoApi";
import { CraftModelPicker, type ModelSelection } from "../craft/CraftModelPicker";
import "./canonical-video.css";
import { StudioEditorFrame, StudioKlicButton, StudioUtilityPanel, useStudioShortcuts } from '../shared/StudioWorkspace';
import type { StudioPane } from '../shared/studioWorkspaceModel';

const base = "/api/v1/studios/v1/video";
const active = (job?: StudioGenerationJobRecord) =>
  Boolean(job && !["failed", "succeeded", "cancelled"].includes(job.status));
type ExportOptions = { resolution: 'sequence'|'720p'|'1080p'; fps: 24|25|30|60|null; bitrateMbps: 3|6|10; filename: string | null };
type RenderAttempt = { key: string; revision: number; export?: ExportOptions };
export function CanonicalVideoEditor({
  doc,
  assets,
  visible,
  onDocument,
  onUpload,
  onLibrary,
  userId,
  projectActions,
  focusControl,
  libraryAssetId,
}: {
  doc: CraftDocument;
  assets: AssetRecord[];
  visible: boolean;
  onDocument: (doc: CraftDocument) => void;
  onUpload: () => void;
  onLibrary: () => void;
  userId: string;
  projectActions?: React.ReactNode;
  focusControl?: React.ReactNode;
  libraryAssetId?: string;
}) {
  const { activeAccount } = useGovernance();
  const { activeClient } = useOperations();
  const [timeline, setTimeline] = React.useState(
    () => structuredClone(doc.composition.mediaTimeline) as unknown as Timeline,
  );
  const [dirty, setDirty] = React.useState(false);
  const [selected, setSelected] = React.useState<string>();
  const [pane, setPane] = React.useState<StudioPane>('preview');
  const [assistanceOpen, setAssistanceOpen] = React.useState(false);
  const editorRoot = React.useRef<HTMLElement>(null);
  useStudioShortcuts(editorRoot, visible);
  useKlicPageDetails('create-video', klicPageScope(activeAccount.workspaceId, activeClient?.id), {
    view: 'Montagem de vídeo', selected: { kind: 'studio-document', id: doc.documentId },
    selectedLayerIds: [], ...(selected ? { filters: { selectedClip: selected } } : {}),
  });
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [runtime, setRuntime] = React.useState<{
    available: boolean;
    version?: string;
    encoder?: string;
  }>();
  const [job, setJob] = React.useState<StudioGenerationJobRecord>();
  const [exportHistory, setExportHistory] = React.useState<StudioGenerationJobRecord[]>([]);
  const [exportsOpen, setExportsOpen] = React.useState(false);
  const [exportOptions, setExportOptions] = React.useState<ExportOptions>({ resolution: 'sequence', fps: null, bitrateMbps: 6, filename: null });
  const [autoSave, setAutoSave] = React.useState(false);
  const [zoom, setZoom] = React.useState(1);
  const [snap, setSnap] = React.useState(true);
  const [safeGuides, setSafeGuides] = React.useState(false);
  const [mediaKind, setMediaKind] = React.useState('all');
  const [mediaSearch, setMediaSearch] = React.useState('');
  const libraryAsset = libraryAssetId ? assets.find(asset => asset.id === libraryAssetId && asset.mediaType?.startsWith('video/')
    && (!asset.metadata?.visualReview || asset.metadata.visualReview === 'passed') && !asset.metadata?.reviewRequired) : undefined;
  const [trackKind, setTrackKind] = React.useState<'video'|'audio'|'overlay'|'caption'>('video');
  const trimPointer = React.useRef<{ id: string; pointer: number; edge: 'start'|'end'; frame: number; x: number; width: number } | null>(null);
  const monitorRef = React.useRef<HTMLDivElement>(null);
  const [playhead, setPlayhead] = React.useState(0);
  const [title, setTitle] = React.useState("");
  const [instruction, setInstruction] = React.useState("");
  const [model, setModel] = React.useState<ModelSelection>({ available: false });
  const [aiPending, setAiPending] = React.useState<{ key: string; body: { expectedRevision: number; instruction: string; connectionId?: string; model?: string } }>();
  const [keyProperty, setKeyProperty] = React.useState<
    "x" | "y" | "scale" | "opacity" | "rotation"
  >("opacity");
  const [keyStart, setKeyStart] = React.useState(0);
  const [keyEnd, setKeyEnd] = React.useState(1);
  const [keyEasing, setKeyEasing] = React.useState<'linear'|'ease-in-out'|'ease-out'>('ease-in-out');
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [undo, setUndo] = React.useState<Timeline[]>([]);
  const [redo, setRedo] = React.useState<Timeline[]>([]);
  const mounted = React.useRef(true);
  const inFlight = React.useRef(false);
  const savePending = React.useRef<{ key: string; body: unknown } | undefined>(
    undefined,
  );
  const renderPending = React.useRef<RenderAttempt | undefined>(undefined);
  const recoveryKey = `clicko:timeline:v1:${userId}:${doc.workspaceId}:${doc.documentId}`;
  const [recovery, setRecovery] = React.useState<{
    timeline: Timeline;
    revision: number;
    save?: { key: string; body: unknown };
    render?: RenderAttempt;
  }>();
  const fps = fpsOf(timeline);
  const duration = timeline.durationFrames / fps;
  const renderable = hasRenderableContent(timeline, doc.composition.pages[0].layers.length);
  const track = timeline.tracks.find((t) =>
    items(t).some((i) => i.id === selected),
  );
  const item = track && items(track).find((i) => i.id === selected);
  const motion =
    (item && (track?.kind === "caption" ? item.motion : item.transform)) || {};
  const locked =
    busy || active(job) || Boolean(recovery) || Boolean(savePending.current) || Boolean(renderPending.current) || Boolean(aiPending);
  const aiRecoveryKey = `clicko:timeline-ai:v1:${userId}:${doc.workspaceId}:${doc.documentId}`;
  React.useEffect(() => {
    try {
      const pending = JSON.parse(localStorage.getItem(aiRecoveryKey) || "null");
      if (pending?.key && pending?.body?.instruction && Number.isInteger(pending?.body?.expectedRevision)) setAiPending(pending);
    } catch { /* Optional recovery never authorizes an external call on load. */ }
  }, [aiRecoveryKey]);
  React.useEffect(() => {
    const beforeLeave = (event: Event) => {
      if (dirty || aiPending || inFlight.current || savePending.current || renderPending.current) {
        event.preventDefault();
        setError(dirty ? 'Salve a montagem antes de trocar de módulo.' : 'Confira a confirmação do salvamento ou da exportação antes de trocar de módulo.');
      }
    };
    window.addEventListener('clicko:studio-before-leave', beforeLeave);
    return () => window.removeEventListener('clicko:studio-before-leave', beforeLeave);
  }, [dirty, aiPending]);
  const savedRevision = React.useRef(doc.revision);
  const revision = React.useRef(doc.revision);
  revision.current = doc.revision;
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(recoveryKey);
      if (raw) {
        const value = JSON.parse(raw);
        if (value?.timeline?.schemaVersion === "studio.media-timeline.v1")
          setRecovery(value);
      }
    } catch {
      setError("Não foi possível ler a recuperação local.");
    }
    const controller = new AbortController();
    void apiFetch<typeof runtime>(`${base}/capabilities`, {
      signal: controller.signal,
    })
      .then(setRuntime)
      .catch((e) => {
        if (!controller.signal.aborted) setError(String(e.message));
      });
    void productApi
      .studioGenerationJobs(doc.workspaceId, {
        documentId: doc.documentId,
        jobType: "timeline_render",
        limit: 10,
      })
      .then((jobs) => {
        if (!controller.signal.aborted) { setJob(jobs[0]); setExportHistory(jobs); }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [recoveryKey]);
  React.useEffect(() => {
    if (
      doc.revision !== savedRevision.current &&
      !dirty &&
      !savePending.current
    ) {
      setTimeline(
        structuredClone(doc.composition.mediaTimeline) as unknown as Timeline,
      );
      savedRevision.current = doc.revision;
    }
  }, [doc.revision, dirty]);
  React.useEffect(() => {
    if (!job || !active(job)) return;
    let alive = true;
    let timer: number;
    async function poll() {
      try {
        const value = await productApi.studioGenerationJob(job!.id);
        if (!alive) return;
        setJob(value);
        if (!active(value)) {
          window.dispatchEvent(new Event("clicko:video-library-updated"));
          return;
        }
      } catch { /* A temporary transport failure does not cancel the render. */ }
      if (alive) timer = window.setTimeout(poll, 1500);
    }
    timer = window.setTimeout(poll, 1200);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [job?.id, Boolean(active(job))]);
  React.useEffect(() => {
    if (!job) return;
    setExportHistory(old => [job, ...old.filter(row => row.id !== job.id)].slice(0, 10));
  }, [job]);
  React.useEffect(() => {
    if (!visible || !autoSave || !dirty || locked || error) return;
    const timer = window.setTimeout(() => void run(save), 1800);
    return () => window.clearTimeout(timer);
  }, [visible, autoSave, dirty, locked, error, timeline, doc.revision]);
  React.useEffect(() => {
    if (!dirty && !savePending.current && !renderPending.current) return;
    const before = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [dirty, busy]);
  function persist(
    next: Timeline,
    save = savePending.current,
    render = renderPending.current,
  ) {
    localStorage.setItem(
      recoveryKey,
      JSON.stringify({ timeline: next, revision: doc.revision, save, render }),
    );
  }
  function change(next: Timeline) {
    if (locked || next === timeline) return;
    if (next.tracks.length > 16 || next.tracks.reduce((total, row) => total + items(row).length, doc.composition.pages[0].layers.length) > 32) {
      setError('O editor local suporta até 16 faixas e 32 elementos por sequência.');
      return;
    }
    setError('');
    persist(next);
    setUndo((u) => [...u.slice(-29), timeline]);
    setRedo([]);
    setTimeline(next);
    setDirty(true);
  }
  async function run(task: () => Promise<unknown>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      if (mounted.current)
        setError(
          e instanceof Error
            ? e.message
            : "Não foi possível concluir a operação.",
        );
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function applyAI() {
    if (dirty) throw new Error("Salve a edição antes de solicitar alterações à IA.");
    const attempt = aiPending || { key: crypto.randomUUID(), body: {
      expectedRevision: doc.revision, instruction: instruction.trim(), connectionId: model.connectionId, model: model.model,
    } };
    if (!attempt.body.instruction) throw new Error("Descreva o ajuste desejado.");
    // Persist before POST. A network failure must reuse the exact request and key.
    localStorage.setItem(aiRecoveryKey, JSON.stringify(attempt));
    setAiPending(attempt);
    let result: { document: CraftDocument; receiptId: string };
    try {
      result = await apiFetch(`${base}/documents/${doc.documentId}/ai-commands`, {
          method: "POST", headers: { "Idempotency-Key": attempt.key }, body: JSON.stringify(attempt.body),
        });
    } catch (failure) {
      // Only a server-confirmed preflight rejection can discard a pending identity.
      try {
        const state = await apiFetch<{ status: string; safeToStartNew?: boolean }>(
          `/api/v1/studios/v1/documents/${doc.documentId}/craft/ai-requests/${attempt.key}`);
        if (state.safeToStartNew || (state.status === "not_found" && failure instanceof APIError && [400, 403, 409, 422].includes(failure.status))) {
          setAiPending(undefined); localStorage.removeItem(aiRecoveryKey);
        }
      } catch { /* Unknown means retained, never authorize another external submission. */ }
      throw failure;
    }
    if (!mounted.current) return;
    onDocument(result.document);
    setTimeline(structuredClone(result.document.composition.mediaTimeline) as unknown as Timeline);
    setDirty(false); setUndo([]); setRedo([]); setAiPending(undefined);
    localStorage.removeItem(aiRecoveryKey);
  }
  async function save() {
    if (!dirty && !savePending.current) return doc;
    if (!savePending.current)
      savePending.current = {
        key: crypto.randomUUID(),
        body: { expectedRevision: doc.revision, timeline },
      };
    persist(timeline);
    let next: CraftDocument;
    try {
      next = await apiFetch<CraftDocument>(
        `${base}/documents/${doc.documentId}/timeline`,
        {
          method: "PUT",
          body: JSON.stringify(savePending.current.body),
          headers: { "Idempotency-Key": savePending.current.key },
        },
      );
    } catch (error) {
      if (
        error instanceof APIError &&
        error.status >= 400 &&
        error.status < 500 &&
        error.status !== 408 &&
        error.status !== 409
      ) {
        savePending.current = undefined;
        persist(timeline);
      }
      throw error;
    }
    if (!mounted.current) return next;
    savePending.current = undefined;
    savedRevision.current = next.revision;
    setDirty(false);
    localStorage.removeItem(recoveryKey);
    onDocument(next);
    return next;
  }
  async function render(options?: ExportOptions) {
    if (!renderPending.current && !renderable) return;
    const next = renderPending.current ? doc : await save();
    if (!renderPending.current)
      renderPending.current = {
        key: crypto.randomUUID(),
        revision: next.revision,
        ...(options ? { export: options } : {}),
      };
    persist(timeline);
    let result: StudioGenerationJobRecord;
    try {
      result = await apiFetch<StudioGenerationJobRecord>(
        `${base}/documents/${next.documentId}/render-jobs`,
        {
          method: "POST",
          body: JSON.stringify({
            expectedRevision: renderPending.current.revision,
            ...(renderPending.current.export ? { export: renderPending.current.export } : {}),
          }),
          headers: { "Idempotency-Key": renderPending.current.key },
        },
      );
    } catch (error) {
      if (
        error instanceof APIError &&
        [400, 401, 403, 404, 409, 422].includes(error.status)
      ) {
        renderPending.current = undefined;
        persist(timeline);
      }
      throw error;
    }
    renderPending.current = undefined;
    localStorage.removeItem(recoveryKey);
    if (mounted.current) setJob(result);
  }
  async function add(asset: AssetRecord, target?: { trackId: string; frame: number }) {
    const image = asset.mediaType?.startsWith("image/");
    const audio = asset.mediaType?.startsWith("audio/");
    let length = 4;
    if (!image) {
      const info = await apiFetch<{ durationSeconds: number }>(
        `${base}/assets/${asset.id}/probe?workspace_id=${encodeURIComponent(doc.workspaceId)}`,
      );
      length = Math.min(info.durationSeconds, 600);
    }
    const kind = audio ? "audio" : image ? "overlay" : "video";
    const found = timeline.tracks.find((t) => t.kind === kind && !t.locked && (!target || t.id === target.trackId));
    if (target && !found) throw new Error('Solte a mídia em uma faixa compatível e desbloqueada.');
    if (!found && timeline.tracks.length >= 16) throw new Error('O projeto atingiu o limite de 16 faixas.');
    const row: Track = found || {
      id: crypto.randomUUID(),
      kind,
      name: audio ? "Áudio" : image ? "Imagens" : "Vídeo",
      clips: [],
      muted: false,
      locked: false,
    };
    const start =
      target ? Math.max(0, Math.min(timeline.durationFrames - 1, target.frame)) : kind === "video"
        ? Math.max(
            0,
            ...items(row).map(
              (i) => i.timeline.startFrame + i.timeline.durationFrames,
            ),
          )
        : Math.min(playhead, timeline.durationFrames - 1);
    const frames = Math.min(
      Math.max(1, Math.floor(length * fps)),
      Math.floor(600 * fps) - start,
    );
    if (frames < 1)
      throw new Error("A timeline atingiu o limite de 10 minutos.");
    const value: Item = {
      id: crypto.randomUUID(),
      assetId: asset.id,
      label: asset.title,
      timeline: { startFrame: start, durationFrames: frames },
      playbackRate: 1,
      enabled: true,
      locked: false,
      transform: {},
      effects: [],
      keyframes: [],
      ...(!image
        ? {
            source: {
              startMicroseconds: 0,
              durationMicroseconds: Math.round((frames / fps) * 1e6),
            },
          }
        : {}),
      ...(audio
        ? { gainDb: 0, pan: 0, fadeInFrames: 0, fadeOutFrames: 0 }
        : {}),
    } as Item;
    const updated = { ...row, clips: [...items(row), value] };
    change({
      ...timeline,
      durationFrames: Math.max(timeline.durationFrames, start + frames),
      tracks: found
        ? timeline.tracks.map((t) => (t.id === row.id ? updated : t))
        : [...timeline.tracks, updated],
    });
    selectItem(value.id);
  }
  function updateItem(patch: Partial<Item>) {
    if (item)
      change(
        patchItem(timeline, item.id, (current) => ({ ...current, ...patch })),
      );
  }
  function updateMotion(patch: Motion) {
    updateItem({
      [track?.kind === "caption" ? "motion" : "transform"]: {
        ...motion,
        ...patch,
      },
    });
  }
  function number(
    label: string,
    value: number,
    min: number,
    max: number,
    action: (value: number) => void,
    step = 0.1,
  ) {
    return (
      <label>
        {label}
        <input
          type="number"
          value={Number.isFinite(value) ? Math.round(value * 1000) / 1000 : 0}
          min={min}
          max={max}
          step={step}
          disabled={locked || item?.locked || track?.locked}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n) && n >= min && n <= max) action(n);
          }}
        />
      </label>
    );
  }
  const result =
    job?.status === "succeeded" &&
    (job.result as { assetId?: string; documentRevision?: number } | undefined)
      ?.assetId;
  const resultRevision = (
    job?.result as { documentRevision?: number } | undefined
  )?.documentRevision;
  const url = result
    ? videoOutputUrl(result, activeAccount.workspaceId, activeClient?.id)
    : undefined;
  const visibleAssets = assets.filter(asset =>
    (!asset.metadata?.derivation || asset.metadata.visualReview === 'passed') &&
    (mediaKind === 'all' || asset.mediaType?.startsWith(mediaKind + '/')) &&
    asset.title.toLocaleLowerCase('pt-BR').includes(mediaSearch.trim().toLocaleLowerCase('pt-BR')));
  const clipLocked = locked || Boolean(item?.locked || track?.locked);
  function seek(frame: number) {
    const next = Math.max(0, Math.min(timeline.durationFrames - 1, frame));
    setPlayhead(next);
    if (videoRef.current && Number.isFinite(videoRef.current.duration)) videoRef.current.currentTime = Math.min(next / fps, videoRef.current.duration);
  }
  function snapFrame(frame: number, id: string, width: number) {
    if (!snap || width <= 0) return frame;
    return snapVideoFrame(frame, [0, playhead, timeline.durationFrames, ...timeline.tracks.flatMap(row => items(row)
      .filter(clip => clip.id !== id).flatMap(clip => [clip.timeline.startFrame, clip.timeline.startFrame + clip.timeline.durationFrames]))],
    Math.max(1, Math.round(8 * timeline.durationFrames / width)));
  }
  function selectItem(id: string) { setSelected(id); setPane('properties'); }
  return <section ref={editorRoot} className="cv-editor cv-integrated" hidden={!visible} aria-label="Editor audiovisual Clicko">
    {error && (
        <p role="alert" className="vs-banner">
          {error}
          <button
            onClick={() =>
              void run(async () => {
                const next = await productApi.studioDocument(doc.documentId);
                onDocument(next);
                setTimeline(
                  structuredClone(
                    next.composition.mediaTimeline,
                  ) as unknown as Timeline,
                );
                savePending.current = undefined;
                setDirty(false);
                localStorage.removeItem(recoveryKey);
              })
            }
          >
            Reabrir revisão salva
          </button>
        </p>
      )}
      {recovery && (
        <div className="vs-banner">
          Há uma edição recuperável da revisão {recovery.revision}.
          <button
            disabled={
              busy ||
              (recovery.revision !== doc.revision &&
                !recovery.save &&
                !recovery.render)
            }
            onClick={() => {
              setTimeline(recovery.timeline);
              savePending.current = recovery.save;
              renderPending.current = recovery.render;
              setDirty(true);
              setRecovery(undefined);
            }}
          >
            Recuperar
          </button>
          <button
            onClick={() => {
              localStorage.removeItem(recoveryKey);
              setRecovery(undefined);
            }}
          >
            Descartar recuperação
          </button>
        </div>
      )}
      {!runtime?.available && (
        <p className="vs-banner">
          O processamento de vídeo não está disponível. A edição pode ser salva
          para continuar depois.
        </p>
      )}
    {aiPending && <p role="status" className="vs-banner">Pedido de montagem aguardando confirmação. <button onClick={() => setAssistanceOpen(true)}>Conferir pedido</button></p>}
    <StudioEditorFrame pane={pane} onPaneChange={setPane}
      toolbar={<><div className="cv-toolbar-wrap"><div className="cv-toolbar">
        <div>
          <strong title={doc.title}>{doc.title}</strong>
          <small>
            {dirty ? "Alterações locais" : `Revisão ${doc.revision} salva`} ·
            MP4 / H.264
          </small>
        </div>
        <button
          data-studio-action="undo" aria-label="Desfazer" title="Desfazer · Ctrl/Cmd+Z" disabled={locked || !undo.length}
          onClick={() => {
            const next = undo.at(-1)!;
            persist(next);
            setRedo((r) => [timeline, ...r]);
            setUndo((u) => u.slice(0, -1));
            setTimeline(next);
            setDirty(true);
          }}
        >
          <Undo2 size={15}/>
        </button>
        <button
          data-studio-action="redo" aria-label="Refazer" title="Refazer · Ctrl/Cmd+Shift+Z" disabled={locked || !redo.length}
          onClick={() => {
            const next = redo[0];
            persist(next);
            setUndo((u) => [...u, timeline]);
            setRedo((r) => r.slice(1));
            setTimeline(next);
            setDirty(true);
          }}
        >
          <Redo2 size={15}/>
        </button>
        <button
          data-studio-action="save" disabled={busy || active(job) || Boolean(recovery) || Boolean(aiPending)}
          onClick={() => void run(save)}
        >
          <Save size={15} />{" "}
          {savePending.current ? "Verificar salvamento" : "Salvar edição"}
        </button>
        <button
          className="vs-primary"
          disabled={
            busy || active(job) || Boolean(recovery) || Boolean(aiPending) || !runtime?.available ||
            (!renderPending.current && !renderable)
          }
          onClick={() => void run(() => render())}
        >
          <Film size={15} />
          {renderPending.current
            ? "Verificar exportação"
            : "Gerar prévia / MP4"}
        </button>
      </div></div>{projectActions}<button type="button" onClick={() => setExportsOpen(true)}>Exportações</button><button type="button" onClick={() => setAssistanceOpen(true)}>Assistência</button>{focusControl}<StudioKlicButton/></>}
      materials={<aside className="cv-media">
          <header>
            <h3>Materiais</h3>
            <button
              disabled={locked}
              onClick={onUpload}
              aria-label="Importar mídia" title="Importar mídia"
            >
              <Upload size={16} />
            </button>
          </header>
          <label className="cv-media-filter">Buscar mídia<input type="search" value={mediaSearch} onChange={e => setMediaSearch(e.target.value)}/></label>
          {libraryAsset && <button type="button" disabled={locked || timeline.tracks.some(track => items(track).some(clip => clip.assetId === libraryAsset.id))}
            onClick={() => void run(() => add(libraryAsset))}><Plus size={15}/>Adicionar vídeo da Biblioteca à timeline</button>}
          <nav className="cv-media-categories" aria-label="Categorias de mídia">
            {([['all','Tudo'],['video','Vídeo'],['image','Imagem'],['audio','Áudio']] as const).map(([key,label]) =>
              <button key={key} type="button" aria-pressed={mediaKind === key} onClick={() => setMediaKind(key)}>{label}</button>)}
          </nav>
          {visibleAssets.map((asset) => (
            <button
              className="cv-media-item"
              key={asset.id}
              disabled={locked}
              draggable={!locked}
              onDragStart={event => event.dataTransfer.setData('text/clicko-asset', asset.id)}
              onClick={() => void run(() => add(asset))}
            >
              <span>
                {asset.mediaType?.startsWith("audio/") ? (
                  <Music2 size={17} />
                ) : (
                  <Film size={17} />
                )}
              </span>
              <span>
                {asset.title}
                <small>Adicionar à timeline</small>
              </span>
              <Plus size={14} />
            </button>
          ))}
          {!visibleAssets.length && (
            <p>{assets.length ? 'Nenhuma mídia disponível neste filtro.' : 'Importe um vídeo, imagem ou áudio para começar.'}</p>
          )}
          <button disabled={locked} onClick={onUpload}>
            <Upload size={15} /> Importar arquivo
          </button>
          <button disabled={locked || dirty} onClick={onLibrary}>Abrir Biblioteca</button>
        </aside>}
      preview={<main className="cv-monitor">
          <header>
            <h3>Monitor de composição</h3>
            <small>
              {doc.composition.pages[0].width} ×{" "}
              {doc.composition.pages[0].height} · {Math.round(fps * 100) / 100}{" "}
              fps
            </small>
            {url && <button type="button" aria-pressed={safeGuides} onClick={() => setSafeGuides(v => !v)}>Margens</button>}
            {url && typeof document !== 'undefined' && document.fullscreenEnabled && <button type="button" aria-label="Tela cheia" title="Tela cheia" onClick={() => void monitorRef.current?.requestFullscreen().catch(() => setError('Tela cheia indisponível.'))}><Maximize size={15}/></button>}
          </header>
          {url ? <div className="cv-monitor-frame" ref={monitorRef}>
            <video
              ref={videoRef}
              key={url}
              src={url}
              controls
              playsInline
              preload="metadata"
              onTimeUpdate={(e) => setPlayhead(Math.min(timeline.durationFrames - 1, Math.round(e.currentTarget.currentTime * fps)))}
            />
            {safeGuides && <div aria-hidden="true" className="cv-safe-guides" style={{
              '--cv-monitor-ratio': doc.composition.pages[0].width / doc.composition.pages[0].height,
              aspectRatio: doc.composition.pages[0].width / doc.composition.pages[0].height,
            } as React.CSSProperties}/>}
          </div> : (
            <div className="cv-monitor-empty">
              <Film size={38} />
              <strong>A sua montagem aparece aqui</strong>
              <p>
                Adicione materiais, ajuste os cortes e gere a prévia para
                assistir ao resultado com títulos, efeitos e áudio.
              </p>
            </div>
          )}
          <div className="cv-transport" aria-label="Posição da reprodução">
            <button type="button" disabled={playhead === 0} onClick={() => seek(playhead - Math.round(fps))}>−1 s</button>
            <output>{(playhead / fps).toFixed(2)} s / {duration.toFixed(2)} s</output>
            <button type="button" disabled={playhead >= timeline.durationFrames - 1} onClick={() => seek(playhead + Math.round(fps))}>+1 s</button>
          </div>
          {url && (
            <footer>
              <span>
                Prévia renderizada · revisão {resultRevision}
                {dirty || resultRevision !== doc.revision
                  ? " · edição atual ainda não renderizada"
                  : ""}
              </span>
              <a href={url + "&download=1"}>
                <Download size={15} /> Baixar MP4
              </a>
            </footer>
          )}
          {job && (
            <div className="cv-job" role="status">
              <strong>
                {(
                  {
                    queued: "Na fila",
                    running: "Renderizando",
                    retrying: "Tentando novamente",
                    succeeded: "MP4 validado",
                    failed: "Não concluído",
                    cancel_requested: "Cancelando",
                    cancelled: "Cancelado",
                  } as Record<string, string>
                )[job.status] || job.status}
              </strong>
              <progress
                max={100}
                value={job.status === "succeeded" ? 100 : job.progress}
              />
              {job.errorMessage && <small>{job.errorMessage}</small>}
              {active(job) ? (
                <button
                  disabled={job.status === "cancel_requested" || busy}
                  onClick={() =>
                    void run(async () =>
                      setJob(
                        await productApi.cancelStudioGenerationJob(job.id),
                      ),
                    )
                  }
                >
                  Cancelar
                </button>
              ) : job.status === "failed" && job.attempts < job.maxAttempts ? (
                <button
                  disabled={busy}
                  onClick={() =>
                    void run(async () =>
                      setJob(await productApi.retryStudioGenerationJob(job.id)),
                    )
                  }
                >
                  Tentar novamente
                </button>
              ) : null}
            </div>
          )}
        </main>}
      inspector={item ? <aside className="cv-inspector">
          <h3>Propriedades</h3>
          {item ? (
            <>
              <strong>{item.text || item.label}</strong>
              {track && <fieldset disabled={locked || Boolean(track.locked) || Boolean(item.locked)}><ClickoSelectMenu label="Faixa do elemento" value={track.id}
                options={timeline.tracks.filter(row => row.kind === track.kind && (!row.locked || row.id === track.id)).map(row => [row.id,row.name])}
                onChange={id => change(moveToTrack(timeline,item.id,id,item.timeline.startFrame))}/></fieldset>}
              {number(
                "Posição na timeline (s)",
                item.timeline.startFrame / fps,
                0,
                Math.max(0, duration - item.timeline.durationFrames / fps),
                (v) =>
                  updateItem({
                    timeline: {
                      ...item.timeline,
                      startFrame: Math.round(v * fps),
                    },
                  }),
              )}
              {number(
                "Duração (s)",
                item.timeline.durationFrames / fps,
                1 / fps,
                duration - item.timeline.startFrame / fps,
                (v) =>
                  updateItem({
                    timeline: {
                      ...item.timeline,
                      durationFrames: Math.round(v * fps),
                    },
                  }),
              )}
              {item.assetId &&
                number(
                  "Entrada no arquivo (s)",
                  (item.source?.startMicroseconds || 0) / 1e6,
                  0,
                  600,
                  (v) =>
                    updateItem({
                      source: {
                        startMicroseconds: Math.round(v * 1e6),
                        durationMicroseconds: Math.round(
                          (item.timeline.durationFrames / fps) *
                            (item.playbackRate || 1) *
                            1e6,
                        ),
                      },
                    }),
                )}
              {item.assetId &&
                number("Velocidade", item.playbackRate || 1, 0.5, 2, (v) =>
                  updateItem({
                    playbackRate: v,
                    source: {
                      startMicroseconds: item.source?.startMicroseconds || 0,
                      durationMicroseconds: Math.round(
                        (item.timeline.durationFrames / fps) * v * 1e6,
                      ),
                    },
                  }),
                )}
              {track?.kind === "video" && <>
                <button type="button" disabled={clipLocked} aria-pressed={motion.originalAudioEnabled !== false}
                  onClick={() => updateMotion({ originalAudioEnabled: motion.originalAudioEnabled === false })}>
                  {motion.originalAudioEnabled === false ? 'Ativar áudio original' : 'Silenciar áudio original'}
                </button>
                {number("Volume do vídeo (dB)", motion.gainDb ?? 0, -60, 12, v => updateMotion({ gainDb: v }), 1)}
              </>}
              {track?.kind === "audio" ? (
                <>
                  {number(
                    "Volume (dB)",
                    item.gainDb || 0,
                    -60,
                    12,
                    (v) => updateItem({ gainDb: v }),
                    1,
                  )}
                  {number(
                    "Entrada de áudio (s)",
                    (item.fadeInFrames || 0) / fps,
                    0,
                    item.timeline.durationFrames / fps,
                    (v) => updateItem({ fadeInFrames: Math.round(v * fps) }),
                  )}
                  {number(
                    "Saída de áudio (s)",
                    (item.fadeOutFrames || 0) / fps,
                    0,
                    item.timeline.durationFrames / fps,
                    (v) => updateItem({ fadeOutFrames: Math.round(v * fps) }),
                  )}
                </>
              ) : (
                <>
                  {number(
                    "Deslocamento X (px)",
                    motion.x || 0,
                    -1920,
                    1920,
                    (v) => updateMotion({ x: v }),
                    1,
                  )}
                  {number(
                    "Deslocamento Y (px)",
                    motion.y || 0,
                    -1920,
                    1920,
                    (v) => updateMotion({ y: v }),
                    1,
                  )}
                  {number("Escala", motion.scale ?? 1, 0.1, 4, (v) =>
                    updateMotion({ scale: v }),
                  )}
                  {number(
                    "Opacidade",
                    motion.opacity ?? 1,
                    0,
                    1,
                    (v) => updateMotion({ opacity: v }),
                    0.05,
                  )}
                  {number(
                    "Rotação (°)",
                    motion.rotation || 0,
                    -360,
                    360,
                    (v) => updateMotion({ rotation: v }),
                    1,
                  )}
                  {item.assetId && <details className="studio-fold"><summary>Recorte e enquadramento</summary>
                    {number('Largura do recorte (%)', (motion.crop?.width ?? 1)*100, 5, 100, v => updateMotion({ crop: { ...motion.crop, width:v/100 } }), 1)}
                    {number('Altura do recorte (%)', (motion.crop?.height ?? 1)*100, 5, 100, v => updateMotion({ crop: { ...motion.crop, height:v/100 } }), 1)}
                    {number('Deslocamento horizontal do recorte (%)', (motion.crop?.x ?? 0)*100, 0, 100, v => updateMotion({ crop: { ...motion.crop, x:v/100 } }), 1)}
                    {number('Deslocamento vertical do recorte (%)', (motion.crop?.y ?? 0)*100, 0, 100, v => updateMotion({ crop: { ...motion.crop, y:v/100 } }), 1)}
                    <button type="button" disabled={clipLocked} onClick={() => updateMotion({ x:0, y:0 })}>Centralizar elemento</button>
                  </details>}
                  <fieldset disabled={clipLocked}>
                    <ClickoSelectMenu
                      label="Animação de entrada e saída"
                      value="choose"
                      options={[
                        ["choose", "Escolher preset…"],
                        ["none", "Sem animação"],
                        ["fade", "Fade"],
                        ["slide", "Entrada e saída suave"],
                        ["zoom", "Aproximação"],
                      ]}
                      onChange={(value) => {
                        if (value !== "choose")
                          change(
                            patchItem(timeline, item.id, (i) =>
                              animate(i, value, fps),
                            ),
                          );
                      }}
                    />
                  </fieldset>
                  {number(
                    "Fade de entrada (s)",
                    (motion.fadeInFrames || 0) / fps,
                    0,
                    item.timeline.durationFrames / fps,
                    (v) => updateMotion({ fadeInFrames: Math.round(v * fps) }),
                  )}
                  {number(
                    "Fade de saída (s)",
                    (motion.fadeOutFrames || 0) / fps,
                    0,
                    item.timeline.durationFrames / fps,
                    (v) => updateMotion({ fadeOutFrames: Math.round(v * fps) }),
                  )}
                  {item.text !== undefined && (
                    <>
                      <label>
                        Texto
                        <textarea
                          value={item.text}
                          maxLength={1000}
                          disabled={locked}
                          onChange={(e) => updateItem({ text: e.target.value })}
                        />
                      </label>
                      <label>
                        Cor
                        <input
                          type="color"
                          value={item.style?.color || "#ffffff"}
                          disabled={locked}
                          onChange={(e) =>
                            updateItem({
                              style: { ...item.style!, color: e.target.value },
                            })
                          }
                        />
                      </label>
                      {number(
                        "Tamanho do texto",
                        item.style?.fontSize || 56,
                        16,
                        240,
                        (v) =>
                          updateItem({
                            style: { ...item.style!, fontSize: Math.round(v) },
                          }),
                        1,
                      )}
                      <label>
                        Fundo do título
                        <input
                          type="color"
                          disabled={locked}
                          value={motion.backgroundColor || "#000000"}
                          onChange={(e) =>
                            updateMotion({ backgroundColor: e.target.value })
                          }
                        />
                      </label>
                      <button
                        disabled={locked}
                        onClick={() => updateMotion({ backgroundColor: null })}
                      >
                        Remover fundo do título
                      </button>
                    </>
                  )}
                  {Boolean(item.keyframes?.length) && (
                    <small>
                      {item.keyframes!.length} keyframes persistidos
                    </small>
                  )}
                  <details>
                    <summary>Keyframes essenciais</summary>
                    <fieldset disabled={clipLocked}>
                      <ClickoSelectMenu
                        label="Propriedade"
                        value={keyProperty}
                        options={[
                          ["x", "Posição X"],
                          ["y", "Posição Y"],
                          ["scale", "Escala"],
                          ["opacity", "Opacidade"],
                          ["rotation", "Rotação"],
                        ]}
                        onChange={(v) => {
                          setKeyProperty(v as typeof keyProperty);
                          setKeyStart(v === "scale" ? 1 : 0);
                          setKeyEnd(v === "rotation" ? 15 : 1);
                        }}
                      />
                      <ClickoSelectMenu label="Curva de animação" value={keyEasing} options={[
                        ['linear','Linear'],['ease-in-out','Entrada e saída suaves'],['ease-out','Desaceleração'],
                      ]} onChange={value => setKeyEasing(value as typeof keyEasing)}/>
                      {number(
                        "Valor inicial",
                        keyStart,
                        keyProperty === "scale"
                          ? 0.1
                          : keyProperty === "opacity"
                            ? 0
                            : keyProperty === "rotation" ? -360 : -1920,
                        keyProperty === "scale"
                          ? 4
                          : keyProperty === "opacity"
                            ? 1
                            : keyProperty === "rotation" ? 360 : 1920,
                        setKeyStart,
                      )}
                      {number(
                        "Valor final",
                        keyEnd,
                        keyProperty === "scale"
                          ? 0.1
                          : keyProperty === "opacity"
                            ? 0
                            : keyProperty === "rotation" ? -360 : -1920,
                        keyProperty === "scale"
                          ? 4
                          : keyProperty === "opacity"
                            ? 1
                            : keyProperty === "rotation" ? 360 : 1920,
                        setKeyEnd,
                      )}
                      <button
                        onClick={() =>
                          updateItem({
                            keyframes: [
                              ...(item.keyframes || []).filter(
                                (k) => k.property !== keyProperty,
                              ),
                              {
                                property: keyProperty,
                                frame: 0,
                                value: keyStart,
                              },
                              {
                                property: keyProperty,
                                frame: item.timeline.durationFrames,
                                value: keyEnd,
                                easing: keyEasing,
                              },
                            ],
                          })
                        }
                      >
                        Aplicar do início ao fim
                      </button>
                      <button onClick={() => updateItem({ keyframes: [] })}>
                        Limpar keyframes
                      </button>
                    </fieldset>
                  </details>
                </>
              )}
              <button
                disabled={
                  clipLocked ||
                  track?.kind === "caption" ||
                  Boolean(item.keyframes?.length)
                }
                title="Divida clipes sem keyframes na posição do cursor"
                onClick={() =>
                  change(
                    split(timeline, item.id, playhead, crypto.randomUUID()),
                  )
                }
              >
                <Scissors size={15} /> Dividir no cursor
              </button>
              <button type="button" disabled={clipLocked} onClick={() => {
                const id = crypto.randomUUID();
                const next = duplicateClip(timeline, item.id, id);
                if (next === timeline) { setError('O clipe duplicado excede o limite de duração.'); return; }
                change(next); selectItem(id);
              }}><Copy size={15}/> Duplicar</button>
              {track?.kind !== 'caption' && <button type="button" disabled={clipLocked} aria-pressed={item.enabled !== false}
                onClick={() => updateItem({ enabled: item.enabled === false })}>{item.enabled === false ? 'Ativar clipe' : 'Desativar clipe'}</button>}
              <button
                disabled={clipLocked}
                onClick={() => {
                  change({
                    ...timeline,
                    tracks: timeline.tracks.map((t) =>
                      t.kind === "marker" || t.kind === "mask"
                        ? t
                        : {
                            ...t,
                            [t.kind === "caption" ? "cues" : "clips"]: items(
                              t,
                            ).filter((i) => i.id !== item.id),
                          },
                    ),
                  });
                  setSelected(undefined);
                }}
              >
                <Trash2 size={15} /> Remover
              </button>
            </>
          ) : (
            <p>Selecione um clipe ou título para ajustar seus parâmetros.</p>
          )}
        </aside> : undefined}
      timelineToolbar={<header className="cv-timeline-controls">
          <h3>Timeline multipista</h3>
          <label>
            Cursor {Math.round((playhead / fps) * 100) / 100}s
            <input
              type="range"
              min={0}
              max={timeline.durationFrames - 1}
              value={Math.min(playhead, timeline.durationFrames - 1)}
              onChange={(e) => seek(Number(e.target.value))}
            />
          </label>
          {number(
            "Duração do projeto (s)",
            duration,
            Math.max(
              1,
              ...timeline.tracks.flatMap((t) =>
                items(t).map(
                  (i) =>
                    (i.timeline.startFrame + i.timeline.durationFrames) / fps,
                ),
              ),
            ),
            600,
            (v) => change({ ...timeline, durationFrames: Math.round(v * fps) }),
            1,
          )}
          <label>Tipo de faixa<select value={trackKind} disabled={locked} onChange={e => setTrackKind(e.target.value as typeof trackKind)}>
            <option value="video">Vídeo</option><option value="audio">Áudio</option><option value="overlay">Sobreposição</option><option value="caption">Texto / legendas</option>
          </select></label>
          <button
            disabled={locked || timeline.tracks.length >= 16}
            onClick={() =>
              change({
                ...timeline,
                tracks: [
                  ...timeline.tracks,
                  {
                    id: crypto.randomUUID(),
                    kind: trackKind,
                    name: `${{video:'Vídeo',audio:'Áudio',overlay:'Sobreposição',caption:'Texto'}[trackKind]} ${timeline.tracks.length + 1}`,
                    ...(trackKind === 'caption' ? { cues: [] } : { clips: [] }),
                    ...(['video','audio'].includes(trackKind) ? { muted: false } : {}),
                    locked: false,
                  },
                ],
              })
            }
          >
            <Plus size={15} /> Faixa
          </button>
          <button type="button" aria-pressed={snap} onClick={() => setSnap(v => !v)}>Snap</button>
          <label>Zoom<input type="range" aria-label="Zoom da timeline" min={1} max={4} step={0.25} value={zoom} onChange={e => setZoom(Number(e.target.value))}/></label>
          <label className="cv-autosave"><input type="checkbox" checked={autoSave} onChange={e => setAutoSave(e.target.checked)}/> Salvamento automático</label>
        </header>}
      timeline={<section className="cv-timeline">
        <details className="studio-fold cv-title-entry"><summary>Adicionar título ou chamada à ação</summary>
        <div className="cv-title-add">
          <Type size={17} />
          <input
            value={title}
            disabled={locked}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={1000}
            placeholder="Escreva um título ou chamada à ação…"
          />
          <button
            disabled={locked || !title.trim() || (timeline.tracks.length >= 16 && !timeline.tracks.some(row => row.kind === 'caption' && !row.locked))}
            onClick={() => {
              const id = crypto.randomUUID();
              const cue: Item = {
                id,
                text: title.trim(),
                timeline: {
                  startFrame: playhead,
                  durationFrames: Math.min(
                    Math.round(3 * fps),
                    timeline.durationFrames - playhead,
                  ),
                },
                style: {
                  fontFamily: "system",
                  color: "#ffffff",
                  fontSize: Math.max(
                    16,
                    Math.round(doc.composition.pages[0].width / 22),
                  ),
                  outlineWidth: 2,
                  maxLines: 3,
                },
                motion: {},
                keyframes: [],
              };
              const captions = (track?.kind === 'caption' && !track.locked ? track : timeline.tracks.find(row => row.kind === 'caption' && !row.locked));
              const caption = animate(cue, "slide", fps);
              change({
                ...timeline,
                tracks: captions ? timeline.tracks.map(row => row.id === captions.id ? { ...row, cues: [...items(row), caption] } : row) : [
                  ...timeline.tracks,
                  {
                    id: crypto.randomUUID(),
                    kind: "caption",
                    name: "Título / CTA",
                    cues: [caption],
                    locked: false,
                  },
                ],
              });
              selectItem(id);
              setTitle("");
            }}
          >
            <Plus size={15} /> Adicionar título
          </button>
        </div>
        </details>
        <details className="studio-fold cv-timeline-help"><summary>Ajuda da timeline</summary>
        <p className="vs-fine">
          As faixas inferiores são compostas sobre as anteriores. Sobreponha
          clipes e aplique fade para criar uma transição. Arraste um clipe para
          reposicioná-lo.
        </p>
        </details>
        <div className="cv-track-scroll"><div className="cv-tracks" style={{ width: `${zoom * 100}%` }}>
          <div className="cv-track cv-ruler"><span>Tempo</span><div>{Array.from({ length: 6 }, (_, i) => <span key={i}>{(duration * i / 5).toFixed(1)} s</span>)}</div></div>
          {timeline.tracks
            .filter((t) => t.kind !== "marker")
            .map((row) => (
              <div className="cv-track" key={row.id}>
                <div>
                  <strong>{row.name}</strong>
                  <button type="button" disabled={locked} aria-pressed={Boolean(row.locked)} aria-label={`${row.locked ? 'Desbloquear' : 'Bloquear'} faixa ${row.name}`} onClick={() => change({
                    ...timeline, tracks: timeline.tracks.map(track => track.id === row.id ? { ...track, locked: !track.locked } : track),
                  })}>{row.locked ? <Lock size={13}/> : <Unlock size={13}/>}</button>
                  {(row.kind === "video" || row.kind === "audio") && (
                    <button
                      disabled={locked || row.locked}
                      onClick={() =>
                        change({
                          ...timeline,
                          tracks: timeline.tracks.map((t) =>
                            t.id === row.id ? { ...t, muted: !t.muted } : t,
                          ),
                        })
                      }
                    >
                      {row.muted ? "Ativar áudio" : "Silenciar"}
                    </button>
                  )}
                </div>
                <div
                  className="cv-lane"
                  onDragOver={(e) => { if (!locked && !row.locked) e.preventDefault(); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (locked || row.locked) return;
                    const id = e.dataTransfer.getData("text/clicko-clip");
                    const box = e.currentTarget.getBoundingClientRect();
                    const frame = Math.round(
                      Math.max(
                        0,
                        Math.min(1, (e.clientX - box.left) / box.width),
                      ) * timeline.durationFrames,
                    );
                    const asset = visibleAssets.find(entry => entry.id === e.dataTransfer.getData('text/clicko-asset'));
                    if (asset) { void run(() => add(asset, { trackId: row.id, frame: snapFrame(frame, '', box.width) })); return; }
                    change(moveToTrack(timeline, id, row.id, snapFrame(frame, id, box.width)));
                  }}
                  onClick={e => { if (e.target !== e.currentTarget) return; const box = e.currentTarget.getBoundingClientRect();
                    seek(Math.round((e.clientX - box.left) / box.width * timeline.durationFrames)); }}
                >
                  <span
                    className="cv-playhead"
                    style={{
                      left: `${(playhead / timeline.durationFrames) * 100}%`,
                    }}
                  />
                  {items(row).map((clip) => <React.Fragment key={clip.id}>
                    <button
                      className={`cv-clip ${clip.id === selected ? "is-selected" : ""}`}
                      draggable={!locked && !row.locked && !clip.locked}
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/clicko-clip", clip.id)
                      }
                      disabled={busy}
                      style={{
                        left: `${(clip.timeline.startFrame / timeline.durationFrames) * 100}%`,
                        width: `${(clip.timeline.durationFrames / timeline.durationFrames) * 100}%`,
                      }}
                      onClick={() => selectItem(clip.id)}
                    >
                      {clip.text || clip.label}
                      <small>
                        {(clip.timeline.durationFrames / fps).toFixed(2)}s
                      </small>
                    </button>
                    {clip.id === selected && !locked && !row.locked && !clip.locked && !clip.keyframes?.length && row.kind !== 'caption' &&
                      (['start','end'] as const).map(edge => {
                        const frame = clip.timeline.startFrame + (edge === 'end' ? clip.timeline.durationFrames : 0);
                        return <button key={edge} type="button" className="cv-trim-handle" style={{ left: `${frame / timeline.durationFrames * 100}%` }}
                          aria-label={edge === 'start' ? 'Aparar início' : 'Aparar fim'}
                          title="Arraste para aparar; setas ajustam um quadro"
                          onPointerDown={e => {
                            e.currentTarget.setPointerCapture(e.pointerId);
                            trimPointer.current = { id: clip.id, edge, frame, pointer: e.pointerId, x: e.clientX, width: e.currentTarget.parentElement!.getBoundingClientRect().width };
                          }}
                          onPointerCancel={() => { trimPointer.current = null; }}
                          onPointerUp={e => {
                            const drag = trimPointer.current; trimPointer.current = null;
                            if (!drag || drag.pointer !== e.pointerId || drag.width <= 0 || Math.abs(e.clientX - drag.x) < 2) return;
                            const at = drag.frame + Math.round((e.clientX - drag.x) / drag.width * timeline.durationFrames);
                            change(trimClip(timeline, drag.id, drag.edge, snapFrame(at, drag.id, drag.width)));
                          }}
                          onKeyDown={e => {
                            if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
                            e.preventDefault();
                            change(trimClip(timeline, clip.id, edge, frame + (e.key === 'ArrowLeft' ? -1 : 1)));
                          }}/>;
                      })}
                  </React.Fragment>)}
                </div>
              </div>
            ))}
          {!timeline.tracks.length && (
            <p>Adicione um material para começar a montagem.</p>
          )}
        </div></div>
      </section>}
    />
    <StudioUtilityPanel title="Exportações de vídeo" open={exportsOpen} onClose={() => setExportsOpen(false)}>
      <p>MP4 · H.264 / AAC. A proporção da sequência é preservada. O motor local suporta até 1920 px no lado maior.</p>
      <fieldset disabled={locked || !runtime?.available} className="cv-export-options">
        <label>Resolução<select value={exportOptions.resolution} onChange={e => setExportOptions(v => ({ ...v, resolution: e.target.value as ExportOptions['resolution'] }))}>
          <option value="sequence">Da sequência · {doc.composition.pages[0].width} × {doc.composition.pages[0].height}</option>
          <option value="720p">HD · lado maior 1280 px</option><option value="1080p">Full HD · lado maior 1920 px</option>
        </select></label>
        <label>Quadros por segundo<select value={exportOptions.fps ?? ''} onChange={e => setExportOptions(v => ({ ...v, fps: e.target.value ? Number(e.target.value) as ExportOptions['fps'] : null }))}>
          <option value="">Da sequência · {fps.toFixed(2)} FPS</option>{[24,25,30,60].map(value => <option key={value} value={value}>{value} FPS</option>)}
        </select></label>
        <label>Bitrate de vídeo<select value={exportOptions.bitrateMbps} onChange={e => setExportOptions(v => ({ ...v, bitrateMbps: Number(e.target.value) as ExportOptions['bitrateMbps'] }))}>
          <option value={3}>Econômico · 3 Mbps</option><option value={6}>Equilibrado · 6 Mbps</option><option value={10}>Alta qualidade · 10 Mbps</option>
        </select></label>
        <label>Nome do arquivo<input maxLength={80} value={exportOptions.filename ?? ''} onChange={e => setExportOptions(v => ({ ...v, filename: e.target.value }))} placeholder="Nome do projeto (opcional)"/></label>
        <button type="button" className="vs-primary" disabled={!renderable} onClick={() => void run(async () => {
          const filename = exportOptions.filename?.trim() || null;
          if (filename && !/^[\p{L}\p{N}_ -]+$/u.test(filename)) throw new Error('Use letras, números, espaços, hífens ou sublinhados no nome.');
          await render({ ...exportOptions, filename });
        })}><Film size={15}/> Exportar MP4</button>
        {!renderable && <p>Adicione ou ative um elemento na montagem para exportar.</p>}
      </fieldset>
      {active(job) && <p role="status">Exportação em andamento · {Math.round(job!.progress)}%</p>}
      <p>Os arquivos concluídos são salvos na Biblioteca da Clicko.</p>
      {exportHistory.length ? <ul className="cv-export-history">{exportHistory.map(entry => {
        const asset = entry.status === 'succeeded' && typeof entry.result?.assetId === 'string' ? entry.result.assetId : undefined;
        return <li key={entry.id}><span>{new Date(entry.createdAt).toLocaleString('pt-BR')} · {entry.status === 'succeeded' ? 'Concluído' : entry.status === 'failed' ? 'Falhou' : entry.status === 'cancelled' ? 'Cancelado' : 'Em processamento'}</span>
          {asset && <><a href={videoOutputUrl(asset, activeAccount.workspaceId, activeClient?.id) + '&download=1'}><Download size={15}/> Baixar MP4</a><a href={studioCreationUrl(asset)} onClick={event => { if (!window.dispatchEvent(new Event('clicko:studio-before-leave', { cancelable: true }))) event.preventDefault(); }}>Ver na Biblioteca dos Studios</a></>}</li>;
      })}</ul> : <p>Nenhuma exportação registrada neste projeto.</p>}
    </StudioUtilityPanel>
    <StudioUtilityPanel title="Ferramentas de montagem assistida" open={assistanceOpen} onClose={() => setAssistanceOpen(false)}>
      <StudioKlicButton/><p>A conversa KLIC usa o projeto aberto. Os controles abaixo aplicam ferramentas à timeline salva.</p>
      <details className="vs-disclosure">
        <summary>Montagem assistida por IA · timeline FFmpeg</summary>
        <div className="vs-disclosure-body">
          <p>Aplica cortes, textos, sobreposições, fades e ajustes de áudio aos materiais vinculados. Não gera cenas, voz ou transcrições.</p>
          <CraftModelPicker workspaceId={doc.workspaceId} userId={userId} disabled={locked} onChange={setModel} />
          <label>Pedido de edição
            <textarea rows={2} maxLength={4000} value={instruction} disabled={locked}
              onChange={event => setInstruction(event.target.value)} placeholder="Ex.: encurte a abertura e adicione um título…" />
          </label>
          <button disabled={busy || active(job) || dirty || Boolean(recovery) || (!aiPending && (!model.available || !instruction.trim()))}
            onClick={() => void run(applyAI)}>{aiPending ? "Conferir mesmo pedido de IA" : "Aplicar à timeline salva"}</button>
          {aiPending && <small>Pedido preservado. Conferir reutiliza a mesma identidade; um resultado externo desconhecido exige conciliação, sem nova cobrança automática.</small>}
        </div>
      </details>
    </StudioUtilityPanel>
  </section>;
}
