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

const range = ({ startMs, endMs }: Window) => `${reviewSeconds(startMs)}–${reviewSeconds(endMs)} s`;

export function SceneCoverage({ shots, position, canPreview }: {
  shots: SceneShot[];
  position?: (shot: SceneShot) => React.ReactNode;
  canPreview?: (shot: SceneShot) => boolean;
}) {
  return <details className="space-y-2 rounded border border-current/20 p-2">
    <summary className="cursor-pointer">Decupagem da cena ({shots.length})</summary>
    <ol aria-label="Planos da cena" className="grid gap-2">{shots.map((shot, index) => {
      const { source } = shot;
      return <li key={shot.id} className="space-y-2 rounded border border-current/15 p-2">
        <p><strong>Plano {index + 1} · {editorialRoles[shot.role]}</strong> · {source.title}</p>
        <p className="text-sm" title={source.evidence.checksum}>
          {range(shot)} · {source.clock === "cut" ? "MP4 do corte" : "Tempo de origem"} · SHA-256 {source.evidence.checksum.slice(0, 12)}
        </p>
        {position?.(shot)}
        <div className="space-y-1 text-sm">
          {shot.visibleState && <p>Estado visível · {shot.visibleState}</p>}
          {shot.readingWindow && <p>Janela de leitura · {range(shot.readingWindow)}</p>}
          {shot.cue && <p>Fala, texto ou som · {shot.cue}</p>}
        </div>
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
