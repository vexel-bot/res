import React from 'react';
import { X, Sparkles } from 'lucide-react';
import { isStudioTypingTarget, studioCompactWidth, studioDefaultTimelineHeight, studioPanelMaximum, studioPanelMinimum, studioPanelWidths, studioShortcut, studioTimelineHeight, studioTimelineMinimum, studioWorkspaceHeight, type StudioPane, type StudioSide } from './studioWorkspaceModel';

/** Dispatch only to the current editor's existing action; never intercept text undo or another chat. */
export function useStudioShortcuts(root: React.RefObject<HTMLElement | null>, enabled = true) {
  React.useEffect(() => {
    if (!enabled) return;
    const handler = (event: KeyboardEvent) => {
      if (!(event.target instanceof Node) || !root.current?.contains(event.target)) return;
      const action = studioShortcut(event.key, event.ctrlKey || event.metaKey, event.shiftKey, isStudioTypingTarget(event.target));
      if (!action) return;
      const button = root.current.querySelector<HTMLButtonElement>(`button[data-studio-action="${action}"]`);
      if (!button) return;
      event.preventDefault(); if (!button.disabled) button.click();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [root, enabled]);
}

export function StudioKlicButton() {
  const trigger = React.useRef<HTMLButtonElement>(null);
  const wasOpen = React.useRef(false);
  const [expanded, setExpanded] = React.useState(false);
  React.useEffect(() => {
    const visibility = (event: Event) => {
      const open = (event as CustomEvent<boolean>).detail === true;
      if (wasOpen.current && !open && trigger.current?.getClientRects().length) trigger.current.focus({ preventScroll:true });
      wasOpen.current = open; setExpanded(open);
    };
    window.addEventListener('clicko:klic-panel-visibility', visibility);
    return () => window.removeEventListener('clicko:klic-panel-visibility', visibility);
  }, []);
  return <button ref={trigger} type="button" className="studio-klic-access" aria-controls="klic-floating-dialog" aria-expanded={expanded} onClick={() => window.dispatchEvent(new Event('clicko:klic-production-open'))}>
    <Sparkles size={15} aria-hidden="true" />KLIC
  </button>;
}

/** Utilities share the current document; this panel is not another editor/chat. */
export function StudioUtilityPanel({ title, open, onClose, children }: {
  title: string; open: boolean; onClose: () => void; children: React.ReactNode;
}) {
  const heading = React.useId();
  const close = React.useRef<HTMLButtonElement>(null);
  const callback = React.useRef(onClose); callback.current = onClose;
  React.useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    close.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest('.clicko-select-menu')?.querySelector('[role="listbox"]')) return;
      event.preventDefault(); callback.current();
    };
    window.addEventListener('keydown', escape);
    const openKlic = () => callback.current();
    window.addEventListener('clicko:klic-production-open', openKlic);
    return () => { window.removeEventListener('keydown', escape); window.removeEventListener('clicko:klic-production-open', openKlic); if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, [open]);
  if (!open) return null;
  return <aside className="studio-utility-panel" role="dialog" aria-modal="false" aria-labelledby={heading}>
    <header><h2 id={heading}>{title}</h2><button ref={close} type="button" onClick={onClose} aria-label={`Fechar ${title}`}><X size={17} /></button></header>
    <div className="studio-utility-panel__body">{children}</div>
  </aside>;
}

