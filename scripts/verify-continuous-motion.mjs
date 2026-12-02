/** Run only against a local DEV instance. Creates an editable project and a real export. */
import { writeFile } from 'node:fs/promises';

const port = Number(process.argv[2] || 3026);
const destination = process.argv[3];
if (!Number.isInteger(port) || !destination) throw new Error('usage: node scripts/verify-continuous-motion.mjs PORT OUTPUT.mp4');
const origin = 'http://127.0.0.1:' + port;
const health = await (await fetch(origin + '/api/ready')).json();
if (health.development?.status !== 'ready') throw new Error('Isolated DEV profile required');
const session = await fetch(origin + '/api/governance/auth/session');
const cookie = session.headers.get('set-cookie')?.split(';')[0];
if (!cookie) throw new Error('DEV session unavailable');
const api = origin + '/api/v1/studios/v1';
const headers = { cookie, 'Content-Type': 'application/json',
  'x-clicko-studio-module': 'create-video', 'x-clicko-client-id': 'client-ws-dev-clicko', 'x-workspace-id': 'ws-dev-clicko' };
async function request(path, body, key) {
  const res = await fetch(api + path, { method: body ? 'POST' : 'GET',
    headers: { ...headers, ...(key && { 'Idempotency-Key': key }) },
    ...(body && { body: JSON.stringify(body) }) });
  if (!res.ok) throw new Error(res.status + ' ' + path + ': ' + (await res.text()).slice(0, 600));
  return res.json();
}
const { workspace, client } = await request('/bridge/session');
const workspaceId = workspace.id;
const editorial = process.argv.includes('--editorial');
const title = editorial ? 'Motion Design · Ideias em movimento — versão 4' : 'A Força de uma Ideia';
const key = editorial ? 'motion-editorial-depth-ideias-v4' : 'motion-continuo-a-forca-de-uma-ideia-v2';
let doc = await request('/agents/projects', { workspaceId, title, contentType: 'video', width: 1080, height: 1920 }, key);
if (doc.title !== title) throw new Error('Unexpected project');
const base = '/documents/' + doc.documentId;
if (doc.revision === 1) {
  const instruction = editorial
    ? 'Crie motion design procedural contínuo sem áudio de 16 segundos com painéis em profundidade. “DESIGN EM MOVIMENTO” “RITMO & FORMA” “TIPO CINÉTICO” “METÁFORAS VISUAIS” “ESTRATÉGIA EM MOVIMENTO”'
    : 'Crie motion design procedural contínuo sem áudio de 35 segundos. ' +
      '“A FORÇA DE UMA IDEIA” “EXPANSÃO” “TRANSFORMAÇÃO” “CONSTRUÇÃO” “GRANDES TRANSFORMAÇÕES COMEÇAM COM UMA IDEIA.”';
  const task = await request(base + '/agent-tasks', { instruction, expectedRevision: doc.revision, planner: 'deterministic', durationSeconds: editorial ? 16 : 35 }, key + '-plan');
  const result = task.result || task;
  if (result.inference !== 'none' || !result.commands?.length) throw new Error('Local direction unavailable: ' + (task.errorCode || JSON.stringify(Object.keys(result))));
  doc = await request(base + '/agent-tasks/' + task.id + '/apply', { expectedRevision: doc.revision }, key + '-apply');
}
doc = await request(base);
const production = doc.composition.narrative.localProduction;
const layers = doc.composition.pages[0].layers;
if (production.executionScope !== 'visual_only' || production.scenes.length !== 5 || !layers.length || layers.some(layer => layer.kind === 'image'))
  throw new Error('Unexpected stored composition');
console.log(JSON.stringify({ documentId: doc.documentId, revision: doc.revision, scenes: production.scenes.length,
  layers: layers.length, keyframes: layers.reduce((sum, layer) => sum + layer.properties.keyframes.length, 0) }));
let job = await request('/video' + base + '/render-jobs', { expectedRevision: doc.revision,
  export: { resolution: 'sequence', fps: 30, bitrateMbps: 10, filename: editorial ? 'Ideias em movimento' : 'A Força de uma Ideia' } }, key + '-render');
let last;
const deadline = Date.now() + 1_200_000;
while (!['succeeded', 'failed', 'cancelled'].includes(job.status) && Date.now() < deadline) {
  if (last !== job.status + job.progress) console.log(JSON.stringify({ jobId: job.id, status: job.status, progress: job.progress }));
  last = job.status + job.progress;
  await new Promise(resolve => setTimeout(resolve, 3000));
  try {
    job = await request('/jobs/' + job.id);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    // A dropped polling socket must not submit a second render.
    console.warn('Polling connection interrupted; continuing with the same job');
  }
}
if (job.status !== 'succeeded') throw new Error('Render: ' + job.status + ' ' + (job.errorCode || ''));
const assetId = job.result.assetId;
const query = new URLSearchParams({ workspaceId: 'ws-dev-clicko', clientId: client?.id || 'client-ws-dev-clicko' });
const url = api + '/video/library/' + assetId + '/content?' + query;
const media = await fetch(url, { headers });
if (!media.ok) throw new Error('Library MP4 unavailable: ' + media.status);
await writeFile(destination, Buffer.from(await media.arrayBuffer()));
console.log(JSON.stringify({ documentId: doc.documentId, jobId: job.id, assetId, url, destination }));
