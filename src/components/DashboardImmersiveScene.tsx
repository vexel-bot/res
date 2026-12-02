import { useEffect, useId, useState } from 'react';
import './DashboardImmersiveScene.css';

type DashboardImmersiveSceneProps = { playing: boolean };
type IntroPhase = 'pending' | 'running' | 'done';

/** Both parts crop the same official artwork; no retyped letters or approximate spacing. */
export function DashboardImmersiveScene({ playing }: DashboardImmersiveSceneProps) {
  const id = useId().replace(/:/g, '');
  const [loaded, setLoaded] = useState(false);
  const [phase, setPhase] = useState<IntroPhase>('pending');

  useEffect(() => {
    let cancelled = false;
    const images = ['logo_escuro', 'logo_claro'].map(asset => {
      const image = new Image();
      image.src = `/branding/${asset}.png`;
      return image.decode();
    });
    Promise.all(images).then(() => {
      if (!cancelled) setLoaded(true);
    }).catch(() => {
      // A failed variant must not leave the other palette hidden indefinitely.
      if (!cancelled) setPhase('done');
    });
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const settle = () => { if (reducedMotion.matches) setPhase('done'); };
    settle();
    reducedMotion.addEventListener('change', settle);
    return () => {
      cancelled = true;
      reducedMotion.removeEventListener('change', settle);
    };
  }, []);

  useEffect(() => {
    if (loaded && playing) setPhase(current => current === 'pending' ? 'running' : current);
  }, [loaded, playing]);

  return <div className={`cd-space is-${phase}${playing ? ' is-playing' : ''}`} aria-hidden="true">
    <div className="cd-space-light" />
    <div className="cd-space-object">
      <div className="cd-brand-signature">
        <svg viewBox="226 455 704 215" xmlns="http://www.w3.org/2000/svg" focusable="false"
          onAnimationEnd={event => {
            if (event.animationName === 'cd-brand-intro-reveal') setPhase('done');
          }}>
          <defs>
            <filter id={`${id}-invert`} colorInterpolationFilters="sRGB">
              <feColorMatrix type="matrix" values="-1 0 0 0 1  0 -1 0 0 1  0 0 -1 0 1  0 0 0 1 0" />
            </filter>
            {(['dark', 'light'] as const).map(theme => <mask key={theme}
              id={`${id}-logo-${theme}`} maskUnits="userSpaceOnUse" x="226" y="455" width="704" height="215"
              style={{ maskType: 'luminance' }}>
              <image href={`/branding/logo_${theme === 'dark' ? 'escuro' : 'claro'}.png`} width="1125" height="1125"
                filter={theme === 'light' ? `url(#${id}-invert)` : undefined} />
            </mask>)}
            <clipPath id={`${id}-symbol`} clipPathUnits="userSpaceOnUse">
              <rect x="226" y="455" width="194" height="215" />
            </clipPath>
            <clipPath id={`${id}-letters`} clipPathUnits="userSpaceOnUse">
              <rect className="cd-brand-reveal-mask" x="420" y="455" width="510" height="215" />
            </clipPath>
          </defs>
          {(['symbol', 'letters'] as const).map(part => <g key={part}
            className={part === 'symbol' ? 'cd-brand-emblem' : 'cd-brand-wordmark'}>
            <g clipPath={`url(#${id}-${part})`}>
              {(['dark', 'light'] as const).map(theme => <rect key={theme}
                className={`cd-brand-ink-${theme}`} x="226" y="455" width="704" height="215"
                fill={theme === 'dark' ? '#fff' : '#000'} mask={`url(#${id}-logo-${theme})`} />)}
            </g>
          </g>)}
        </svg>
      </div>
    </div>
    <div className="cd-space-shadow" />
  </div>;
}
