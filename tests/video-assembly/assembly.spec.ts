import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";

const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
const ffprobe = process.env.FFPROBE_PATH || "ffprobe";
const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

async function download(page: Page, row: Locator, name: string, target: string) {
  const ready = page.waitForEvent("download");
  await row.getByRole("button", { name, exact: true }).click();
  await (await ready).saveAs(target);
  return sha256(await readFile(target));
}

test("estúdio monta com acabamento e mantém o acervo do Craft consultável", async ({ baseURL, page }, run) => {
  const sourceFiles = ["origem.mp4", "destino.mp4"];
  for (const [index, color] of ["red", "blue"].entries()) {
    execFileSync(ffmpeg, ["-nostdin", "-v", "error", "-y", "-f", "lavfi", "-i", `color=${color}:s=320x320:r=30:d=1.2`,
      "-c:v", "libx264", "-threads", "2", run.outputPath(sourceFiles[index])]);
  }
  await page.route(url => url.origin !== baseURL, route => route.abort());
  await page.goto("/studios/video/create", { waitUntil: "commit" });
  await page.getByLabel("Título", { exact: true }).fill("Ensaio da etapa 6");
  await page.getByLabel("Público", { exact: true }).fill("Equipe audiovisual");
  await page.getByLabel("Briefing", { exact: true }).fill("Conferir montagem e download de projeto anterior.");
  await page.getByLabel("Duração desejada (segundos)").fill("2");
  await page.getByLabel("Formato de tela").selectOption("1:1");
  await page.getByRole("button", { name: "Salvar projeto", exact: true }).click();
  const upload = page.getByLabel("Enviar clipes prontos, áudio e fonte da marca");
  const assets = [];
  let docId = "";
  for (const name of sourceFiles) {
    const ready = page.waitForResponse(response => response.url().endsWith("/assembly-materials/attach"));
    await upload.setInputFiles(run.outputPath(name));
    const response = await ready;
    expect(response.status()).toBe(201);
    const { asset, document } = await response.json();
    assets.push(asset.id);
    docId = document.documentId;
  }
  const plan = {
    aspect: "1:1",
    clips: [
      { assetId: assets[0], durationFrames: 36 },
      { assetId: assets[1], durationFrames: 36, transition: { kind: "dissolve", durationFrames: 12 } },
    ],
    captions: [{ startFrame: 4, endFrame: 20, text: "Ensaio de montagem." }],
  };
  await page.getByLabel("Plano de montagem do Claude (JSON)").fill(JSON.stringify(plan));
  await page.getByRole("button", { name: "Montar vídeo", exact: true }).click();
  await expect(page.getByText("Montagem concluída", { exact: true })).toBeVisible({ timeout: 60_000 });
  const exportRow = page.getByRole("listitem").filter({ hasText: /· Exportação/ });
  await expect(exportRow).toHaveCount(1);
  const rendered = run.outputPath("montagem.mp4");
  const originalSha = await download(page, exportRow, "Baixar", rendered);
  await download(page, exportRow, "Baixar sequência editável", run.outputPath("sequencia.zip"));
  execFileSync(ffmpeg, ["-nostdin", "-v", "error", "-xerror", "-i", rendered, "-f", "null", "-"]);
  const frameCount = execFileSync(ffprobe, ["-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=nb_frames", "-of", "csv=p=0", rendered], { encoding: "utf8" });
  expect(frameCount.trim()).toBe("60");

  const data = process.env.CLICKO_STUDIO_VERIFICATION_DATA;
  if (!data) throw new Error("Isolated verification profile required.");
  const legacy = JSON.parse(execFileSync(process.env.CLICKO_VERIFY_PYTHON || "python", [
    "tests/video-assembly/legacy_fixture.py", data, docId,
  ], { encoding: "utf8" }));
  await page.getByRole("button", { name: "Atualizar projetos", exact: true }).click();
  const projects = page.getByRole("combobox").filter({
    has: page.getByRole("option", { name: "Projeto Craft anterior", exact: true }),
  });
  await projects.selectOption(legacy.id);
  await expect(page.getByRole("heading", { name: "Projeto Craft anterior", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Montar vídeo", exact: true })).toHaveCount(0);
  await expect(exportRow).toHaveCount(1);
  expect(await download(page, exportRow, "Baixar", run.outputPath("arquivo-legado.mp4"))).toBe(originalSha);
  const material = page.getByRole("listitem").filter({ hasText: /· Material/ });
  expect(await download(page, material, "Baixar", run.outputPath("material-legado.mp4")))
    .toBe(sha256(await readFile(run.outputPath(sourceFiles[assets.indexOf(legacy.sourceId)]))));
  await page.screenshot({ path: run.outputPath("acervo-legado.png") });

  await page.goto("/klic", { waitUntil: "commit" });
  await expect(page.locator('[data-face-source="ai-studios-novo"][data-surface="viewport"]')).toBeAttached();
  const face = page.locator("canvas.klic-hologram__canvas--viewport");
  await expect(face).toBeVisible();
  await expect.poll(() => face.evaluate((canvas: HTMLCanvasElement) => canvas.width)).toBeGreaterThan(0);
});
