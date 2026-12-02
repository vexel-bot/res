import type { StudioGenerationJobRecord } from '../../api/productApi';
import type { CraftDocument } from '../craft/craftApi';

export type StoryScene = { id: string; prompt: string; seconds: number; reference: string; transition: 'cut' | 'fade' };
export type VideoPlan = { negative: string; platform: string; scenes: StoryScene[] };
export type GenerationCapabilities = { available: boolean; reason?: string; model?: string; provider?: string; durations?: number[]; referenceKinds?: string[]; maxPromptLength?: number; output?: string };
export type SceneRequest = {
  schemaVersion: 'studio.editing-ai-request.v1'; operation: 'generate_video';
  expectedDocumentRevision: number; prompt: string; durationSeconds: number; referenceAssetIds: string[];
};
export type SceneAttempt = { key: string; documentId: string; body: SceneRequest };
export function readSceneAttempt(raw: string | null, documentId: string): SceneAttempt | undefined {
  if (!raw || raw.length > 100_000) return undefined;
  try {
    const value = JSON.parse(raw);
    const body = value?.body;
    if (value?.documentId === documentId && typeof value.key === 'string' && /^[\da-f-]{36}$/i.test(value.key)
      && body?.schemaVersion === 'studio.editing-ai-request.v1' && body.operation === 'generate_video'
      && Number.isInteger(body.expectedDocumentRevision) && body.expectedDocumentRevision >= 1
      && Number.isInteger(body.durationSeconds) && body.durationSeconds >= 1 && body.durationSeconds <= 10
      && typeof body.prompt === 'string' && body.prompt.trim().length > 0 && body.prompt.length <= 12000
      && Array.isArray(body.referenceAssetIds) && body.referenceAssetIds.length <= 1
      && body.referenceAssetIds.every((id: unknown) => typeof id === 'string' && id.length > 0)) {
      return { key: value.key, documentId, body: {
        schemaVersion: body.schemaVersion, operation: body.operation, expectedDocumentRevision: body.expectedDocumentRevision,
        durationSeconds: body.durationSeconds, prompt: body.prompt, referenceAssetIds: body.referenceAssetIds,
      } };
    }
  } catch { /* Ignore corrupted or incompatible drafts. */ }
}
export const newScene = (id: string, seconds = 4): StoryScene => ({ id, prompt: '', seconds, reference: '', transition: 'cut' });
export const emptyVideoPlan = (): VideoPlan => ({ negative: '', platform: '', scenes: [] });
export function storyboardTemplate(kind: 'product' | 'story', ids: [string, string, string], seconds: number): StoryScene[] {
  const prompts = kind === 'product'
    ? ['Apresente o produto e o problema que ele resolve.', 'Mostre o produto em uso e seu benefício principal.', 'Finalize com a oferta e uma chamada à ação.']
    : ['Estabeleça o cenário e apresente o assunto.', 'Desenvolva a ação principal com um detalhe visual.', 'Encerre com a mensagem que deve ficar na memória.'];
  return prompts.map((prompt, index) => ({ ...newScene(ids[index], seconds), prompt, transition: index === 2 ? 'fade' : 'cut' }));
}

export function readVideoPlan(raw: unknown): VideoPlan {
  if (!raw || typeof raw !== 'object') return emptyVideoPlan();
  const value = raw as Partial<VideoPlan>;
  const ids = new Set<string>();
  return {
    negative: typeof value.negative === 'string' ? value.negative.slice(0, 2000) : '',
    platform: typeof value.platform === 'string' ? value.platform.slice(0, 60) : '',
    scenes: (Array.isArray(value.scenes) ? value.scenes : []).filter(s => {
      if (!s || typeof s.id !== 'string' || !s.id || ids.has(s.id) || typeof s.prompt !== 'string'
        || !Number.isInteger(s.seconds) || s.seconds < 1 || s.seconds > 600) return false;
      ids.add(s.id);
      return true;
    }).slice(0, 20).map(s => ({
      id: s.id, prompt: s.prompt.slice(0, 4000), seconds: s.seconds,
      reference: typeof s.reference === 'string' ? s.reference : '', transition: s.transition === 'fade' ? 'fade' : 'cut',
    })),
  };
}

export function withVideoPlan<T extends { composition: CraftDocument['composition'] }>(doc: T, plan: VideoPlan): T {
  return { ...doc, composition: { ...doc.composition, narrative: { ...doc.composition.narrative, videoProduction: readVideoPlan(plan) } } };
}

export function buildSceneRequest(doc: Pick<CraftDocument, 'revision'>, capability: GenerationCapabilities, scene: StoryScene,
  direction: { style: string; negative: string }, reference?: { id: string; mediaType?: string | null }): SceneRequest {
  if (!capability.available) throw new Error('Nenhum provedor de vídeo habilitado neste ambiente.');
  if (!capability.durations?.includes(scene.seconds)) throw new Error('Escolha uma duração aceita pelo modelo.');
  if (!scene.prompt.trim()) throw new Error('Descreva a cena antes de gerar.');
  if (scene.reference && (reference?.id !== scene.reference || !capability.referenceKinds?.includes(reference.mediaType?.split('/')[0] || ''))) {
    throw new Error('A referência não é compatível com este modelo.');
  }
  const prompt = [scene.prompt.trim(), direction.style.trim() && `Estilo visual: ${direction.style.trim()}.`,
    direction.negative.trim() && `Evite: ${direction.negative.trim()}.`].filter(Boolean).join('\n\n');
  if (prompt.length > (capability.maxPromptLength || 0)) throw new Error('O texto completo ultrapassa o limite do modelo. Encurte o prompt ou as instruções.');
  return { schemaVersion: 'studio.editing-ai-request.v1', operation: 'generate_video', expectedDocumentRevision: doc.revision,
    prompt, durationSeconds: scene.seconds, referenceAssetIds: scene.reference ? [scene.reference] : [] };
}

export const isSceneJob = (job: StudioGenerationJobRecord) => {
  const request = job.request?.input as { operation?: string } | undefined;
  return ['editing_ai', 'editing_gemini'].includes(job.jobType) && (request?.operation === 'generate_video' || request?.operation === 'edit_video');
};
export const isFinishedVideoJob = (job: StudioGenerationJobRecord) => ['succeeded', 'failed', 'cancelled'].includes(job.status);
