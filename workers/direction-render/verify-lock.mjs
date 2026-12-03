import { readFileSync } from 'node:fs';

const lock = JSON.parse(readFileSync(new URL('./package-lock.json', import.meta.url), 'utf8'));
const approved = new Set(['MIT', 'Apache-2.0', "Standard 'no charge' license: https://gsap.com/standard-license."]);
for (const [path, item] of Object.entries(lock.packages)) {
  if (!path) continue;
  const registry = new URL(item.resolved);
  if (registry.origin !== 'https://registry.npmjs.org'
      || !/^sha512-[A-Za-z0-9+/]{86}==$/.test(item.integrity)
      || !/^\d+\.\d+\.\d+$/.test(item.version) || !approved.has(item.license)) {
    throw new Error(`Dependência sem origem, integridade, versão ou licença verificada: ${path}`);
  }
}
