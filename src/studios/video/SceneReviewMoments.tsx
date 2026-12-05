import React from "react";
import { momentLabels, reviewSeconds, type ReviewMoment, type ReviewMomentKind } from "./sceneReviewModel";

export function SceneReviewMoments({ items, position, start, end, ready, seek, onChange }: {
  items: ReviewMoment[];
  position: number;
  start: number;
  end: number;
  ready: boolean;
  seek: (ms: number) => void;
  onChange: (items: ReviewMoment[]) => void;
}) {
  const [editing, setEditing] = React.useState<string>();
  const [kind, setKind] = React.useState<ReviewMomentKind>("cue");
  const [instant, setInstant] = React.useState("");
  const [description, setDescription] = React.useState("");
  const atMs = instant.trim() ? Math.round(Number(instant) * 1000) : position;
  const canMark = ready && !!description.trim() && atMs >= start && atMs <= end && (editing || items.length < 30);
  const upcoming = items.findIndex(moment => moment.atMs > position);
  const active = (upcoming === -1 ? items.length : upcoming) - 1;

  function clear() {
    setEditing(undefined);
    setInstant("");
    setDescription("");
  }

  return <section aria-label="Momentos da cena" className="space-y-2 border-t border-current/20 pt-3">
    <h4 className="font-medium">Momentos da cena</h4>
    <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
      event.preventDefault();
      if (!canMark) return;
      const entry = { id: editing ?? crypto.randomUUID(), kind, atMs, description: description.trim() };
      onChange([...items.filter(item => item.id !== editing), entry].sort((a, b) => a.atMs - b.atMs));
      clear();
    }}>
      <label className="grid gap-1">Função do momento
        <select aria-label="Função do momento" value={kind} onChange={event => setKind(event.target.value as ReviewMomentKind)}>
          {Object.entries(momentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="grid gap-1">Instante (s)
        <input className="w-28" type="number" min={start / 1000} max={end / 1000} step="0.001"
          placeholder={String(position / 1000)} value={instant} onChange={event => setInstant(event.target.value)} />
      </label>
      <label className="grid grow gap-1">O que acontece neste instante?
        <input maxLength={500} value={description} onChange={event => setDescription(event.target.value)} />
      </label>
      <button type="submit" disabled={!canMark}>{editing ? "Atualizar momento" : "Marcar momento"}</button>
      {editing && <button type="button" onClick={clear}>Cancelar edição</button>}
    </form>
    {items.length === 30 && <p className="text-sm">Limite de 30 momentos nesta revisão.</p>}
    {items.length > 0 && <ol aria-label="Momentos marcados" className="grid gap-1">
      {items.map((item, index) => <li key={item.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <button type="button" className="underline" disabled={!ready} aria-current={index === active ? "step" : undefined}
          onClick={() => seek(item.atMs)}>{reviewSeconds(item.atMs)} s · {momentLabels[item.kind]}</button>
        <span>{item.description}</span>
        {index > 0 && <span className="tabular-nums">+{reviewSeconds(item.atMs - items[index - 1].atMs)} s desde a marca anterior</span>}
        <button type="button" aria-label={`Editar momento: ${item.description}`} onClick={() => {
          setEditing(item.id);
          setKind(item.kind);
          setInstant(String(item.atMs / 1000));
          setDescription(item.description);
        }}>Editar</button>
        <button type="button" aria-label={`Remover momento: ${item.description}`} onClick={() => {
          onChange(items.filter(moment => moment.id !== item.id));
          if (editing === item.id) clear();
        }}>Remover</button>
      </li>)}
    </ol>}
  </section>;
}
