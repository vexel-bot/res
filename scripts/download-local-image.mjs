/** Pin offline image weights. This does not start a provider or use an API key. */
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, rename, rmdir, stat, unlink } from 'node:fs/promises';
import { finished } from 'node:stream/promises';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../.codex-runtime/studio-local-image/', import.meta.url));
const weights = {
  filename: 'sd_turbo_q8_0.gguf',
  source: 'https://huggingface.co/samoudi/sd-turbo-gguf/resolve/0b5ee51e9a43b33b2d32865781719a85a2248c12/sd_turbo_q8_0.gguf',
  bytes: 2149136352,
  sha256: '604cfbd79e72706884027ea9e883c2daf9b243598b71daa19b15871f6d8dc15f',
};
const decoder = {
  filename: 'sd-turbo-vae.fp16.safetensors',
  source: 'https://huggingface.co/stabilityai/sd-turbo/resolve/b261bac6fd2cf515557d5d0707481eafa0485ec2/vae/diffusion_pytorch_model.fp16.safetensors',
  bytes: 167335342,
  sha256: '3e4c08995484ee61270175e9e7a072b66a6e4eeb5f0c266667fe1f45b90daf9a',
};
const length = async location => (await stat(location).catch(() => null))?.size;
async function checksum(location) {
  const hash = createHash('sha256');
  for await (const buffer of createReadStream(location)) hash.update(buffer);
  return hash.digest('hex');
}
const parallel = Number(process.env.CLICKO_IMAGE_DOWNLOAD_CONCURRENCY || 16);
if (!Number.isInteger(parallel) || parallel < 1 || parallel > 24) throw new Error('Local model download concurrency invalid');
async function install({ filename, source, bytes, sha256 }) {
  const file = path.join(root, filename);
  if (await length(file) === bytes && await checksum(file) === sha256) {
    console.log(`${filename}: SHA-256 verificado.`);
    return;
  }
  await mkdir(root, { recursive: true });
  const staging = await mkdtemp(path.join(root, 'download-'));
  const chunkSize = 16 * 1024 * 1024;
  const ranges = Array.from({ length: Math.ceil(bytes / chunkSize) }, (_, i) => ({
    path: path.join(staging, `chunk-${i}`), start: i * chunkSize, end: Math.min(bytes, (i + 1) * chunkSize) - 1,
  }));
  let next = 0;
  let complete = 0;
  async function worker() {
    for (let i = next++; i < ranges.length; i = next++) {
      const chunk = ranges[i];
      const curl = spawn(process.platform === 'win32' ? 'curl.exe' : 'curl', [
        '--fail', '--silent', '--location', '--retry', '2', '--max-time', '180', '--proto', '=https',
        '--range', `${chunk.start}-${chunk.end}`, '--max-filesize', String(chunk.end - chunk.start + 1),
        '--output', chunk.path, source,
      ], { windowsHide: true, stdio: 'ignore' });
      const [code] = await once(curl, 'exit');
      if (code || await length(chunk.path) !== chunk.end - chunk.start + 1) {
        throw new Error(`${filename}: falha ao baixar bloco ${i + 1}/${ranges.length}.`);
      }
      if (++complete % 12 === 0) console.log(`${filename}: ${complete}/${ranges.length} blocos.`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(parallel, ranges.length) }, worker));
  const assembled = path.join(staging, 'verified');
  const output = createWriteStream(assembled, { flags: 'wx' });
  const writing = finished(output);
  const hash = createHash('sha256');
  for (const chunk of ranges) {
    for await (const buffer of createReadStream(chunk.path)) {
      hash.update(buffer);
      if (!output.write(buffer)) await once(output, 'drain');
    }
  }
  output.end();
  await writing;
  if (await length(assembled) !== bytes || hash.digest('hex') !== sha256) throw new Error(`${filename}: integridade não confirmada.`);
  await rename(assembled, file);
  // Only remove individually named chunks created by this run.
  await Promise.all(ranges.map(chunk => unlink(chunk.path)));
  await rmdir(staging);
  console.log(`${filename}: baixado e verificado por SHA-256.`);
}
if (!process.argv.includes('--decoder-only')) await install(weights);
await install(decoder);
