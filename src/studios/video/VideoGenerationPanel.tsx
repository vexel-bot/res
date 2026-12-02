import React from 'react';
import { Film, Plus, RefreshCw, Sparkles, Upload, X } from 'lucide-react';
import { APIError, apiFetch } from '../../api';
import { productApi, type AssetRecord, type StudioGenerationJobRecord } from '../../api/productApi';
import { ClickoSelectMenu } from '../../components/ClickoSelectMenu';
import type { CraftDocument } from '../craft/craftApi';
import { readStudioSession, writeStudioSession } from '../studioSession';
import { buildSceneRequest, isFinishedVideoJob, isSceneJob, newScene, readSceneAttempt, storyboardTemplate, type GenerationCapabilities, type SceneAttempt, type StoryScene, type VideoPlan } from './videoProduction';
import { JOB_LABELS, jobProgress } from './videoModel';
import { studioCreationUrl } from '../library/studioLibrary';

const base = '/api/v1/studios/v1';
const post = (body: unknown, key?: string): RequestInit => ({ method: 'POST', body: JSON.stringify(body), headers: key ? { 'Idempotency-Key': key } : undefined });
const assetOf = (job?: StudioGenerationJobRecord) => job?.status === 'succeeded' && typeof job.result?.assetId === 'string' ? job.result.assetId : undefined;
const eligible = (asset: AssetRecord, doc?: CraftDocument) =>
  doc?.assets.some(ref => ref.id === asset.id && ref.rightsStatus === 'verified') ||
  (Boolean((asset.metadata?.editingResource as { usageEvidence?: string } | undefined)?.usageEvidence) &&
    (!asset.metadata?.derivation || asset.metadata.visualReview === 'passed'));

