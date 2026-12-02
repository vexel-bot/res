import React from 'react';
import { apiFetchBlob } from '../../api';
import type { LocalDocument } from './localApi';
import { valueAt, containsPoint, canvasDocumentPoint } from './localModel';
type Move = { id: string; x: number; y: number };

export function LocalMonitor({ doc, frame, selected, onSelect, onMove }: {
    doc: LocalDocument;
    frame: number;
    selected?: string;
    onSelect: (id: string) => void;
    onMove?: (position: Move) => void;
}) {
    const canvas = React.useRef<HTMLCanvasElement>(null);
    const [images, setImages] = React.useState<Record<string, HTMLImageElement>>({});
    const [imageError, setImageError] = React.useState('');
    const [moving, setMoving] = React.useState<Move>();
    const drag = React.useRef<{ pointer: number; id: string; startX: number; startY: number; x: number; y: number; scale: number } | undefined>(undefined);
    const page = doc.composition.pages[0];
    const assetIds = [...new Set(page.layers.map(layer => layer.properties.assetId).filter(Boolean))] as string[];
    const assetKey = JSON.stringify(assetIds);
    React.useEffect(() => {
        const controller = new AbortController();
        const urls: string[] = [];
        setImageError('');
        void Promise.all(assetIds.map(async (id) => {
            const url = URL.createObjectURL(await apiFetchBlob(`/api/v1/assets/${encodeURIComponent(id)}/content`, controller.signal));
            urls.push(url);
            const image = new Image();
            image.src = url;
            await image.decode();
            return [id, image] as const;
        })).then(entries => { if (!controller.signal.aborted)
            setImages(Object.fromEntries(entries)); })
            .catch(() => { if (!controller.signal.aborted)
            setImageError('Não foi possível carregar uma das imagens da prévia.'); });
        return () => { controller.abort(); urls.forEach(URL.revokeObjectURL); };
    }, [assetKey]);
    React.useEffect(() => {
        const element = canvas.current;
        if (!element)
            return;
        // Logical pixel dimensions preserve exported proportions; Retina gets native resolution.
        element.width = page.width;
        element.height = page.height;
        const context = element.getContext('2d');
        if (!context)
            return;
        const ctx = context;
        ctx.clearRect(0, 0, page.width, page.height);
        ctx.fillStyle = page.background;
        ctx.fillRect(0, 0, page.width, page.height);
        const total = doc.composition.mediaTimeline?.durationFrames || 1;
        for (const layer of [...page.layers].sort((a, b) => a.zIndex - b.zIndex)) {
            const style = layer.properties;
            const t = frame - (style.startFrame || 0);
            if (!layer.visible || t < 0 || t >= (style.durationFrames || total))
                continue;
            const position = moving?.id === layer.id ? moving : layer;
            const x = position.x + valueAt(style.keyframes, 'x', 0, t), y = position.y + valueAt(style.keyframes, 'y', 0, t);
            const scale = valueAt(style.keyframes, 'scale', 1, t);
            ctx.save();
            ctx.translate(x + layer.width / 2, y + layer.height / 2);
            ctx.rotate(valueAt(style.keyframes, 'rotation', layer.rotation, t) * Math.PI / 180);
            ctx.scale(scale, scale);
            ctx.globalAlpha = valueAt(style.keyframes, 'opacity', layer.opacity, t);
            ctx.translate(-layer.width / 2, -layer.height / 2);
            const reveal = valueAt(style.keyframes, 'revealProgress', 1, t);
            if (reveal < 1) {
                const vertical = style.revealDirection === 'top' || style.revealDirection === 'bottom';
                ctx.beginPath();
                ctx.rect(style.revealDirection === 'right' ? layer.width * (1 - reveal) : 0,
                    style.revealDirection === 'bottom' ? layer.height * (1 - reveal) : 0,
                    layer.width * (vertical ? 1 : reveal), layer.height * (vertical ? reveal : 1));
                ctx.clip();
            }
            if (style.perspectiveTilt) {
                const tilt = style.perspectiveTilt;
                ctx.transform(1, tilt * layer.height / layer.width, 0, 1 - Math.abs(tilt), 0, Math.max(0, -tilt * layer.height));
            }
            if (style.shadow) {
                ctx.shadowColor = '#00000038';
                ctx.shadowBlur = 4;
            }
            if (layer.kind === 'shape') {
                ctx.fillStyle = style.fill || '#FF7F50';
                if (style.gradientEnd) {
                    const gradient = ctx.createLinearGradient(0, 0, 0, layer.height);
                    gradient.addColorStop(0, style.fill || '#FF7F50');
                    gradient.addColorStop(1, style.gradientEnd);
                    ctx.fillStyle = gradient;
                }
                ctx.beginPath();
                if (style.shape === 'ellipse')
                    ctx.ellipse(layer.width / 2, layer.height / 2, layer.width / 2, layer.height / 2, 0, 0, 2 * Math.PI);
                else
                    ctx.roundRect(0, 0, layer.width, layer.height, Math.min(style.radius || 0, layer.width / 2, layer.height / 2));
                ctx.fill();
            }
            else if (layer.kind === 'image' && style.assetId && images[style.assetId]) {
                const image = images[style.assetId];
                const crop = style.crop || { x: 0, y: 0, width: 1, height: 1 };
                let sw = image.width * crop.width, sh = image.height * crop.height, sx = image.width * crop.x, sy = image.height * crop.y;
                const ratio = Math.max(layer.width / sw, layer.height / sh);
                const w = layer.width / ratio, h = layer.height / ratio;
                sx += (sw - w) / 2;
                sy += (sh - h) / 2;
                sw = w;
                sh = h;
                ctx.filter = `brightness(${style.brightness ?? 1}) contrast(${style.contrast ?? 1}) saturate(${style.saturation ?? 1})`;
                ctx.drawImage(image, sx, sy, sw, sh, 0, 0, layer.width, layer.height);
            }
            else if (layer.kind === 'text') {
                const size = style.fontSize || 48;
                ctx.font = `${style.fontWeight || 700} ${size}px ${style.fontFamily === 'Liberation Sans' ? 'Arial' : '"Segoe UI", system-ui, sans-serif'}`;
                ctx.fillStyle = style.color || '#FFFFFF';
                ctx.textBaseline = 'top';
                ctx.textAlign = style.align || 'left';
                const lines: string[] = [];
                for (const paragraph of (style.text || '').split('\n')) {
                    let line = '';
                    for (const word of paragraph.split(/\s+/)) {
                        const next = (line + ' ' + word).trim();
                        if (ctx.measureText(next).width > layer.width && line) {
                            lines.push(line);
                            line = word;
                        }
                        else
                            line = next;
                    }
                    lines.push(line);
                }
                let wordIndex = 0;
                lines.forEach((line, row) => {
                    const width = ctx.measureText(line).width;
                    const left = style.align === 'center' ? (layer.width - width) / 2 : style.align === 'right' ? layer.width - width : 0;
                    let prefix = '';
                    ctx.textAlign = 'left';
                    for (const word of line.split(/\s+/).filter(Boolean)) {
                        if (style.textReveal !== 'words' || t >= wordIndex * (style.wordStaggerFrames || 6))
                            ctx.fillText(word, left + ctx.measureText(prefix).width, row * size * 1.3);
                        prefix += word + ' ';
                        wordIndex++;
                    }
                });
            }
            ctx.restore();
        }
    }, [doc.composition, frame, images, moving]);
    const visibleLayers = page.layers.filter(layer => layer.visible && frame >= (layer.properties.startFrame || 0) && frame < (layer.properties.startFrame || 0) + (layer.properties.durationFrames || doc.composition.mediaTimeline?.durationFrames || 1));
    function start(event: React.PointerEvent<HTMLCanvasElement>) {
        if (event.button !== 0 || !event.isPrimary || drag.current) return;
        const box = event.currentTarget.getBoundingClientRect();
        const point = canvasDocumentPoint(event.clientX - box.left, event.clientY - box.top, box.width, box.height, page.width, page.height);
        if (!point) return;
        const { x, y } = point;
        const layer = [...visibleLayers].sort((a, b) => b.zIndex - a.zIndex).find(layer => {
            const relative = frame - (layer.properties.startFrame || 0);
            return valueAt(layer.properties.keyframes, 'opacity', layer.opacity, relative) > .02
                && valueAt(layer.properties.keyframes, 'revealProgress', 1, relative) > .02
                && containsPoint(layer, frame, x, y);
        });
        if (!layer) return;
        if (!onMove || layer.locked) { onSelect(layer.id); return; }
        drag.current = { pointer: event.pointerId, id: layer.id, startX: event.clientX, startY: event.clientY,
            x: layer.x, y: layer.y, scale: Math.min(box.width / page.width, box.height / page.height) };
        event.currentTarget.setPointerCapture(event.pointerId);
    }
    function position(event: React.PointerEvent<HTMLCanvasElement>) {
        const current = drag.current;
        if (!current || current.pointer !== event.pointerId) return;
        const dx = event.clientX - current.startX, dy = event.clientY - current.startY;
        if (Math.hypot(dx, dy) < 4) return;
        return { id: current.id, x: Math.round(current.x + dx / current.scale), y: Math.round(current.y + dy / current.scale) };
    }
    function end(event: React.PointerEvent<HTMLCanvasElement>, commit: boolean) {
        const current = drag.current;
        if (current?.pointer !== event.pointerId) return;
        const next = commit && position(event);
        drag.current = undefined;
        setMoving(undefined);
        if (next) onMove?.(next);
        if (commit) onSelect(current.id);
    }
    return <div className="lp-monitor"><canvas ref={canvas} tabIndex={0} onPointerDown={start}
        onPointerMove={event => { if (drag.current?.pointer === event.pointerId) setMoving(position(event)); }}
        onPointerUp={event => end(event, true)} onPointerCancel={event => end(event, false)}
        onLostPointerCapture={event => end(event, false)} className={onMove ? 'lp-monitor-editable' : undefined}
        aria-label="Prévia de edição do projeto"/>{imageError && <p role="alert">{imageError}</p>}
        <p>{selected ? `Elemento: ${page.layers.find(layer => layer.id === selected)?.name || ''}` : 'Selecione em Camadas ou arraste um elemento na prévia.'}</p></div>;
}