export function StudioEditorFrame({ toolbar, materials, preview, inspector, timeline, timelineToolbar, pane, onPaneChange, className = '' }: {
  toolbar: React.ReactNode; materials: React.ReactNode; preview: React.ReactNode; inspector?: React.ReactNode;
  timeline?: React.ReactNode; timelineToolbar?: React.ReactNode; pane: StudioPane; onPaneChange: (pane: StudioPane) => void; className?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const bar = React.useRef<HTMLDivElement>(null);
  const switcher = React.useRef<HTMLElement>(null);
  const timelineControls = React.useRef<HTMLDivElement>(null);
  const [{ height, width, toolbarHeight, controlsHeight }, setBounds] = React.useState({ height: 560, width: 1000, toolbarHeight: 50, controlsHeight: 0 });
  const [timelineSize, setTimelineSize] = React.useState<number | undefined>(undefined);
  const [preferences, setPreferences] = React.useState<Partial<Record<StudioSide, number>>>({});
  const widths = studioPanelWidths(width, preferences, Boolean(inspector));
  const monitorMinimum = timelineToolbar ? 212 : 160;
  const timelineMinimum = timelineToolbar ? Math.max(144, controlsHeight + 64) : studioTimelineMinimum;
  const actualTimeline = studioTimelineHeight(timelineSize ?? studioDefaultTimelineHeight(height), height, toolbarHeight, timelineMinimum, monitorMinimum);
  const id = React.useId();
  React.useLayoutEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    const workspace = frame.closest('.studios-workspace');
    const stage = frame.closest('.clicko-main-stage');
    let animation = 0;
    const update = () => {
      if (!frame.getClientRects().length) return;
      const rect = frame.getBoundingClientRect();
      const viewport = window.visualViewport;
      const stageRect = stage?.getBoundingClientRect();
      const bottom = Math.min(stageRect?.bottom ?? Infinity, (viewport?.height ?? window.innerHeight) + (viewport?.offsetTop ?? 0));
      const top = rect.top + (stage?.scrollTop ?? 0);
      const w = frame.clientWidth;
      const toolbarHeight = Math.ceil(bar.current?.getBoundingClientRect().height ?? 50);
      const paneHeight = Math.ceil(switcher.current?.getBoundingClientRect().height ?? 0);
      const controlsHeight = Math.ceil(timelineControls.current?.getBoundingClientRect().height ?? 0);
      const editorMinimum = timelineControls.current ? 212 + Math.max(144, controlsHeight + 64) : 260;
      const height = studioWorkspaceHeight(bottom, top, toolbarHeight + (w <= studioCompactWidth ? paneHeight + Math.max(200, controlsHeight + 85) : editorMinimum));
      setBounds(previous => previous.height === height && previous.width === w && previous.toolbarHeight === toolbarHeight && previous.controlsHeight === controlsHeight
        ? previous : { height, width:w, toolbarHeight, controlsHeight });
    };
    const schedule = () => { cancelAnimationFrame(animation); animation = requestAnimationFrame(update); };
    update();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule);
    const observed = new Set([frame, bar.current, switcher.current, timelineControls.current, stage, workspace, ...Array.from(workspace?.children ?? []), frame.parentElement]);
    observed.forEach(element => { if (element) observer?.observe(element); });
    window.addEventListener('resize', schedule); window.visualViewport?.addEventListener('resize', schedule);
    return () => { cancelAnimationFrame(animation); observer?.disconnect(); window.removeEventListener('resize', schedule); window.visualViewport?.removeEventListener('resize', schedule); };
  }, []);
  const panes: Array<[StudioPane, string]> = [['preview', 'Prévia'], ['materials', 'Materiais'], ...(inspector ? [['properties', 'Propriedades'] as [StudioPane, string]] : []), ...(timeline ? [['timeline', 'Timeline'] as [StudioPane, string]] : [])];
  const active = panes.some(([key]) => key === pane) ? pane : 'preview';
  const sideResize = (side: StudioSide) => {
    const other = widths[side === 'materials' ? 'properties' : 'materials'];
    const max = studioPanelMaximum(width, other, side);
    return <StudioResizeHandle key={side} orientation="vertical" label={side === 'materials' ? 'Redimensionar materiais' : 'Redimensionar propriedades'}
      controls={`${id}-${side}`} value={widths[side]} min={studioPanelMinimum[side]} max={max}
      direction={side === 'materials' ? 1 : -1} onChange={value => setPreferences(previous => ({ ...previous, [side]:value }))} />;
  };
  return <div ref={ref} className={`studio-editor-frame ${inspector ? 'has-inspector' : ''} ${className}`} data-pane={active}
    style={{ height, '--studio-timeline-height': `${actualTimeline}px`, '--studio-materials-width': `${widths.materials}px`, '--studio-properties-width': `${widths.properties}px` } as React.CSSProperties}>
    <div ref={bar} className="studio-editor-toolbar">{toolbar}</div>
    <nav ref={switcher} className="studio-pane-switcher" aria-label="Painéis do editor">{panes.map(([key, label]) => <button type="button" key={key} aria-pressed={active === key} aria-controls={`${id}-${key}`} onClick={() => onPaneChange(key)}>{label}</button>)}</nav>
    <div className="studio-editor-stage">
      <aside id={`${id}-materials`} className="studio-region studio-materials" aria-label="Materiais e camadas">{materials}</aside>
      {sideResize('materials')}
      <div id={`${id}-preview`} className="studio-region studio-preview" role="region" aria-label="Visualização do projeto">{preview}</div>
      {inspector && sideResize('properties')}
      {inspector && <aside id={`${id}-properties`} className="studio-region studio-inspector" aria-label="Propriedades da seleção">{inspector}</aside>}
    </div>
    {timeline && <div id={`${id}-timeline`} className="studio-editor-timeline">
      <StudioResizeHandle orientation="horizontal" label="Redimensionar timeline" controls={`${id}-timeline-content`}
        value={actualTimeline} min={timelineMinimum} max={studioTimelineHeight(520, height, toolbarHeight, timelineMinimum, monitorMinimum)} direction={-1} onChange={setTimelineSize}/>
      {timelineToolbar && <div className="studio-timeline-controls" ref={timelineControls}>{timelineToolbar}</div>}
      <div id={`${id}-timeline-content`} className="studio-timeline-content" tabIndex={timelineToolbar ? 0 : undefined}
        role={timelineToolbar ? 'region' : undefined} aria-label={timelineToolbar ? 'Faixas da timeline' : undefined}>{timeline}</div>
    </div>}
  </div>;
}

