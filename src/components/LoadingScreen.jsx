import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { thumb } from '../data/mock';

const TILES = [
  { src: thumb('fetchr-load-1', 480, 640), w: 150, h: 200 },
  { src: thumb('fetchr-load-2', 480, 640), w: 190, h: 250 },
  { src: thumb('fetchr-load-3', 480, 640), w: 160, h: 214 },
  { src: thumb('fetchr-load-4', 480, 640), w: 200, h: 260 },
  { src: thumb('fetchr-load-5', 480, 640), w: 150, h: 200 },
];

const WORDS = 'Fetch · Preview · Configure · Download · History · ';
const MAX_ASSET_WAIT = 3200;
const BRAND = 'FETCHR'.split('');

const preload = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = resolve;
    img.onerror = resolve;
    img.src = src;
  });

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function LoadingScreen({ onDone }) {
  const rootRef = useRef(null);
  const counterRef = useRef(null);
  const barRef = useRef(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let alive = true;
    const counter = { v: 0 };

    const ctx = gsap.context(() => {
      gsap.from('.ld-orb', { scale: 0.3, opacity: 0, duration: 1.6, ease: 'power3.out', stagger: 0.15 });
      gsap.from('.ld-letter', {
        yPercent: 110,
        rotate: 8,
        opacity: 0,
        duration: 1,
        ease: 'power4.out',
        stagger: 0.07,
        delay: 0.15,
      });
      gsap.from('.ld-meta-row, .ld-bar', {
        opacity: 0,
        y: 12,
        duration: 0.7,
        stagger: 0.1,
        delay: 0.5,
        ease: 'power3.out',
      });
      gsap.fromTo(
        '.ld-tile__inner',
        { clipPath: 'inset(100% 0% 0% 0%)' },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 1.2,
          ease: 'expo.out',
          stagger: { each: 0.12, from: 'center' },
          delay: 0.4,
        }
      );
      gsap.fromTo('.ld-tile img', { scale: 1.4 }, { scale: 1, duration: 2, ease: 'power3.out', delay: 0.4 });

      if (!reduce) {
        gsap.fromTo(
          '.ld-tile',
          { y: 0 },
          {
            y: (i) => (i % 2 ? -22 : 22),
            duration: 2.4,
            ease: 'sine.inOut',
            yoyo: true,
            repeat: -1,
            stagger: 0.2,
            delay: 0.4,
          }
        );
        gsap.to('.ld-orb--a', { x: 'random(-120, 120)', y: 'random(-90, 90)', duration: 5, ease: 'sine.inOut', yoyo: true, repeat: -1 });
        gsap.to('.ld-orb--b', { x: 'random(-120, 120)', y: 'random(-90, 90)', duration: 6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
        gsap.to('.ld-marquee__track', { xPercent: -50, duration: 16, ease: 'none', repeat: -1 });
      }

      const progress = gsap.to(counter, {
        v: 100,
        duration: reduce ? 0.4 : 2.6,
        ease: 'power2.inOut',
        onUpdate: () => {
          if (counterRef.current) {
            counterRef.current.textContent = String(Math.round(counter.v)).padStart(3, '0');
          }
          if (barRef.current) {
            barRef.current.style.transform = `scaleX(${counter.v / 100})`;
          }
        },
      });

      const counterDone = new Promise((resolve) => progress.eventCallback('onComplete', resolve));
      const assets = Promise.race([
        Promise.all(TILES.map((t) => preload(t.src))),
        wait(MAX_ASSET_WAIT),
      ]);

      Promise.all([assets, counterDone]).then(() => {
        if (!alive) return;
        gsap
          .timeline({ onComplete: () => alive && doneRef.current?.() })
          .to('.ld-tile__inner', {
            clipPath: 'inset(0% 0% 100% 0%)',
            duration: 0.7,
            ease: 'power3.in',
            stagger: { each: 0.07, from: 'end' },
          })
          .to('.ld-tile', { x: -80, opacity: 0, duration: 0.6, ease: 'power2.in', stagger: 0.05 }, '<0.1')
          .to('.ld-letter', { yPercent: -110, duration: 0.8, ease: 'power4.in', stagger: 0.03 }, '<')
          .to('.ld-center > .ld-meta-row, .ld-center > .ld-bar, .ld-marquee', { opacity: 0, duration: 0.4 }, '<')
          .to(rootRef.current, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.1, ease: 'expo.inOut' }, '-=0.25');
      });
    }, rootRef);

    return () => {
      alive = false;
      ctx.revert();
    };
  }, []);

  return (
    <div ref={rootRef} className="ld" role="status" aria-label="Loading FETCHR">
      <div className="ld-bg" aria-hidden="true">
        <span className="ld-orb ld-orb--a" />
        <span className="ld-orb ld-orb--b" />
        <span className="ld-orb ld-orb--c" />
      </div>

      <div className="ld-center">
        <div className="ld-brand display" aria-hidden="true">
          {BRAND.map((c, i) => (
            <span key={i} className="ld-letter">{c}</span>
          ))}
        </div>

        <div className="ld-meta-row">
          <span className="meta">Preparing your workspace</span>
          <span className="ld-count display" ref={counterRef}>000</span>
        </div>

        <div className="ld-bar">
          <div className="ld-bar__fill" ref={barRef} />
        </div>
      </div>

      <div className="ld-gallery" aria-hidden="true">
        {TILES.map((t, i) => (
          <div key={i} className="ld-tile" style={{ '--w': `${t.w}px`, '--h': `${t.h}px` }}>
            <div className="ld-tile__inner">
              <img src={t.src} alt="" />
            </div>
          </div>
        ))}
      </div>

      <div className="ld-marquee" aria-hidden="true">
        <div className="ld-marquee__track">
          <span>{WORDS.repeat(3)}</span>
          <span>{WORDS.repeat(3)}</span>
        </div>
      </div>
    </div>
  );
}
