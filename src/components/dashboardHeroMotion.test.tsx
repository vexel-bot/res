import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync('src/components/DashboardImmersiveScene.css', 'utf8');
const source = readFileSync('src/components/DashboardImmersiveScene.tsx', 'utf8');

test('intro crops the official signature with exact C/letter alignment in both themes', () => {
  assert.match(source, /viewBox="226 455 704 215"/);
  assert.match(source, /\['logo_escuro', 'logo_claro'\]/);
  assert.match(source, /x="226" y="455" width="194"/);
  assert.match(source, /x="420" y="455" width="510"/);
  assert.match(source, /aria-hidden="true"/);
  assert.doesNotMatch(source, /<text|<button|<canvas|<video/);
});

test('intro is a single 2.6-second entrance without a loop, full turn or shrinking', () => {
  assert.match(css, /--cd-brand-intro-duration: 2\.6s/);
  assert.match(css, /animation-iteration-count: 1/);
  assert.doesNotMatch(css, /infinite|360deg|--cd-pointer|cd-brand-float/);
  assert.match(css, /rotate\(-16deg\)/);
  assert.match(css, /rotate\(12deg\)/);
  const scales = [...css.matchAll(/\bscale\(([^)]+)\)/g)].map(match => Number(match[1]));
  assert.ok(scales.length > 0 && scales.every(scale => scale >= .96 && scale <= 1));
});

test('horizontal reveal scales only the aperture, never the official letters', () => {
  assert.match(source, /className="cd-brand-reveal-mask"/);
  assert.match(css, /\.cd-brand-reveal-mask \{ transform-box: fill-box; transform-origin: left center; \}/);
  assert.match(css, /@keyframes cd-brand-intro-reveal/);
  assert.match(css, /86%, 100% \{ transform: scaleX\(1\); \}/);
  assert.match(css, /86%, 100% \{ opacity: 1; transform: translateX\(0\); \}/);
});

test('visibility cannot restart a completed intro; completion releases animation layers', () => {
  assert.match(source, /current === 'pending' \? 'running' : current/);
  assert.match(source, /event.animationName === 'cd-brand-intro-reveal'\) setPhase\('done'\)/);
  assert.match(css, /\.cd-space\.is-running\.is-playing/);
  assert.doesNotMatch(css, /\.is-done[^}]*animation-name/);
  assert.match(source, /reducedMotion.removeEventListener\('change', settle\)/);
  assert.match(source, /if \(!cancelled\) setLoaded\(true\)/);
});

test('reduced motion shows full static artwork and the scene keeps its existing footprint', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /animation: none !important; transition: none !important/);
  assert.match(css, /\.cd-space \.cd-brand-signature \{ opacity: 1; \}/);
  assert.match(css, /width: clamp\(275px, 32vw, 440px\)/);
  assert.match(css, /width: min\(60vw, 240px\)/);
  assert.match(css, /aspect-ratio: 704 \/ 215/);
  assert.match(css, /pointer-events: none/);
});
