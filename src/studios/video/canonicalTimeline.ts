/** The persisted MediaTimelineV1, using frames and source microseconds. */
export type Motion = {
  originalAudioEnabled?: boolean;
  x?: number;
  y?: number;
  scale?: number;
  opacity?: number;
  rotation?: number;
  crop?: {width?:number;height?:number;x?:number;y?:number} | null;
  revealDirection?: 'left'|'right'|'top'|'bottom';
  revealProgress?: number;
  gainDb?: number;
  fadeInFrames?: number;
  fadeOutFrames?: number;
  backgroundColor?: string | null;
};
export type Key = {
  property: "x" | "y" | "scale" | "opacity" | "rotation" | "cropX" | "cropY" | "revealProgress";
  frame: number;
  value: number;
  easing?: 'linear' | 'ease-in-out' | 'ease-out';
};
export type Item = {
  id: string;
  assetId?: string;
  label?: string;
  text?: string;
  enabled?: boolean;
  locked?: boolean;
  playbackRate?: number;
  timeline: { startFrame: number; durationFrames: number };
  source?: { startMicroseconds: number; durationMicroseconds: number };
  transform?: Motion;
  motion?: Motion;
  keyframes?: Key[];
  effects?: unknown[];
  gainDb?: number;
  fadeInFrames?: number;
  fadeOutFrames?: number;
  style?: {
    fontFamily?: "system" | "Liberation Sans";
    color: string;
    fontSize: number;
    outlineWidth: number;
    maxLines: number;
  };
};
export type Track = {
  id: string;
  kind: "video" | "audio" | "overlay" | "caption" | "marker" | "mask";
  targetTrackId?: string;
  artifactAssetId?: string;
  mode?: 'luma'|'alpha';
  invert?: boolean;
  name: string;
  muted?: boolean;
  locked?: boolean;
  clips?: Item[];
  cues?: Item[];
};
export type Timeline = {
  schemaVersion: "studio.media-timeline.v1";
  frameRate: { numerator: number; denominator: number };
  durationFrames: number;
  tracks: Track[];
};
export const items = (track: Track) =>
  track.kind === "caption" ? track.cues || [] : track.clips || [];
export const hasRenderableContent = (timeline: Timeline, compositionLayers: number) =>
  compositionLayers > 0 || timeline.tracks.some(track => track.kind !== 'mask' && track.kind !== 'marker'
    && !(track.kind === 'audio' && track.muted) && items(track).some(item => item.enabled !== false));
export const fpsOf = (timeline: Timeline) =>
  timeline.frameRate.numerator / timeline.frameRate.denominator;
export function patchItem(
  timeline: Timeline,
  id: string,
  change: (item: Item) => Item,
): Timeline {
  return {
    ...timeline,
    tracks: timeline.tracks.map((track) =>
      track.kind === "marker" || track.kind === "mask"
        ? track
        : {
            ...track,
            [track.kind === "caption" ? "cues" : "clips"]: items(track).map(
              (item) =>
                item.id === id && !track.locked && !item.locked
                  ? change(item)
                  : item,
            ),
          },
    ),
  };
}
export function split(
  timeline: Timeline,
  id: string,
  frame: number,
  newId: string,
): Timeline {
  return {
    ...timeline,
    tracks: timeline.tracks.map((track) => {
      if (track.kind === "caption" || track.kind === "marker" || track.kind === "mask" || track.locked)
        return track;
      return {
        ...track,
        clips: items(track).flatMap((item) => {
          const offset = frame - item.timeline.startFrame;
          if (
            item.id !== id ||
            item.locked ||
            offset <= 0 ||
            offset >= item.timeline.durationFrames ||
            item.keyframes?.length
          )
            return [item];
          const sourceOffset = Math.round(
            (offset / fpsOf(timeline)) * (item.playbackRate || 1) * 1e6,
          );
          const sourceStart = item.source?.startMicroseconds || 0;
          return [
            {
              ...item,
              timeline: { ...item.timeline, durationFrames: offset },
              source: {
                startMicroseconds: sourceStart,
                durationMicroseconds: sourceOffset,
              },
            },
            {
              ...item,
              id: newId,
              timeline: {
                startFrame: frame,
                durationFrames: item.timeline.durationFrames - offset,
              },
              source: {
                startMicroseconds: sourceStart + sourceOffset,
                durationMicroseconds: Math.round(
                  ((item.timeline.durationFrames - offset) / fpsOf(timeline)) *
                    (item.playbackRate || 1) *
                    1e6,
                ),
              },
            },
          ];
        }),
      };
    }),
  };
}

