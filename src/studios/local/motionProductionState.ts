import type { LocalDocument, AgentTask } from './localApi';
import type { StudioGenerationJobRecord } from '../../api/productApi';
import { valueAt } from './localModel';

export type MotionStage = 'empty' | 'planning' | 'failed' | 'review' | 'created' | 'rendering' | 'completed';
export const motionStageLabels: Record<MotionStage, string> = {
  empty:'Projeto vazio', planning:'Planejamento em andamento', failed:'Falha no planejamento',
  review:'Plano pronto para revisão', created:'Conteúdo criado', rendering:'Renderização em andamento', completed:'Vídeo concluído',
};

export function isGeminiPlanOperation(operation?:{path:string;body:unknown}):boolean {
  return !!operation?.path.endsWith('/agent-tasks')&&!!operation.body&&typeof operation.body==='object'&&
    (operation.body as Record<string,unknown>).planner==='gemini_experimental';
}
/** Recovery retains the request key/brief, never the authority to start inference. */
export function recoverableMotionOperation<T extends {path:string;body:unknown}>(operation:T|undefined):T|undefined {
  if(!operation||!isGeminiPlanOperation(operation))return operation;
  const body={...(operation.body as Record<string,unknown>)};
  delete body.creativePlanAuthorized;
  return {...operation,body};
}

export function hasRenderableContent(doc?: LocalDocument): boolean {
  if (!doc) return false;
  const duration=doc.composition.mediaTimeline?.durationFrames || 1;
  if(doc.composition.pages.some(page=>page.layers.some(layer=>{
    const start=layer.properties.startFrame||0;
    const last=Math.min(duration-start,layer.properties.durationFrames||duration)-1;
    if(!layer.visible||last<0)return false;
    const keys=layer.properties.keyframes||[];
    const samples=[0,last,...keys.filter(key=>key.property==='opacity'&&key.frame<=last).map(key=>key.frame)];
    return samples.some(frame=>valueAt(keys,'opacity',layer.opacity,frame)>0);
  })))return true;
  return !!doc.composition.mediaTimeline?.tracks.some(track=>!track.muted&&track.kind!=='marker'&&
    [...(track.clips||[]),...(track.cues||[])].some(item=>item.enabled!==false&&item.timeline.durationFrames>0&&
      item.timeline.startFrame<duration));
}

export function motionProductionState({doc,tasks=[],planning=false,planningFailure=false,job,download,dirty=false}:{
  doc?:LocalDocument;tasks?:AgentTask[];planning?:boolean;planningFailure?:boolean;
  job?:StudioGenerationJobRecord;download?:string;dirty?:boolean;
}):MotionStage {
  const content=hasRenderableContent(doc);
  const task=tasks.find(task=>task.documentId===doc?.documentId && task.documentRevision===doc?.revision);
  const currentJob=job?.documentId===doc?.documentId && job?.request?.documentRevision===doc?.revision ? job:undefined;
  if(currentJob&&!['succeeded','failed','cancelled'].includes(currentJob.status))return 'rendering';
  if(planning||task&&['running','cancel_requested'].includes(task.status))return 'planning';
  if(!dirty&&(planningFailure||task&&['failed','cancelled'].includes(task.status)))return 'failed';
  if(!dirty&&task?.status==='succeeded'&&!task.appliedRevision&&task.result?.commands?.length)return 'review';
  if(!dirty&&content&&currentJob?.status==='succeeded'&&download)return 'completed';
  return content?'created':'empty';
}
