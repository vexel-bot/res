import React from "react";
import { apiFetch, apiFetchBlob } from "../../api";
import { saveDownload } from "../shared/ProjectFiles";
import type { SceneEvidence } from "./VideoSceneCards";

type TextCue = { startMs: number; endMs: number; text: string };
type Level = { startMs: number; endMs: number; rmsDbfs: number };
type Report = {
  assetId: string;
  checksum: string;
  startMs: number;
  endMs: number;
  hasAudio: boolean;
  levels: Level[];
  analysis: { words: TextCue[]; speechStatus: string } | null;
};

const time = (ms: number) => (ms / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const milliseconds = (seconds: string) => seconds.trim() ? Math.round(Number(seconds) * 1000) : NaN;
const contains = (range: { startMs: number; endMs: number }, ms: number) => range.startMs <= ms && ms < range.endMs;

export function VideoSequenceReview({ root, videos, initialRange }: {
  root: string; videos: { assetId: string; title: string }[]; initialRange?: SceneEvidence;
}) {
  const [assetId, setAssetId] = React.useState(initialRange?.assetId ?? "");
  const [start, setStart] = React.useState(String((initialRange?.startMs ?? 0) / 1000));
  const [end, setEnd] = React.useState(String((initialRange?.endMs ?? 10_000) / 1000));
  const [report, setReport] = React.useState<Report>();
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const summary = React.useRef<HTMLElement>(null);
  const startMs = milliseconds(start);
  const endMs = milliseconds(end);
  const current = report?.assetId === assetId && report.startMs === startMs && report.endMs === endMs;

  const load = React.useCallback(async (range: Omit<SceneEvidence, "checksum"> & { checksum?: string }, signal?: AbortSignal) => {
    setBusy(true);
    setError("");
    const query = new URLSearchParams({ asset_id: range.assetId, start_ms: String(range.startMs), end_ms: String(range.endMs) });
    if (range.checksum) query.set("expected_checksum", range.checksum);
    try {
      setReport(await apiFetch<Report>(root + "/sequence-review?" + query, { signal }));
    } catch (cause) {
      if (signal?.aborted) return;
      const code = cause instanceof Error ? cause.message : "";
      setError(code === "sequence_invalid_window"
        ? "Escolha um trecho de até 30 segundos dentro da duração do vídeo."
        : code === "direction_material_changed" ? "O arquivo mudou desde que o trecho foi vinculado à ficha."
          : "Não foi possível abrir a revisão deste vídeo.");
    } finally {
      if (!signal?.aborted) setBusy(false);
    }
  }, [root]);

  React.useEffect(() => {
    if (!initialRange) return;
    const controller = new AbortController();
    summary.current?.focus();
    void load(initialRange, controller.signal);
    return () => controller.abort();
  }, [initialRange, load]);

  return <details open={initialRange ? true : undefined} className="space-y-3 rounded-lg border border-current/20 p-3">
    <summary ref={summary} className="cursor-pointer font-medium">Revisão de sequência</summary>
    <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
      event.preventDefault();
      void load({ assetId, startMs, endMs, checksum: initialRange?.assetId === assetId ? initialRange.checksum : undefined });
    }}>
      <label className="grid gap-1">Vídeo para revisar
        <select value={assetId} disabled={busy} onChange={event => setAssetId(event.target.value)}>
          <option value="">Escolha um vídeo do projeto</option>
          {videos.map(video => <option key={video.assetId} value={video.assetId}>{video.title}</option>)}
        </select>
      </label>
      <label className="grid gap-1">Início da revisão (s)
        <input className="w-28" type="number" min="0" step="0.001" value={start} disabled={busy} onChange={event => setStart(event.target.value)} />
      </label>
      <label className="grid gap-1">Fim da revisão (s)
        <input className="w-28" type="number" min="0.001" step="0.001" value={end} disabled={busy} onChange={event => setEnd(event.target.value)} />
      </label>
      <button type="submit" disabled={busy || !assetId || !(startMs >= 0 && endMs > startMs && endMs - startMs <= 30000)}>
        {busy ? "Abrindo revisão…" : "Abrir revisão"}
      </button>
    </form>
    {error && <p role="alert">{error}</p>}
    {current && <SequencePlayback key={[assetId, startMs, endMs].join(":")} report={report} />}
  </details>;
}

