import assert from 'node:assert/strict';
import test from 'node:test';
import { bump, parseMessage, renderChangelog, renderEntry, renderReadmeDevlog, replaceBlock, versionBadge } from './devlog.mjs';

const repo = 'https://github.com/exemplo/res';
const entry = (overrides = {}) => ({
  sha: 'a'.repeat(40), version: '0.2.0', previousVersion: '0.1.0', date: '2026-12-02T10:00:00-03:00',
  author: 'Ana', login: 'ana', type: 'feat', scope: 'video', breaking: false,
  subject: 'legendas <ass>', body: '', fileCount: 1, files: [{ status: 'A', path: 'src/x.ts' }], ...overrides,
});

test('lê Conventional Commits, escopo e quebra de compatibilidade', () => {
  assert.deepEqual(parseMessage('feat(video): legendas'), { type: 'feat', scope: 'video', breaking: false, subject: 'legendas', body: '' });
  assert.equal(parseMessage('fix!: contrato').breaking, true);
  assert.equal(parseMessage('refactor: x\n\nBREAKING CHANGE: remove rota').breaking, true);
  assert.deepEqual(parseMessage('Atualiza tela'), { type: 'other', scope: null, breaking: false, subject: 'Atualiza tela', body: '' });
});

test('calcula SemVer pelo tipo do commit', () => {
  assert.equal(bump('0.1.0', { type: 'feat' }), '0.2.0');
  assert.equal(bump('0.1.3', { type: 'fix' }), '0.1.4');
  assert.equal(bump('0.1.3', { type: 'other' }), '0.1.4');
  assert.equal(bump('0.1.3', { type: 'docs' }), '0.1.3');
  assert.equal(bump('0.4.2', { type: 'fix', breaking: true }), '0.5.0');
  assert.equal(bump('1.4.2', { type: 'feat', breaking: true }), '2.0.0');
});

test('cada commit vira um dropdown com autor, link e arquivos', () => {
  const html = renderEntry(entry({ body: 'linha <b>' }), repo);
  assert.match(html, /^<details>\n<summary><b>v0\.2\.0<\/b> · 02\/12\/2026 · Funcionalidade\(video\): legendas &lt;ass&gt; — <i>Ana \(@ana\)<\/i><\/summary>\n\n/);
  assert.match(html, /\[`aaaaaaaaa`\]\(https:\/\/github\.com\/exemplo\/res\/commit\/a{40}\)/);
  assert.match(html, /> linha &lt;b&gt;/);
  assert.match(html, /- adicionado: `src\/x\.ts`/);
  assert.match(html, /\(antes `0\.1\.0`\)/);
});

test('README mostra os mais recentes e o CHANGELOG agrupa por versão', () => {
  const entries = Array.from({ length: 17 }, (_, index) => entry({ sha: String(index).padStart(40, '0'), version: index < 2 ? '0.3.0' : '0.2.0' }));
  const readme = renderReadmeDevlog({ entries }, repo);
  assert.equal(readme.match(/<details>/g).length, 15);
  assert.match(readme, /CHANGELOG/);
  const changelog = renderChangelog({ entries }, repo);
  assert.equal(changelog.match(/^## \[/gm).length, 2);
  assert.match(changelog, /^## \[0\.3\.0\] — 02\/12\/2026/);
  assert.match(renderReadmeDevlog({ entries: [] }, repo), /próximo push/);
});

test('substitui só o conteúdo entre marcadores', () => {
  const text = 'a\n<!-- devlog:start -->\nvelho\n<!-- devlog:end -->\nb';
  assert.equal(replaceBlock(text, 'devlog', 'novo'), 'a\n<!-- devlog:start -->\nnovo\n<!-- devlog:end -->\nb');
  assert.throws(() => replaceBlock('sem marcador', 'devlog', 'x'));
  assert.match(versionBadge('1.0.0-beta'), /1\.0\.0--beta/);
});
