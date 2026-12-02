import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { hasRenderableContent, motionProductionState, motionStageLabels, recoverableMotionOperation, isGeminiPlanOperation } from './motionProductionState';
import { MotionProductionStatus } from './MotionProductionStatus';
import { newLayer } from './localModel';
import type { AgentTask, LocalDocument } from './localApi';
import type { StudioGenerationJobRecord } from '../../api/productApi';

function document(content=false):LocalDocument {
  return {documentId:'doc',revision:1,composition:{pages:[{layers:content?[newLayer('text',1280,720,120)]:[]}],
    mediaTimeline:{durationFrames:120,frameRate:{numerator:24,denominator:1},tracks:[]}}} as unknown as LocalDocument;
}
function task(status:string,extra:Partial<AgentTask>={}):AgentTask {
  return {id:'task',documentId:'doc',documentRevision:1,status,role:'audiovisual',provider:'google.motion-gemini',...extra};
}
function render(status:string,extra:Partial<StudioGenerationJobRecord>={}):StudioGenerationJobRecord {
  return {id:'render',documentId:'doc',request:{documentRevision:1},status,...extra} as StudioGenerationJobRecord;
}
test('motion distinguishes all seven production stages and does not label a saved empty project as a video',()=>{
  const doc=document();
  assert.equal(hasRenderableContent(doc),false);
  assert.equal(motionProductionState({doc}),'empty');
  assert.equal(motionProductionState({doc,planning:true}),'planning');
  assert.equal(motionProductionState({doc,tasks:[task('running')]}),'planning');
  assert.equal(motionProductionState({doc,tasks:[task('failed')]}),'failed');
  assert.equal(motionProductionState({doc,planningFailure:true}),'failed');
  assert.equal(motionProductionState({doc,tasks:[task('succeeded',{result:{commands:[{id:'composition.replace',params:{}}],rationale:'fixture',state:'planned',inference:'fixture'}})]}),'review');
  const withContent=document(true);
  assert.equal(motionProductionState({doc:withContent}),'created');
  assert.equal(motionProductionState({doc:withContent,job:render('running')}),'rendering');
  assert.equal(motionProductionState({doc:withContent,job:render('succeeded'),download:'local-export'}),'completed');
  assert.equal(motionProductionState({doc,job:render('succeeded'),download:'old-export'}),'empty');
});
test('empty preview displays the exact requested failure copy, not a black canvas or video',()=>{
  const html=renderToStaticMarkup(<MotionProductionStatus stage="failed" placeholder/>);
  assert.match(html,/Geração não concluída\. Nenhuma cena foi criada\./);
  assert.match(html,/role="alert"/);
  assert.doesNotMatch(html,/<canvas|<video/);
  for(const stage of Object.keys(motionStageLabels) as (keyof typeof motionStageLabels)[])
    assert.ok(renderToStaticMarkup(<MotionProductionStatus stage={stage}/>).includes(motionStageLabels[stage]));
});
test('stale, foreign, edited and unapplied render states cannot advertise completion',()=>{
  const doc=document(true);
  assert.equal(motionProductionState({doc,tasks:[task('failed',{documentId:'other'})]}),'created');
  assert.equal(motionProductionState({doc,tasks:[task('failed',{documentRevision:2})]}),'created');
  assert.equal(motionProductionState({doc,tasks:[task('failed')],dirty:true}),'created');
  assert.equal(motionProductionState({doc,job:render('succeeded',{request:{documentRevision:2}}),download:'url'}),'created');
  assert.equal(motionProductionState({doc,job:render('succeeded'),download:'url',dirty:true}),'created');
  assert.equal(motionProductionState({doc,job:render('failed')}),'created');
});
test('hidden layers, muted media, markers and disabled clips are not renderable, but existing audio remains supported',()=>{
  const doc=document(true);
  doc.composition.pages[0].layers[0].visible=false;
  assert.equal(hasRenderableContent(doc),false);
  const timeline=doc.composition.mediaTimeline!;
  timeline.tracks=[{id:'media',name:'Audio',kind:'audio',muted:true,clips:[{id:'clip',timeline:{startFrame:0,durationFrames:120}}]}];
  assert.equal(hasRenderableContent(doc),false);
  timeline.tracks[0].muted=false;
  assert.equal(hasRenderableContent(doc),true);
  timeline.tracks[0].clips![0].enabled=false;
  assert.equal(hasRenderableContent(doc),false);
  timeline.tracks[0].clips![0].enabled=true;
  timeline.tracks[0].kind='marker';
  assert.equal(hasRenderableContent(doc),false);
});
test('opacity keyframes override base opacity and content outside the visible time range is not renderable',()=>{
  const doc=document(true);
  const layer=doc.composition.pages[0].layers[0];
  layer.properties.keyframes=[{property:'opacity',frame:0,value:0},{property:'opacity',frame:120,value:0}];
  assert.equal(hasRenderableContent(doc),false);
  layer.properties.keyframes[1].value=1;
  assert.equal(hasRenderableContent(doc),true);
  layer.properties.startFrame=120;
  assert.equal(hasRenderableContent(doc),false);
});
test('UI guards playback and export without removing save/recovery and never auto-authorizes Gemini',()=>{
  const source=readFileSync('src/studios/local/LocalProductionStudio.tsx','utf8');
  assert.match(source,/disabled=\{!renderable\|\|planningInProgress\}/);
  assert.match(source,/disabled=\{locked\|\|\(video&&!renderable\)\}/);
  assert.match(source,/video&&!renderable\?<MotionProductionStatus/);
  assert.match(source,/geminiRequestAuthorized, setGeminiRequestAuthorized\] = React.useState\(false\)/);
  assert.match(source,/Autorizo uma chamada Gemini gratuita para este pedido/);
  assert.match(source,/function save\(\)/);
  assert.match(source,/Rascunho local recuperado/);
  assert.match(source,/creativePlanAuthorized:plannerMode==='gemini_experimental'&&geminiRequestAuthorized/);
});
test('uncertain Gemini recovery never stores consent or repeats a POST, preserving the original lookup key',()=>{
  const pending={path:'/api/v1/studios/v1/documents/doc/agent-tasks',key:'original-key',body:{planner:'gemini_experimental',instruction:'fixture',creativePlanAuthorized:true}};
  const recovery=recoverableMotionOperation(pending)!;
  assert.equal(isGeminiPlanOperation(recovery),true);
  assert.equal(recovery.key,pending.key);
  assert.equal('creativePlanAuthorized' in recovery.body,false);
  assert.equal(pending.body.creativePlanAuthorized,true);
  const source=readFileSync('src/studios/local/LocalProductionStudio.tsx','utf8');
  const readOnly=source.slice(source.indexOf('if(isGeminiPlanOperation(pending)){'),source.indexOf('const result = await apiFetch<unknown>(pending.path'));
  assert.match(readOnly,/await localApi.tasks/);
  assert.match(readOnly,/row.requestKey===pending.key/);
  assert.doesNotMatch(readOnly,/method:|write\(|localApi.plan/);
  assert.match(source,/pending:recoverableMotionOperation\(value\)/);
  assert.match(source,/pending:recoverableMotionOperation\(pending\)/);
  const local={...pending,body:{planner:'deterministic'}};
  assert.equal(recoverableMotionOperation(local),local);
});
