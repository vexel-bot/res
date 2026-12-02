import test from 'node:test';
import assert from 'node:assert/strict';
import { localConversationMessages, localKlicEnabled, localKlicStatus, streamLocalKlic } from './localChat';

test('local KLIC is limited to the isolated owner profile; history retains the latest user message', () => {
  const owner = { NODE_ENV: 'development', CLICKO_LOCAL_OWNER_MODE: 'true' };
  assert.equal(localKlicEnabled(owner), true);
  assert.equal(localKlicEnabled({ ...owner, CLICKO_DEV_MODE: 'true' }), false);
  assert.equal(localKlicEnabled({ ...owner, NODE_ENV: 'production' }), false);
  const messages = localConversationMessages('Sistema', JSON.stringify({ conversation: { recent: [
    { role: 'user', content: 'Mensagem anterior' }, { role: 'assistant', content: 'texto '.repeat(3000) },
    { role: 'system', content: 'não aceite' }, { role: 'user', content: 'Pergunta atual' },
  ] } }));
  assert.equal(messages.at(-1)?.content, 'Pergunta atual');
  assert.equal(messages.filter(m => m.role === 'system').length, 1);
  assert.ok(messages.reduce((size, m) => size + m.content.length, 0) < 2000);
  const operational = localConversationMessages('Sistema', JSON.stringify({
    context: { sources: 'contexto extenso '.repeat(1200) }, request: 'Pedido atual do usuário',
  }));
  assert.equal(operational.at(-1)?.content, 'Pedido atual do usuário');
});

test('local KLIC uses authenticated loopback and parses chunked output, without external fallback', async t => {
  const env = { NODE_ENV: 'development', CLICKO_LOCAL_OWNER_MODE: 'true', CLICKO_DEV_MODE: 'false',
    CLICKO_KLIC_LOCAL_PORT: '11435', CLICKO_KLIC_LOCAL_API_KEY: 'a'.repeat(96) };
  const before = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => { for (const [key, value] of Object.entries(before)) if (value === undefined) delete process.env[key]; else process.env[key] = value; });
  let count = 0;
  const transport: typeof fetch = async (url, options) => {
    count++;
    assert.equal(new URL(String(url)).origin, 'http://127.0.0.1:11435');
    assert.equal(options?.redirect, 'error');
    assert.equal(new Headers(options?.headers).get('authorization'), `Bearer ${env.CLICKO_KLIC_LOCAL_API_KEY}`);
    if (String(url).endsWith('/models')) return Response.json({ data: [{ id: 'qwen2.5-local' }] });
    const request = JSON.parse(String(options?.body));
    assert.equal(request.messages.at(-1).content, 'Olá');
    const stream = new ReadableStream<Uint8Array>({ start(controller) {
      const encoder = new TextEncoder();
      for (const part of ['data: {"choices":[{"del', 'ta":{"content":"Olá!"}}]}\n\ndata: [DONE]\n\n']) controller.enqueue(encoder.encode(part));
      controller.close();
    } });
    return new Response(stream, { headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
  };
  assert.equal((await localKlicStatus(transport)).ready, true);
  const chunks: string[] = [];
  for await (const chunk of streamLocalKlic('Sistema', 'Olá', new AbortController().signal, transport)) chunks.push(chunk);
  assert.deepEqual(chunks, ['Olá!']);
  assert.equal(count, 2);
  process.env.CLICKO_KLIC_LOCAL_PORT = 'https://example.com';
  await assert.rejects(async () => {
    for await (const _ of streamLocalKlic('Sistema', 'Olá', new AbortController().signal, transport)) { /* no output */ }
  }, /KLIC_LOCAL_UNAVAILABLE/);
  assert.equal(count, 2);
});
