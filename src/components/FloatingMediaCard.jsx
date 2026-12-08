import { useRef } from 'react';
import gsap from 'gsap';

export default function FloatingMediaCard({ item, className = '', depth = 1, delay = 0 }) {
  const ref = useRef(null);

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(el, {
      rotateY: px * 10,
      rotateX: -py * 10,
      duration: 0.5,
      ease: 'power2.out',
      transformPerspective: 900,
    });
  };

  const handleLeave = () => {
    gsap.to(ref.current, { rotateX: 0, rotateY: 0, duration: 0.8, ease: 'elastic.out(1, 0.6)' });
  };

  return (
    <div
      ref={ref}
      className={`float-card ${className}`}
      style={{ '--depth': depth, animationDelay: `${delay}s` }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div className="float-card__frame">
        <img src={item.thumb} alt="" loading="lazy" />
        <div className="float-card__shade" />
      </div>
      <div className="float-card__meta">
        <span className="float-card__title">{item.title}</span>
        <span className="meta">{item.duration}</span>
      </div>
    </div>
  );
}
