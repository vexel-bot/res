#!/usr/bin/env node
// Devlog e versionamento automáticos.
//
// A cada push na main, o workflow .github/workflows/devlog.yml roda este script.
// Para cada commit novo, o script:
//   1. lê o tipo do commit (Conventional Commits) e calcula a próxima versão SemVer;
//   2. registra autor, data, mensagem e arquivos alterados em docs/devlog.json;
//   3. atualiza a versão em package.json e package-lock.json;
//   4. regenera o devlog do README, o selo de versão e o bloco de versões do CHANGELOG.
//
// Uso:
//   node scripts/devlog.mjs                     processa os commits novos desde o último registrado
//   node scripts/devlog.mjs --range A..B        processa um intervalo específico
//   node scripts/devlog.mjs --render            só regenera README e CHANGELOG a partir do JSON
//   node scripts/devlog.mjs --print-new-tags    imprime "versão sha" das versões criadas nesta execução

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = {
  state: path.join(root, 'docs', 'devlog.json'),
  readme: path.join(root, 'README.md'),
  changelog: path.join(root, 'CHANGELOG.md'),
  pkg: path.join(root, 'package.json'),
  lock: path.join(root, 'package-lock.json'),
};

export const README_LIMIT = 15;
export const FILE_LIMIT = 40;
const BOT_PATTERN = /\[bot\]|github-actions/i;

export const TYPES = {
  feat: 'Funcionalidade',
  fix: 'Correção',
  perf: 'Desempenho',
  refactor: 'Refatoração',
  docs: 'Documentação',
  test: 'Testes',
  build: 'Build',
  ci: 'CI',
  chore: 'Manutenção',
  style: 'Estilo',
  revert: 'Reversão',
  other: 'Alteração',
};

const NO_BUMP = new Set(['docs', 'test', 'ci', 'chore', 'style', 'build']);

/** Lê "tipo(escopo)!: assunto" e o rodapé BREAKING CHANGE. */
export function parseMessage(message) {
  const [subjectLine = '', ...rest] = message.replace(/\r/g, '').split('\n');
  const body = rest.join('\n').trim();
  const match = subjectLine.match(/^(\w+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/);
  const type = match && TYPES[match[1].toLowerCase()] ? match[1].toLowerCase() : 'other';
  return {
    type,
    scope: match?.[2] || null,
    breaking: Boolean(match?.[3]) || /^BREAKING[ -]CHANGE:/m.test(body),
    subject: (match && type !== 'other' ? match[4] : subjectLine).trim(),
    body,
  };
}

/** Quebra de compatibilidade sobe a major (a minor enquanto a versão for 0.x),
 * feat sobe a minor, fix/perf/refactor/outros sobem a patch e
 * docs/test/ci/chore/style/build não mudam a versão. */
export function bump(version, { type, breaking }) {
  const [major, minor, patch] = version.split('.').map(Number);
  if (breaking) return major === 0 ? `0.${minor + 1}.0` : `${major + 1}.0.0`;
  if (type === 'feat') return `${major}.${minor + 1}.0`;
  if (NO_BUMP.has(type)) return version;
  return `${major}.${minor}.${patch + 1}`;
}

const escapeHtml = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const formatDate = iso => {
  const [date] = iso.split('T');
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
};
const STATUS = { A: 'adicionado', M: 'alterado', D: 'removido', R: 'renomeado', C: 'copiado', T: 'tipo alterado' };

export function authorLabel(entry) {
  return entry.login ? `${entry.author} (@${entry.login})` : entry.author;
}

/** Um dropdown por commit. */
export function renderEntry(entry, repoUrl) {
  const scope = entry.scope ? `(${entry.scope})` : '';
  const breaking = entry.breaking ? ' [quebra de compatibilidade]' : '';
  const summary = `<b>v${entry.version}</b> · ${formatDate(entry.date)} · ${escapeHtml(TYPES[entry.type])}${escapeHtml(scope)}: ${escapeHtml(entry.subject)}${breaking} — <i>${escapeHtml(authorLabel(entry))}</i>`;
  const lines = [
    '<details>',
    `<summary>${summary}</summary>`,
    '',
    `- **Autor:** ${escapeHtml(authorLabel(entry))}`,
    `- **Commit:** [\`${entry.sha.slice(0, 9)}\`](${repoUrl}/commit/${entry.sha})`,
    `- **Versão:** \`${entry.version}\`${entry.previousVersion !== entry.version ? ` (antes \`${entry.previousVersion}\`)` : ' (sem mudança de versão)'}`,
    `- **Tipo:** ${TYPES[entry.type]}${entry.scope ? ` · escopo \`${escapeHtml(entry.scope)}\`` : ''}${entry.breaking ? ' · **quebra compatibilidade**' : ''}`,
  ];
  if (entry.body) {
    lines.push('', '**Descrição**', '', ...entry.body.split('\n').map(line => `> ${escapeHtml(line)}`));
  }
  if (entry.files?.length) {
    lines.push('', `**Arquivos (${entry.fileCount})**`, '');
    for (const file of entry.files) lines.push(`- ${STATUS[file.status] || file.status}: \`${escapeHtml(file.path)}\``);
    if (entry.fileCount > entry.files.length) lines.push(`- … e mais ${entry.fileCount - entry.files.length} arquivos`);
  }
  lines.push('', '</details>');
  return lines.join('\n');
}

