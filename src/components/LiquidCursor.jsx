import { useEffect, useRef } from 'react';
import gsap from 'gsap';

const INTERACTIVE = 'a, button, input, textarea, select, [role="tab"], [role="switch"], [data-cursor]';
const BLOBS = [0, 1, 2, 3, 4, 5];

export default function LiquidCursor() {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!root || !finePointer || reduceMotion) return undefined;

    const html = document.documentElement;
    html.classList.add('has-liquid-cursor');

    const glass = root.querySelector('.lc-glass');
    const goo = root.querySelector('.lc-goo');
    const blobs = Array.from(root.querySelectorAll('.lc-blob'));
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;

    gsap.set([glass, ...blobs], { xPercent: -50, yPercent: -50, x: cx, y: cy });
    gsap.set([glass, goo], { opacity: 0 });

    const glassX = gsap.quickTo(glass, 'x', { duration: 0.16, ease: 'power3.out' });
    const glassY = gsap.quickTo(glass, 'y', { duration: 0.16, ease: 'power3.out' });
    const blobX = blobs.map((el, i) => gsap.quickTo(el, 'x', { duration: 0.22 + i * 0.075, ease: 'power3.out' }));
    const blobY = blobs.map((el, i) => gsap.quickTo(el, 'y', { duration: 0.22 + i * 0.075, ease: 'power3.out' }));

    let shown = false;

    const onMove = (e) => {
      if (!shown) {
        shown = true;
        gsap.to([glass, goo], { opacity: 1, duration: 0.5, ease: 'power2.out' });
      }
      glassX(e.clientX);
      glassY(e.clientY);
      blobX.forEach((f) => f(e.clientX));
      blobY.forEach((f) => f(e.clientY));
      root.classList.toggle('is-hover', Boolean(e.target.closest?.(INTERACTIVE)));
    };

    const onDown = () => root.classList.add('is-press');
    const onUp = () => root.classList.remove('is-press');
    const onLeave = () => gsap.to([glass, goo], { opacity: 0, duration: 0.3 });
    const onEnter = () => shown && gsap.to([glass, goo], { opacity: 1, duration: 0.3 });

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseenter', onEnter);

    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseenter', onEnter);
      html.classList.remove('has-liquid-cursor');
      gsap.killTweensOf([glass, goo, ...blobs]);
    };
  }, []);

  return (
    <div ref={rootRef} className="lc" aria-hidden="true">
      <svg className="lc-defs" width="0" height="0" focusable="false">
        <defs>
          <filter id="lc-goo" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <div className="lc-goo">
        {BLOBS.map((i) => (
          <span key={i} className="lc-blob" style={{ width: 30 - i * 3.5, height: 30 - i * 3.5 }} />
        ))}
      </div>

      <div className="lc-glass">
        <span className="lc-glass__sheen" />
      </div>
    </div>
  );
}