function StudioResizeHandle({ orientation, label, controls, min, max, value, direction, onChange }: {
  orientation: 'vertical' | 'horizontal'; label: string; controls: string; min: number; max: number;
  value: number; direction: 1 | -1; onChange: (value: number) => void;
}) {
  const drag = React.useRef<{ coordinate: number; value: number; id: number } | undefined>(undefined);
  const horizontal = orientation === 'horizontal';
  const coordinate = (event: React.PointerEvent) => horizontal ? event.clientY : event.clientX;
  const change = (next: number) => onChange(Math.round(Math.min(max, Math.max(min, next))));
  return <div className={horizontal ? 'studio-timeline-resize' : 'studio-side-resize'} role="separator" tabIndex={0}
    aria-label={label} aria-orientation={orientation} aria-controls={controls} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
    onKeyDown={event => {
      const delta = event.key === (horizontal ? 'ArrowUp' : 'ArrowLeft') ? -20 : event.key === (horizontal ? 'ArrowDown' : 'ArrowRight') ? 20 : 0;
      if (delta || event.key === 'Home' || event.key === 'End') { event.preventDefault(); change(event.key === 'Home' ? min : event.key === 'End' ? max : value + delta * direction); }
    }}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      drag.current = { coordinate: coordinate(event), value, id:event.pointerId };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => { const start = drag.current; if (start?.id === event.pointerId) change(start.value + (coordinate(event) - start.coordinate) * direction); }}
    onPointerUp={event => { if (drag.current?.id === event.pointerId) drag.current = undefined; }}
    onPointerCancel={() => { drag.current = undefined; }}
    onLostPointerCapture={() => { drag.current = undefined; }} />;
}