export function renderReadmeDevlog(state, repoUrl) {
  if (!state.entries.length) {
    return '_O primeiro registro aparece aqui depois do próximo push na `main`._';
  }
  const shown = state.entries.slice(0, README_LIMIT).map(entry => renderEntry(entry, repoUrl));
  const more = state.entries.length > README_LIMIT
    ? `\n\nHistórico completo por versão no [CHANGELOG](CHANGELOG.md).`
    : '';
  return shown.join('\n\n') + more;
}

export function renderChangelog(state, repoUrl) {
  const groups = new Map();
  for (const entry of state.entries) {
    if (!groups.has(entry.version)) groups.set(entry.version, []);
    groups.get(entry.version).push(entry);
  }
  return [...groups.entries()].map(([version, entries]) => {
    const date = formatDate(entries[0].date);
    const items = entries.map(entry => {
      const scope = entry.scope ? `**${entry.scope}:** ` : '';
      return `- ${TYPES[entry.type]} · ${scope}${escapeHtml(entry.subject)} ([\`${entry.sha.slice(0, 7)}\`](${repoUrl}/commit/${entry.sha})) — ${escapeHtml(authorLabel(entry))}`;
    });
    return [`## [${version}] — ${date}`, '', ...items].join('\n');
  }).join('\n\n');
}

export function replaceBlock(text, name, content) {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (from === -1 || to === -1 || to < from) throw new Error(`Marcadores ${start} / ${end} não encontrados.`);
  return `${text.slice(0, from + start.length)}\n${content}\n${text.slice(to)}`;
}

export function versionBadge(version) {
  return `[![Versão](https://img.shields.io/badge/vers%C3%A3o-${version.replace(/-/g, '--')}-FF5C5C?style=for-the-badge)](CHANGELOG.md)`;
}

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();

