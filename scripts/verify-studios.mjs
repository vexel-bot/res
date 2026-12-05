import { spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const reports = path.resolve(root, "test-results/studios-verification");
await mkdir(reports, { recursive: true });
const python = process.env.CLICKO_VERIFY_PYTHON || "python";
const env = { ...process.env, CLICKO_VERIFY_PYTHON: python };
const node = process.execPath;
const junit = path.join(reports, "pytest.xml");
const browserJson = path.join(reports, "playwright.json");
const suites = [];
await Promise.all([rm(junit, { force: true }), rm(browserJson, { force: true })]);

async function run(label, bin, args, parse, settings = {}) {
  console.log(`\n--- ${label} ---`);
  const child = spawn(bin, args, { cwd: root, env: { ...env, ...settings }, stdio: ["ignore", "pipe", "pipe"] });
  const out = [];
  child.stdout.on("data", chunk => {
    process.stdout.write(chunk);
    out.push(chunk);
  });
  child.stderr.pipe(process.stderr);
  const exit = await new Promise(resolve => {
    child.on("error", error => { console.error(error.message); resolve(1); });
    child.on("close", code => resolve(code ?? 1));
  });
  const counts = await parse(Buffer.concat(out).toString("utf8")).catch(error => {
    console.error(`${label}: ${error.message}`);
    return null;
  });
  const complete = !!counts && counts.passed > 0 && counts.failed === 0 && counts.skipped === 0 && exit === 0;
  suites.push({ suite: label, exit, ...counts, complete });
}

async function tap(stdout) {
  const count = name => [...stdout.matchAll(new RegExp(`^# ${name} (\\d+)$`, "gm"))].reduce((sum, row) => sum + Number(row[1]), 0);
  const expected = count("tests");
  const passed = count("pass");
  const skipped = count("skipped") + count("todo");
  const failed = expected - passed - skipped;
  return { executed: expected - skipped, passed, failed, skipped };
}

async function pytest() {
  const xml = await readFile(junit, "utf8");
  const suites = [...xml.matchAll(/<testsuite\s+([^>]+)>/g)];
  if (!suites.length) throw new Error("Relatório pytest sem suítes.");
  const sum = key => suites.reduce((total, suite) => total + Number(new RegExp(`\\b${key}="(\\d+)"`).exec(suite[1])?.[1] || 0), 0);
  const failed = sum("failures") + sum("errors");
  const skipped = sum("skipped");
  const executed = sum("tests") - skipped;
  return { executed, passed: executed - failed, failed, skipped };
}

async function playwright() {
  const { stats } = JSON.parse(await readFile(browserJson, "utf8"));
  return { executed: stats.expected + stats.unexpected + stats.flaky, passed: stats.expected,
    failed: stats.unexpected + stats.flaky, skipped: stats.skipped };
}

await run("Node", node, ["scripts/run-audit-tests.cjs"], tap);
await run("Distribuição e Devlog", node, ["--test", "scripts/private-files.test.mjs", "scripts/devlog.test.mjs"], tap);
await run("Python", python, ["-m", "pytest", "-o", "addopts=", "--tb=short", `--junitxml=${junit}`,
  ...["video_assembly", "video_material_intake", "video_timeline_real", "video_direction", "edit_analysis",
    "assembly_finishing", "music_ducking", "brand_card", "clicko_studio_bridge", "internal_finance"].map(name => `backend/tests/test_${name}.py`)], pytest,
{ PYTHONPATH: path.join(root, "backend") });
await run("Navegador", node, ["node_modules/@playwright/test/cli.js", "test",
  "--config=playwright.video-assembly.config.ts", "--reporter=line,json"], playwright,
{ PLAYWRIGHT_JSON_OUTPUT_FILE: browserJson });
console.table(suites);
await writeFile(path.join(reports, "resumo.json"), `${JSON.stringify(suites, null, 2)}\n`);
if (suites.some(suite => !suite.complete)) process.exitCode = 1;