function SequencePlayback({ report }: { report: Report }) {
  const { assetId, startMs, endMs } = report;
  const player = React.useRef<HTMLVideoElement>(null);
  const [url, setUrl] = React.useState("");
  const [ready, setReady] = React.useState(false);
  const [playing, setPlaying] = React.useState(false);
  const [position, setPosition] = React.useState(startMs);
  const [error, setError] = React.useState("");
  const [notes, setNotes] = React.useState<TextCue[]>([]);
  const [noteStart, setNoteStart] = React.useState(String(startMs / 1000));
  const [noteEnd, setNoteEnd] = React.useState(String(endMs / 1000));
  const [text, setText] = React.useState("");

  React.useEffect(() => {
    const controller = new AbortController();
    let source = "";
    void apiFetchBlob(`/api/v1/assets/${encodeURIComponent(assetId)}/content`, controller.signal)
      .then(blob => {
        if (!controller.signal.aborted) { source = URL.createObjectURL(blob); setUrl(source); }
      })
      .catch(() => { if (!controller.signal.aborted) setError("Não foi possível carregar o vídeo original."); });
    return () => {
      controller.abort();
      if (source) URL.revokeObjectURL(source);
    };
  }, [assetId]);

  const followPlayback = React.useCallback(() => {
    const video = player.current;
    if (!video) return false;
    const ms = Math.round(video.currentTime * 1000);
    if (ms >= endMs) {
      video.pause();
      if (video.currentTime !== endMs / 1000) video.currentTime = endMs / 1000;
      setPosition(endMs);
      return false;
    }
    setPosition(Math.max(startMs, ms));
    return true;
  }, [startMs, endMs]);

  React.useEffect(() => {
    if (!playing) return;
    let frame = 0;
    function update() {
      if (followPlayback()) frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [playing, followPlayback]);

  function seek(ms: number) {
    const value = Math.max(startMs, Math.min(ms, endMs));
    if (player.current) player.current.currentTime = value / 1000;
    setPosition(value);
  }

  function addNote(event: React.FormEvent) {
    event.preventDefault();
    const cue = { startMs: milliseconds(noteStart), endMs: milliseconds(noteEnd), text: text.trim() };
    if (cue.text && cue.startMs >= startMs && cue.endMs > cue.startMs && cue.endMs <= endMs) {
      setNotes(items => [...items, cue].sort((a, b) => a.startMs - b.startMs));
      setText("");
    }
  }

  const level = report.levels.find(item => contains(item, position));
  const words = report.analysis?.words.filter(word => contains(word, position)) ?? [];
  const visible = notes.filter(note => contains(note, position));
  const canAdd = text.trim() && milliseconds(noteStart) >= startMs && milliseconds(noteEnd) <= endMs
    && milliseconds(noteEnd) > milliseconds(noteStart);
  return <section aria-label="Imagem, texto e som da sequência" className="space-y-3">
    {error && <p role="alert">{error}</p>}
    {!ready && !error && <p role="status">Carregando o vídeo original…</p>}
    {url && <video aria-label="Vídeo original da revisão" className="max-h-80 rounded bg-black" src={url}
      ref={player} playsInline preload="metadata"
      onLoadedMetadata={() => { seek(startMs); setReady(true); }}
      onError={() => setError("O navegador não conseguiu reproduzir o vídeo original.")}
      onTimeUpdate={event => { if (!event.currentTarget.paused) followPlayback(); }}
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />}
    <div className="flex items-center gap-3">
      <button type="button" disabled={!ready} onClick={() => {
        const video = player.current;
        if (!video) return;
        if (playing) { video.pause(); return; }
        if (position >= endMs) seek(startMs);
        void video.play().catch(() => setError("Não foi possível reproduzir o trecho."));
      }}>{playing ? "Pausar sequência" : "Reproduzir sequência"}</button>
      <output aria-label="Tempo da sequência">{time(position)} s</output>
      <input className="max-w-lg flex-1" aria-label="Posição na sequência" type="range" min={startMs} max={endMs}
        step="1" value={position} disabled={!ready} onChange={event => seek(Number(event.target.value))} />
    </div>
    {report.hasAudio ? <>
      <div aria-hidden="true" className="flex h-12 max-w-2xl items-end gap-px rounded bg-current/5">
        {report.levels.map(item => <span key={item.startMs}
          className={contains(item, position) ? "min-w-0 grow bg-blue-600" : "min-w-0 grow bg-slate-400"}
          style={{ height: `${Math.max(3, Math.min(100, (item.rmsDbfs + 60) * 100 / 60))}%` }} />)}
      </div>
      <p className="text-sm">Mixagem original · RMS a cada 250 ms {level ? `· ${level.rmsDbfs.toLocaleString("pt-BR")} dBFS` : ""}</p>
    </> : <p>O vídeo não contém faixa de áudio.</p>}
    <p className="text-sm">{report.analysis?.words.length
      ? `Transcrição existente · ${words.map(word => word.text).join(" ") || "Sem palavra marcada neste instante."}`
      : "Sem palavras na transcrição deste trecho. Registre abaixo o texto incorporado à imagem."}</p>
    <p aria-label="Texto em cena">{visible.map(note => note.text).join(" / ") || "Nenhum texto anotado neste instante."}</p>
    <form className="flex flex-wrap items-end gap-3" onSubmit={addNote}>
      <label className="grid gap-1">Texto observado
        <input value={text} maxLength={500} onChange={event => setText(event.target.value)} />
      </label>
      <label className="grid gap-1">Início do texto (s)
        <input className="w-28" type="number" step="0.001" value={noteStart} onChange={event => setNoteStart(event.target.value)} />
      </label>
      <label className="grid gap-1">Fim do texto (s)
        <input className="w-28" type="number" step="0.001" value={noteEnd} onChange={event => setNoteEnd(event.target.value)} />
      </label>
      <button type="submit" disabled={!canAdd}>Anotar texto</button>
    </form>
    {notes.length > 0 && <ul className="space-y-1">{notes.map((note, index) =>
      <li key={index} className="flex gap-3">
        <button type="button" disabled={!ready} className="underline" onClick={() => seek(note.startMs)}>
          {time(note.startMs)}–{time(note.endMs)} s
        </button>
        <span>{note.text}</span>
        <button type="button" aria-label={`Remover texto: ${note.text}`}
          onClick={() => setNotes(items => items.filter((_, i) => i !== index))}>Remover</button>
      </li>)}</ul>}
    <button type="button" onClick={() => saveDownload(new Blob([JSON.stringify({ ...report, screenText: notes }, null, 2)],
      { type: "application/json" }), "revisao-de-sequencia.json")}>Baixar revisão em JSON</button>
  </section>;
}