export function VideoGenerationPanel({ doc, workspaceId, userId, plan, style, idea, assets, disabled, dirty, onPlan, onAsset, onDocument, onEditor }: {
  doc?: CraftDocument; workspaceId: string; userId: string; plan: VideoPlan; style: string; idea: string; assets: AssetRecord[];
  disabled: boolean; dirty: boolean; onPlan: (plan: VideoPlan) => void; onAsset: (asset: AssetRecord) => void;
  onDocument: (doc: CraftDocument) => void; onEditor: () => void;
}) {
  const [capability, setCapability] = React.useState<GenerationCapabilities>();
  const [catalogError, setCatalogError] = React.useState(false);
  const [refresh, setRefresh] = React.useState(0);
  const [jobs, setJobs] = React.useState<StudioGenerationJobRecord[]>([]);
  const [selected, setSelected] = React.useState<string>(() => new URLSearchParams(window.location.search).get('job') || undefined);
  const [url, setUrl] = React.useState<string>();
  const [previewError, setPreviewError] = React.useState('');
  const [review, setReview] = React.useState('');
  const [reviewedAsset, setReviewedAsset] = React.useState<AssetRecord>();
  const [sceneForReuse, setSceneForReuse] = React.useState('');
  const [rights, setRights] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const inFlight = React.useRef(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const requestKey = JSON.stringify(['video-scene-pending', userId, workspaceId, doc?.documentId || 'draft']);
  const recoveryKey = 'clicko:video-generation:v1:' + requestKey;
  const [attempt, setAttempt] = React.useState<SceneAttempt | undefined>(() => {
    if (!doc) return undefined;
    try {
      const stored = readSceneAttempt(localStorage.getItem(recoveryKey), doc.documentId);
      if (stored) return stored;
    } catch { /* Restricted storage is handled before submitting a request. */ }
    return readSceneAttempt(JSON.stringify(readStudioSession<SceneAttempt>(requestKey) ?? null), doc.documentId);
  });
  const activeJobs = jobs.filter(job => !isFinishedVideoJob(job));
  const activeIds = activeJobs.map(job => job.id).join('|');
  const chosenJob = jobs.find(job => job.id === selected);
  const previewAsset = assetOf(chosenJob);
  const allowedRefs = assets.filter(asset => /^(image|video)\//.test(asset.mediaType || '') && eligible(asset, doc) &&
    (!capability?.available || capability.referenceKinds?.includes(asset.mediaType!.split('/')[0])));
  const approved = reviewedAsset || assets.find(asset => asset.id === previewAsset && asset.metadata?.visualReview === 'passed');
  const locked = disabled || busy;
  const source = doc && `${base}/documents/${encodeURIComponent(doc.documentId)}`;
  const updateJob = (job: StudioGenerationJobRecord) => setJobs(old => [job, ...old.filter(j => j.id !== job.id)].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));

  React.useEffect(() => {
    const controller = new AbortController();
    setCatalogError(false);
    setCapability(undefined);
    void apiFetch<GenerationCapabilities>(`${base}/video/generation-capabilities`, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setCapability(value);
    }).catch(() => { if (!controller.signal.aborted) setCatalogError(true); });
    return () => controller.abort();
  }, [refresh]);
  React.useEffect(() => {
    if (!doc) return;
    let alive = true;
    const requested = new URLSearchParams(window.location.search).get('job');
    const reads = ['editing_ai', 'editing_gemini'].map(jobType => productApi.studioGenerationJobs(workspaceId, { documentId: doc.documentId, jobType, limit: 30 }));
    if (requested) reads.push(productApi.studioGenerationJob(requested).then(job => job.documentId === doc.documentId ? [job] : []).catch(() => []));
    void Promise.all(reads)
      .then(results => {
        if (!alive) return;
        setJobs(old => [...new Map([...results.flat().filter(isSceneJob), ...old].map(j => [j.id, j])).values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      }).catch(() => { if (alive) setError('Não foi possível carregar o histórico de gerações.'); });
    return () => { alive = false; };
  }, [workspaceId, doc?.documentId, refresh]);
  React.useEffect(() => {
    if (!activeIds) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      const ids = activeIds.split('|');
      const results = await Promise.allSettled(ids.map(id => productApi.studioGenerationJob(id)));
      if (!alive) return;
      results.forEach(result => { if (result.status === 'fulfilled') updateJob(result.value); });
      if (results.some(result => result.status === 'rejected')) setNotice('A consulta falhou. O pedido permanece registrado e será consultado novamente.');
      if (results.some(result => result.status === 'rejected' || !isFinishedVideoJob(result.value))) timer = setTimeout(poll, 2500);
    }
    timer = setTimeout(poll, 1800);
    return () => { alive = false; clearTimeout(timer); };
  }, [activeIds]);
  React.useEffect(() => {
    setUrl(undefined); setPreviewError(''); setReview(''); setReviewedAsset(undefined);
    if (!previewAsset) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void productApi.studioAssetBlob(previewAsset, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      if (!blob.type.startsWith('video/')) throw new Error('O resultado não é um arquivo de vídeo.');
      objectUrl = URL.createObjectURL(blob); setUrl(objectUrl);
    }).catch(cause => { if (!controller.signal.aborted) setPreviewError(cause instanceof Error ? cause.message : 'Não foi possível carregar a prévia.'); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [previewAsset, refresh]);
  React.useEffect(() => {
    const beforeLeave = (event: Event) => {
      if (inFlight.current) { event.preventDefault(); setNotice('Aguarde a confirmação desta operação.'); }
    };
    window.addEventListener('clicko:studio-before-leave', beforeLeave);
    window.addEventListener('beforeunload', preventUnload);
    function preventUnload(event: BeforeUnloadEvent) { if (inFlight.current) { event.preventDefault(); event.returnValue = ''; } }
    return () => { window.removeEventListener('clicko:studio-before-leave', beforeLeave); window.removeEventListener('beforeunload', preventUnload); };
  }, []);

  function saveAttempt(value: SceneAttempt | undefined) {
    if (value) {
      try { localStorage.setItem(recoveryKey, JSON.stringify(value)); }
      catch { throw new Error('O navegador não pôde guardar a recuperação do pedido. Nenhuma geração foi enviada.'); }
    } else {
      try { localStorage.removeItem(recoveryKey); } catch { /* A retained key can only replay the same job. */ }
      writeStudioSession(requestKey, null);
    }
    setAttempt(value);
  }
  async function run(task: () => Promise<unknown>) {
    if (inFlight.current || disabled) return;
    inFlight.current = true; setBusy(true); setError(''); setNotice('');
    try { await task(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível concluir a operação.'); }
    finally { inFlight.current = false; setBusy(false); }
  }
  async function submit(scene?: StoryScene) {
    if (!doc || !source) return;
    let request = attempt;
    if (request) {
      if (!window.confirm('Conferir o mesmo pedido? Se ele não chegou ao servidor, esta operação poderá enviá-lo com a chave original.')) return;
      saveAttempt(request);
    } else {
      if (dirty || !scene || !capability?.available || activeJobs.length) return;
      const reference = allowedRefs.find(asset => asset.id === scene.reference);
      const draft = buildSceneRequest(doc, capability, scene, { style, negative: plan.negative }, reference);
      if (!window.confirm('Enviar esta cena ao provedor configurado? A geração pode consumir minutos e orçamento.')) return;
      let current = doc;
      if (reference && !doc.assets.some(ref => ref.id === reference.id && ref.rightsStatus === 'verified')) {
        current = await apiFetch<CraftDocument>(source + '/editing-resources', post({ expectedDocumentRevision: doc.revision, assetId: reference.id }));
        onDocument(current);
      }
      request = { key: crypto.randomUUID(), documentId: doc.documentId, body: { ...draft, expectedDocumentRevision: current.revision } };
      saveAttempt(request);
    }
    if (request.documentId !== doc.documentId || request.body?.operation !== 'generate_video') throw new Error('Pedido incompatível com este projeto.');
    try {
      const job = await apiFetch<StudioGenerationJobRecord>(source + '/editing-ai-jobs', post(request.body, request.key));
      updateJob(job); saveAttempt(undefined);
      setNotice('Cena solicitada. Acompanhe o resultado no histórico.');
    } catch (cause) {
      if (cause instanceof APIError && [400, 401, 403, 404, 422].includes(cause.status)) saveAttempt(undefined);
      else setNotice('O resultado do envio não foi confirmado. Confira o mesmo pedido antes de tentar outra geração.');
      throw cause;
    }
  }
  function changeScene(id: string, changes: Partial<StoryScene>) {
    onPlan({ ...plan, scenes: plan.scenes.map(scene => scene.id === id ? { ...scene, ...changes } : scene) });
  }
  async function uploadReference(file?: File) {
    if (!file || !rights) return;
    const kind = file.type.split('/')[0];
    if (!['video', 'image'].includes(kind)) throw new Error('Selecione uma imagem ou um vídeo.');
    const body = new FormData();
    body.set('workspace_id', workspaceId); body.set('title', file.name);
    body.set('metadata', JSON.stringify({ kind, usageEvidence: 'Direito de uso confirmado pelo responsável pelo envio.' }));
    body.set('file', file);
    onAsset(await apiFetch<AssetRecord>(`${base}/editing/resources/upload`, { method: 'POST', body }));
    setNotice('Referência disponível para seleção nas cenas.'); setRights(false);
  }
  async function approve() {
    if (!previewAsset || !chosenJob || !url || review.trim().length < 5) return;
    const checksum = chosenJob.result?.checksumSha256;
    if (typeof checksum !== 'string') throw new Error('O servidor não informou a verificação do arquivo.');
    const asset = await apiFetch<AssetRecord>(`${base}/editing/resources/${encodeURIComponent(previewAsset)}/review`, post({ checksum, result: 'passed', observation: review.trim() }));
    onAsset(asset); setReviewedAsset(asset); setNotice('Material revisado e disponível para reutilização.');
  }
  const draftDurations = Array.from({ length: 10 }, (_, i) => i + 1);
  return <section className="vp-generation" aria-label="Storyboard e geração de vídeo">
    <header><div><span className="vs-step-label">PLANO DE CENAS</span><h3>Storyboard</h3><p>Planeje uma cena por vez. As transições são notas para a montagem.</p></div>
      <button type="button" disabled={locked || plan.scenes.length >= 20} onClick={() => onPlan({ ...plan, scenes: [...plan.scenes, { ...newScene(crypto.randomUUID(), capability?.durations?.[0]), prompt: plan.scenes.length ? '' : idea }] })}><Plus size={16}/> Adicionar cena</button>
    </header>
    <div className="vp-availability" role="status"><Sparkles size={17}/><div>
      <strong>{capability?.available ? `${capability.provider} · ${capability.model}` : catalogError ? 'Não foi possível verificar a geração' : capability ? 'Geração indisponível neste ambiente' : 'Consultando disponibilidade…'}</strong>
      <small>{capability?.available ? (capability.output || 'Resolução, proporção e FPS seguem o adaptador configurado.')
        : capability?.reason === 'video_generation_budget_not_configured' ? 'O orçamento de testes deste ambiente não está habilitado. O editor local continua disponível.'
        : 'Você pode salvar o storyboard, importar materiais e editar sem IA.'}</small>
    </div><button type="button" aria-label="Atualizar disponibilidade" title="Atualizar disponibilidade" disabled={locked} onClick={() => setRefresh(v => v + 1)}><RefreshCw size={15}/></button></div>
    {!plan.scenes.length && <div className="vp-empty"><p>Adicione uma cena ou comece com um roteiro editável. Nenhum modelo de IA será chamado.</p>
      <div className="vp-scene-fields">{([['story', 'História em três cenas'], ['product', 'Demonstração de produto']] as const).map(([kind,label]) =>
        <button type="button" key={kind} disabled={locked} onClick={() => onPlan({ ...plan, scenes: storyboardTemplate(kind,
          [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()], capability?.durations?.[0] ?? 4) })}>{label}</button>)}</div>
    </div>}
    {plan.scenes.map((scene, index) => {
      const durations = capability?.durations || draftDurations;
      const options = [...new Set([...durations, scene.seconds])].sort((a, b) => a - b);
      return <fieldset className="vp-scene" key={scene.id} disabled={locked || Boolean(attempt)}>
        <div><strong>Cena {String(index + 1).padStart(2, '0')}</strong><button type="button" aria-label={`Remover cena ${index + 1}`} onClick={() => onPlan({ ...plan, scenes: plan.scenes.filter(s => s.id !== scene.id) })}><X size={16}/></button></div>
        <label>Prompt da cena<textarea rows={3} maxLength={4000} value={scene.prompt} onChange={e => changeScene(scene.id, { prompt: e.target.value })} placeholder="Descreva a ação, a câmera e o ambiente."/></label>
        <div className="vp-scene-fields">
          <ClickoSelectMenu label="Duração da cena" value={String(scene.seconds)} options={options.map(s => [String(s), `${s} s${durations.includes(s) ? '' : ' · fora do limite do modelo'}`])} onChange={s => changeScene(scene.id, { seconds: Number(s) })}/>
          <ClickoSelectMenu label="Transição planejada" value={scene.transition} options={[["cut", "Corte direto"], ["fade", "Dissolver"]]} onChange={transition => changeScene(scene.id, { transition: transition === 'fade' ? 'fade' : 'cut' })}/>
        </div>
        <label>Referência visual<select value={scene.reference} onChange={e => changeScene(scene.id, { reference: e.target.value })}>
          <option value="">Sem referência</option>
          {scene.reference && !allowedRefs.some(asset => asset.id === scene.reference) && <option value={scene.reference}>Referência não disponível</option>}
          {allowedRefs.map(asset => <option key={asset.id} value={asset.id}>{asset.title}</option>)}
        </select></label>
        {capability?.available && <button type="button" className="vs-primary" disabled={!doc || dirty || !scene.prompt.trim() || !durations.includes(scene.seconds) || activeJobs.length > 0} onClick={() => void run(() => submit(scene))}><Sparkles size={15}/> Gerar esta cena</button>}
      </fieldset>;
    })}
    {capability?.available && (!doc || dirty) && <p className="vs-fine">Salve o projeto e as alterações do storyboard antes de gerar.</p>}
    <details className="studio-fold"><summary>Referências e instruções avançadas</summary>
      <label>O que evitar<textarea rows={2} maxLength={2000} value={plan.negative} disabled={locked} onChange={e => onPlan({ ...plan, negative: e.target.value })} placeholder="Ex.: cortes bruscos ou elementos fora da marca."/></label>
      <label className="vp-check"><input type="checkbox" checked={rights} onChange={e => setRights(e.target.checked)} disabled={locked}/> Confirmo o direito de uso do arquivo.</label>
      <label><Upload size={15}/> Enviar imagem ou vídeo de referência<input type="file" accept="image/*,video/*" disabled={!rights || locked} onChange={event => {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void run(() => uploadReference(file));
      }}/></label>
      <p className="vs-fine">O arquivo fica na biblioteca do ambiente. Só será enviado a um provedor ao confirmar a geração e se o modelo aceitar esse tipo de referência.</p>
    </details>
    {attempt && <button type="button" disabled={locked} onClick={() => void run(() => submit())}>Conferir mesmo pedido pendente</button>}
    {error && <p role="alert" className="vs-banner">{error}</p>}{notice && <p role="status">{notice}</p>}
    <section className="vp-history" aria-label="Histórico de gerações"><h3><Film size={17}/> Histórico de gerações</h3>
      {!jobs.length ? <p className="vp-empty">As cenas solicitadas neste projeto aparecerão aqui.</p> : <ul>{jobs.map(job => <li key={job.id}>
        <div><strong>{JOB_LABELS[job.status] || job.status}</strong><small>{new Date(job.createdAt).toLocaleString('pt-BR')}</small></div>
        {!isFinishedVideoJob(job) && <><progress aria-label="Progresso da geração" value={jobProgress(job)} max={100}/>
          <button type="button" disabled={locked || job.status === 'cancel_requested'} onClick={() => void run(async () => updateJob(await productApi.cancelStudioGenerationJob(job.id)))}>Cancelar</button></>}
        {job.errorMessage && <small>{job.errorMessage}</small>}
        {assetOf(job) && <button type="button" aria-pressed={selected === job.id} onClick={() => setSelected(job.id)}>Ver prévia</button>}
      </li>)}</ul>}
      {previewAsset && !url && (previewError ? <p role="alert">{previewError} <button type="button" onClick={() => setRefresh(v => v + 1)}>Tentar prévia novamente</button></p>
        : <p role="status">Carregando arquivo da prévia…</p>)}
      {url && <div className="vp-output"><video src={url} controls playsInline preload="metadata"/>
        <a href={url} download="clicko-cena.mp4">Baixar cena</a>
        {previewAsset && <a href={studioCreationUrl(previewAsset)} onClick={event => { if (!window.dispatchEvent(new Event('clicko:studio-before-leave', { cancelable: true }))) event.preventDefault(); }}>Ver na Biblioteca dos Studios</a>}
        {approved ? <div className="vp-scene-fields">
          <ClickoSelectMenu label="Reutilizar na cena" value={sceneForReuse} options={[["", "Selecione uma cena"], ...plan.scenes.map((s, i): [string, string] => [s.id, `Cena ${i + 1}`])]} onChange={setSceneForReuse}/>
          <button type="button" disabled={!plan.scenes.some(scene => scene.id === sceneForReuse) || locked || !allowedRefs.some(asset => asset.id === approved.id)} onClick={() => changeScene(sceneForReuse, { reference: approved.id })}>Usar como referência</button>
          <button type="button" disabled={locked} onClick={onEditor}>Abrir editor</button>
        </div> : <div><label>Observação da revisão<input value={review} onChange={e => setReview(e.target.value)} maxLength={1000} placeholder="Assista e registre o que foi verificado."/></label>
          <button type="button" disabled={locked || review.trim().length < 5} onClick={() => void run(approve)}>Aprovar para reutilizar</button></div>}
      </div>}
    </section>
  </section>;
}
