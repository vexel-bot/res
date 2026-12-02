import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSceneRequest, newScene, readSceneAttempt, readVideoPlan, storyboardTemplate } from './videoProduction';

test('storyboard templates are editable plans, not generated media', () => {
  const scenes = storyboardTemplate('product', ['a','b','c'], 6);
  assert.equal(scenes.length, 3);
  assert.equal(scenes[2].transition, 'fade');
  assert.ok(scenes.every(scene => scene.reference === '' && scene.seconds === 6 && scene.prompt.length > 0));
  assert.equal(readVideoPlan({ scenes: [...scenes, scenes[0], { ...scenes[1], id:'d', seconds: -1 }] }).scenes.length, 3);
});
test('generation builds the real metered request without promising unsupported format knobs', () => {
  const scene = { ...newScene('a', 6), prompt: 'Uma cena', reference: 'image' };
  const capability = { available:true, durations:[4,6,8], referenceKinds:['image'], maxPromptLength:1000 };
  const payload = buildSceneRequest({ revision: 3 }, capability, scene, { style:'Natural', negative:'Sem texto' }, { id:'image', mediaType:'image/png' });
  assert.equal(payload.operation, 'generate_video');
  assert.equal(payload.expectedDocumentRevision, 3);
  assert.deepEqual(payload.referenceAssetIds, ['image']);
  assert.match(payload.prompt, /Evite: Sem texto/);
  assert.ok(!('aspectRatio' in payload));
  assert.throws(() => buildSceneRequest({ revision: 3 }, { ...capability, available:false }, scene, {style:'',negative:''}), /habilitado/);
  assert.throws(() => buildSceneRequest({ revision: 3 }, { ...capability, referenceKinds:[] }, scene, {style:'',negative:''}, {id:'image',mediaType:'image/png'}), /compatível/);
  assert.throws(() => buildSceneRequest({ revision: 3 }, capability, { ...scene, seconds: 7 }, {style:'',negative:''}), /duração/);
  const attempt = { key: '5ecba00e-ce70-4f24-8d96-ef5c9c7ab80a', documentId: 'doc-1', body: payload };
  assert.deepEqual(readSceneAttempt(JSON.stringify(attempt), 'doc-1'), attempt);
  assert.equal(readSceneAttempt(JSON.stringify(attempt), 'doc-2'), undefined);
  assert.equal(readSceneAttempt(JSON.stringify({ ...attempt, body: { ...payload, operation: 'plan' } }), 'doc-1'), undefined);
});
