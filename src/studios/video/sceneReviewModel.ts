import type { SceneEvidence } from "./VideoSceneCards";

export type SceneReviewContext = { id: string; title: string; clock: "source" | "cut" };
export type ReviewText = { startMs: number; endMs: number; text: string };
export type ReviewMomentKind = "cue" | "proof" | "turn" | "return";
export type ReviewMoment = { id: string; atMs: number; kind: ReviewMomentKind; description: string };
export type ReviewDecision = "preserve" | "reconsider" | "insufficient";
export type ReviewStatus = "current" | "material_changed" | "window_changed" | "unavailable" | "unbound";
export type SceneReview = {
  id: string;
  cardId: string;
  evidence: SceneEvidence;
  materialTitle: string;
  clock: SceneReviewContext["clock"];
  screenText: ReviewText[];
  moments?: ReviewMoment[];
  observation: string;
  decision: ReviewDecision | null;
  createdAt: string;
  documentRevision: number;
  status: ReviewStatus;
};
export type SceneReviewHistoryPage = { items: SceneReview[]; next: string | null };

export const decisionLabel: Record<ReviewDecision, string> = {
  preserve: "Preservar",
  reconsider: "Reconsiderar",
  insufficient: "Evidência insuficiente",
};

export const momentLabels: Record<ReviewMomentKind, string> = {
  cue: "Pista",
  proof: "Prova visual",
  turn: "Virada",
  return: "Retorno",
};

export const reviewSeconds = (ms: number) => (ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

export const reviewStatusLabel: Record<ReviewStatus, string> = {
  current: "Observações da versão atual",
  material_changed: "O material mudou desde a revisão.",
  window_changed: "O intervalo ou o relógio mudou desde a revisão.",
  unavailable: "O material da revisão está indisponível para esta ficha.",
  unbound: "A ficha está sem material vinculado.",
};

export function sameEvidence(first: SceneEvidence, second: SceneEvidence) {
  return first.assetId === second.assetId && first.checksum === second.checksum
    && first.startMs === second.startMs && first.endMs === second.endMs;
}