function isAncestor(sha) {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', sha, 'HEAD'], { cwd: root, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/** Logins do GitHub vêm do evento do push; o git só conhece nome e e-mail. */
function eventLogins() {
  const event = process.env.GITHUB_EVENT_PATH;
  if (!event || !existsSync(event)) return new Map();
  const payload = JSON.parse(readFileSync(event, 'utf8'));
  return new Map((payload.commits || []).map(commit => [commit.id, commit.author?.username]).filter(([, login]) => login));
}

function eventRange() {
  const event = process.env.GITHUB_EVENT_PATH;
  if (!event || !existsSync(event)) return null;
  const { before, after } = JSON.parse(readFileSync(event, 'utf8'));
  if (!after) return null;
  return before && !/^0+$/.test(before) ? `${before}..${after}` : after;
}

function readCommits(range) {
  const separator = '\u001e';
  const raw = git('log', '--reverse', '--no-merges', `--format=${separator}%H%x1f%an%x1f%ae%x1f%aI%x1f%B`, ...(range.includes('..') ? [range] : ['-1', range]));
  return raw.split(separator).filter(Boolean).map(record => {
    const [sha, author, email, date, message] = record.split('\u001f');
    return { sha: sha.trim(), author, email, date, message: message.trim() };
  });
}

function changedFiles(sha) {
  const output = git('show', '--format=', '--name-status', '-M', sha);
  return output.split('\n').filter(Boolean).map(line => {
    const [status, ...paths] = line.split('\t');
    return { status: status[0], path: paths.at(-1) };
  });
}

function loadState() {
  if (!existsSync(files.state)) return { version: JSON.parse(readFileSync(files.pkg, 'utf8')).version, lastSha: null, entries: [] };
  return JSON.parse(readFileSync(files.state, 'utf8'));
}

function repoUrl() {
  const server = process.env.GITHUB_SERVER_URL || 'https://github.com';
  return `${server}/${process.env.GITHUB_REPOSITORY || 'vexel-bot/res'}`;
}

function writeVersion(version) {
  const pkg = JSON.parse(readFileSync(files.pkg, 'utf8'));
  pkg.version = version;
  writeFileSync(files.pkg, `${JSON.stringify(pkg, null, 2)}\n`);
  if (existsSync(files.lock)) {
    const lock = JSON.parse(readFileSync(files.lock, 'utf8'));
    lock.version = version;
    if (lock.packages?.['']) lock.packages[''].version = version;
    writeFileSync(files.lock, `${JSON.stringify(lock, null, 2)}\n`);
  }
}

function render(state) {
  const url = repoUrl();
  let readme = readFileSync(files.readme, 'utf8');
  readme = replaceBlock(readme, 'devlog', renderReadmeDevlog(state, url));
  readme = replaceBlock(readme, 'version-badge', versionBadge(state.version));
  writeFileSync(files.readme, readme);
  const changelog = readFileSync(files.changelog, 'utf8');
  writeFileSync(files.changelog, replaceBlock(changelog, 'versions', renderChangelog(state, url) || '_Sem versões registradas ainda._'));
}

function main(argv) {
  const state = loadState();
  if (argv.includes('--render')) {
    render(state);
    return;
  }
  const explicit = argv[argv.indexOf('--range') + 1];
  const range = argv.includes('--range') ? explicit
    : state.lastSha && isAncestor(state.lastSha) ? `${state.lastSha}..HEAD`
    : eventRange() || 'HEAD';
  const logins = eventLogins();
  const known = new Set(state.entries.map(entry => entry.sha));
  const created = [];
  for (const commit of readCommits(range)) {
    if (known.has(commit.sha) || BOT_PATTERN.test(commit.author) || /\[skip ci\]/i.test(commit.message)) continue;
    const parsed = parseMessage(commit.message);
    const previousVersion = state.version;
    state.version = bump(previousVersion, parsed);
    const all = changedFiles(commit.sha);
    state.entries.unshift({
      sha: commit.sha,
      version: state.version,
      previousVersion,
      date: commit.date,
      author: commit.author,
      login: logins.get(commit.sha) || null,
      ...parsed,
      fileCount: all.length,
      files: all.slice(0, FILE_LIMIT),
    });
    if (state.version !== previousVersion) created.push(`${state.version} ${commit.sha}`);
  }
  state.lastSha = git('rev-parse', 'HEAD');
  writeFileSync(files.state, `${JSON.stringify(state, null, 2)}\n`);
  writeVersion(state.version);
  render(state);
  if (argv.includes('--print-new-tags')) for (const line of created) console.log(line);
  else console.error(`devlog: ${created.length} nova(s) versão(ões); versão atual ${state.version}.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main(process.argv.slice(2));
}