export function moveToTrack(timeline: Timeline, id: string, targetId: string, frame: number): Timeline {
  const source = timeline.tracks.find(t => items(t).some(i => i.id === id));
  const target = timeline.tracks.find(t => t.id === targetId);
  const item = source && items(source).find(i => i.id === id);
  if (!source || !target || !item || source.kind !== target.kind || source.locked || target.locked || item.locked || !Number.isFinite(frame)) return timeline;
  const moved = { ...item, timeline: { ...item.timeline, startFrame: Math.max(0, Math.min(Math.round(frame), timeline.durationFrames-item.timeline.durationFrames)) } };
  return { ...timeline, tracks: timeline.tracks.map(track => {
    if (track.id !== source.id && track.id !== target.id) return track;
    const next = items(track).filter(i => i.id !== id);
    if (track.id === targetId) next.push(moved);
    return { ...track, [track.kind === "caption" ? "cues" : "clips"]: next };
  }) };
}

export function snapVideoFrame(frame: number, candidates: number[], tolerance: number) {
  let closest = frame;
  let distance = Infinity;
  for (const candidate of candidates) {
    const delta = Math.abs(candidate - frame);
    if (delta <= tolerance && delta < distance) { closest = candidate; distance = delta; }
  }
  return closest;
}

/** Edge handles only trim existing footage; they never invent source frames. */
export function trimClip(timeline: Timeline, id: string, edge: 'start' | 'end', frame: number): Timeline {
  const row = timeline.tracks.find(track => items(track).some(clip => clip.id === id));
  const clip = row && items(row).find(item => item.id === id);
  if (!row || !clip || row.locked || clip.locked || clip.keyframes?.length || row.kind === 'caption' || !Number.isFinite(frame)) return timeline;
  const start = clip.timeline.startFrame;
  const end = start + clip.timeline.durationFrames;
  const nextStart = edge === 'start' ? Math.min(end - 1, Math.max(start, Math.round(frame))) : start;
  const nextEnd = edge === 'end' ? Math.max(start + 1, Math.min(end, Math.round(frame))) : end;
  if (nextStart === start && nextEnd === end) return timeline;
  const durationFrames = nextEnd - nextStart;
  const sourceFrames = (frames: number) => Math.round(frames / fpsOf(timeline) * (clip.playbackRate || 1) * 1e6);
  const sourceOffset = sourceFrames(nextStart - start);
  const clampFade = (value?: number) => value === undefined ? undefined : Math.min(value, Math.floor(durationFrames / 2));
  return patchItem(timeline, id, item => ({
    ...item,
    timeline: { startFrame: nextStart, durationFrames },
    ...(item.source ? { source: {
      startMicroseconds: item.source.startMicroseconds + sourceOffset,
      durationMicroseconds: Math.max(1, Math.min(item.source.durationMicroseconds - sourceOffset, sourceFrames(durationFrames))),
    }} : {}),
    ...(item.transform ? { transform: { ...item.transform, fadeInFrames: clampFade(item.transform.fadeInFrames), fadeOutFrames: clampFade(item.transform.fadeOutFrames) } } : {}),
    ...(row.kind === 'audio' ? { fadeInFrames: clampFade(item.fadeInFrames) ?? 0, fadeOutFrames: clampFade(item.fadeOutFrames) ?? 0 } : {}),
  }));
}

export function duplicateClip(timeline: Timeline, id: string, newId: string): Timeline {
  const row = timeline.tracks.find(track => items(track).some(clip => clip.id === id));
  const clip = row && items(row).find(item => item.id === id);
  if (!row || !clip || row.locked || clip.locked || !newId || timeline.tracks.some(track => items(track).some(item => item.id === newId))) return timeline;
  const start = Math.max(...items(row).map(item => item.timeline.startFrame + item.timeline.durationFrames));
  const end = start + clip.timeline.durationFrames;
  if (end > Math.floor(600 * fpsOf(timeline))) return timeline;
  return { ...timeline, durationFrames: Math.max(timeline.durationFrames, end), tracks: timeline.tracks.map(track =>
    track.id === row.id ? { ...track, [track.kind === 'caption' ? 'cues' : 'clips']: [...items(track), {
      ...clip, id: newId, timeline: { ...clip.timeline, startFrame: start },
    }] } : track) };
}
export function animate(item: Item, preset: string, fps: number): Item {
  const end = item.timeline.durationFrames;
  const fade = Math.min(Math.round(fps * 0.4), Math.floor(end / 3));
  const motion = {
    ...(item.text !== undefined ? item.motion : item.transform),
    fadeInFrames: preset === "none" ? 0 : fade,
    fadeOutFrames: preset === "none" ? 0 : fade,
  };
  const keys: Key[] =
    preset === "slide"
      ? [
          { property: "y", frame: 0, value: 60 },
          { property: "y", frame: fade, value: 0 },
          { property: "y", frame: Math.max(fade + 1, end - fade), value: 0 },
          { property: "y", frame: end, value: -40 },
        ]
      : preset === "zoom"
        ? [
            { property: "scale", frame: 0, value: 0.9 },
            { property: "scale", frame: end, value: 1.05 },
          ]
        : [];
  return {
    ...item,
    [item.text !== undefined ? "motion" : "transform"]: motion,
    keyframes: keys,
  };
}
