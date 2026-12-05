import React from "react";
import { editorialRoles, MaterialPreview, type EditorialRole } from "./SceneMaterialSearch";
import type { SceneEvidence } from "./VideoSceneCards";
import { reviewSeconds } from "./sceneReviewModel";

type Window = { startMs: number; endMs: number };
export type SceneShot = Window & {
  id: string;
  alternativeId: string;
  source: { title: string; evidence: SceneEvidence; clock: "cut" | "source" };
  role: EditorialRole;
  visibleState: string;
  readingWindow: Window | null;
  cue: string;
};

export function validShot(shot: SceneShot) {
  const { startMs, endMs, source, readingWindow } = shot;
  return source.evidence.startMs <= startMs && startMs < endMs && endMs <= source.evidence.endMs
    && (!readingWindow || (startMs <= readingWindow.startMs && readingWindow.startMs < readingWindow.endMs && readingWindow.endMs <= endMs));
}

const range = ({ startMs, endMs }: Window) => `${reviewSeconds(startMs)}–${reviewSeconds(endMs)} s`;

function ShotTimeFields({ value, prefix, onChange }: { value: Window; prefix: string; onChange: (window: Window) => void }) {
  return <div className="flex flex-wrap gap-2">
    <label className="grid gap-1">Início {prefix} (s)
      <input type="number" min="0" step="0.001" className="w-24" value={value.startMs / 1000}
        onChange={event => onChange({ ...value, startMs: Math.round(Number(event.target.value) * 1000) })} />
    </label>
    <label className="grid gap-1">Fim {prefix} (s)
      <input type="number" min="0" step="0.001" className="w-24" value={value.endMs / 1000}
        onChange={event => onChange({ ...value, endMs: Math.round(Number(event.target.value) * 1000) })} />
    </label>
  </div>;
}

export function SceneCoverage({ shots, onChange, position, canPreview }: {
  shots: SceneShot[];
  onChange?: (shots: SceneShot[]) => void;
  position?: (shot: SceneShot) => React.ReactNode;
  canPreview?: (shot: SceneShot) => boolean;
}) {
  function move(index: number, destination: number) {
    const next = [...shots];
    [next[index], next[destination]] = [next[destination], next[index]];
    onChange?.(next);
  }

  return <details open={onChange ? true : undefined} className="space-y-2 rounded border border-current/20 p-2">
    <summary className="cursor-pointer">Decupagem da cena ({shots.length})</summary>
    <ol aria-label="Planos da cena" className="grid gap-2">{shots.map((shot, index) => {
      const { source } = shot;
      function update(changes: Partial<SceneShot>) {
        onChange?.(shots.map(item => item.id === shot.id ? { ...item, ...changes } : item));
      }
      return <li key={shot.id} className="space-y-2 rounded border border-current/15 p-2">
        <p><strong>Plano {index + 1} · {editorialRoles[shot.role]}</strong> · {source.title}</p>
        <p className="text-sm" title={source.evidence.checksum}>
          {range(shot)} · {source.clock === "cut" ? "MP4 do corte" : "Tempo de origem"} · SHA-256 {source.evidence.checksum.slice(0, 12)}
        </p>
        {position?.(shot)}
        {onChange ? <>
          <p className="text-sm">Trecho disponível · {range(source.evidence)}</p>
          <ShotTimeFields value={{ startMs: shot.startMs, endMs: shot.endMs }} prefix="do plano" onChange={update} />
          <label className="grid max-w-2xl gap-1">Função do plano
            <select aria-label="Função do plano" value={shot.role} onChange={event => update({ role: event.target.value as EditorialRole })}>
              {Object.entries(editorialRoles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid max-w-2xl gap-1">Estado visível no plano
            <textarea maxLength={500} rows={2} value={shot.visibleState} onChange={event => update({ visibleState: event.target.value })} />
          </label>
          <button type="button" className="underline" onClick={() => update({
            readingWindow: shot.readingWindow ? null : { startMs: shot.startMs, endMs: shot.endMs },
          })}>{shot.readingWindow ? "Remover janela de leitura" : "Marcar janela de leitura"}</button>
          {shot.readingWindow && <ShotTimeFields value={shot.readingWindow} prefix="da leitura" onChange={readingWindow => update({ readingWindow })} />}
          <label className="grid max-w-2xl gap-1">Entrada de fala, texto ou som
            <input maxLength={500} value={shot.cue} onChange={event => update({ cue: event.target.value })} />
          </label>
          {!validShot(shot) && <p role="status">Ajuste o plano aos limites do trecho e a leitura aos limites do plano.</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" aria-label={`Subir plano ${index + 1}`} disabled={index === 0} onClick={() => move(index, index - 1)}>Subir</button>
            <button type="button" aria-label={`Descer plano ${index + 1}`} disabled={index === shots.length - 1} onClick={() => move(index, index + 1)}>Descer</button>
            <button type="button" aria-label={`Remover plano ${index + 1}`}
              onClick={() => onChange(shots.filter(item => item.id !== shot.id))}>Remover</button>
          </div>
        </> : <div className="space-y-1 text-sm">
          {shot.visibleState && <p>Estado visível · {shot.visibleState}</p>}
          {shot.readingWindow && <p>Janela de leitura · {range(shot.readingWindow)}</p>}
          {shot.cue && <p>Fala, texto ou som · {shot.cue}</p>}
        </div>}
        {canPreview?.(shot) && <ShotPreview shot={shot} index={index} />}
      </li>;
    })}</ol>
  </details>;
}

function ShotPreview({ shot, index }: { shot: SceneShot; index: number }) {
  const [open, setOpen] = React.useState(false);
  const { title, evidence } = shot.source;
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer">Prévia do plano {index + 1}</summary>
    {open && <MaterialPreview bounded item={{ title, assetId: evidence.assetId,
      window: { ...evidence, startMs: shot.startMs, endMs: shot.endMs } }} />}
  </details>;
}
