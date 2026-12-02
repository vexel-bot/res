export type StudioPane = 'preview' | 'materials' | 'properties' | 'timeline';
export const studioCompactWidth = 740;
export const studioTimelineMinimum = 100;
export function studioDefaultTimelineHeight(workspace: number) { return Math.round(Math.max(120, Math.min(340, workspace * .33))); }
export function studioShortcut(key: string, modified: boolean, shift: boolean, typing: boolean) {
  if (!modified) return undefined;
  if (key.toLowerCase() === 's') return 'save';
  if (key.toLowerCase() === 'z' && !typing) return shift ? 'redo' : 'undo';
  return undefined;
}
export function studioWorkspaceHeight(viewport: number, top: number, minimum = 360) {
  return Math.max(minimum, Math.floor(viewport - Math.max(0, top) - 12));
}
export function studioTimelineHeight(value: number, workspace: number, toolbar = 50, minimum = studioTimelineMinimum, monitorMinimum = 160) {
  const max = Math.floor(Math.min(520, workspace * .56, workspace - toolbar - monitorMinimum));
  return Math.round(Math.max(minimum, Math.min(Number.isFinite(value) ? value : 160, max)));
}
export type StudioSide = 'materials' | 'properties';
export const studioPanelMinimum = { materials: 140, properties: 180 };
export function studioPanelWidths(workspace: number, preferences: Partial<Record<StudioSide, number>>, inspector: boolean) {
  const budget = Math.floor(workspace - 328); // Reserve the monitor and separator gutters.
  const rightMin = inspector ? studioPanelMinimum.properties : 0;
  const materials = Math.round(Math.max(studioPanelMinimum.materials, Math.min(
    preferences.materials ?? Math.max(160, Math.min(270, workspace * .145)), 380, budget - rightMin,
  )));
  const properties = inspector ? Math.round(Math.max(rightMin, Math.min(
    preferences.properties ?? Math.max(206, Math.min(330, workspace * .18)), 420, budget - materials,
  ))) : 0;
  return { materials, properties };
}
export function studioPanelMaximum(workspace: number, other: number, side: StudioSide) {
  return Math.max(studioPanelMinimum[side], Math.min(side === 'materials' ? 380 : 420, Math.floor(workspace - 328 - other)));
}
export function isStudioTypingTarget(target: EventTarget | null) {
  return typeof HTMLElement !== 'undefined' && target instanceof HTMLElement && Boolean(target.closest('input,textarea,select,[contenteditable="true"],[role="combobox"]'));
}
