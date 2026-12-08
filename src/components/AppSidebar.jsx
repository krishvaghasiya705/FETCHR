import { useRef, useLayoutEffect } from 'react';
import gsap from 'gsap';

const NAV = [
  { id: 'home', label: 'Fetch', icon: 'M4 12h16M12 4l8 8-8 8' },
  { id: 'queue', label: 'Queue', icon: 'M4 6h16M4 12h16M4 18h10' },
  { id: 'history', label: 'History', icon: 'M12 7v5l3 2M21 12a9 9 0 11-3-6.7' },
  { id: 'settings', label: 'Settings', icon: 'M12 9a3 3 0 100 6 3 3 0 000-6zM4 12h2m12 0h2M12 4v2m0 12v2' },
];

export default function AppSidebar({ active, onNavigate, queueCount }) {
  const indicatorRef = useRef(null);
  const navRef = useRef(null);

  useLayoutEffect(() => {
    const idx = NAV.findIndex((n) => n.id === active);
    const btn = navRef.current?.querySelectorAll('.sidebar__item')[idx];
    if (!btn || !indicatorRef.current) return;
    gsap.to(indicatorRef.current, {
      y: btn.offsetTop,
      height: btn.offsetHeight,
      duration: 0.6,
      ease: 'power3.out',
    });
  }, [active]);

  return (
    <aside className="sidebar">
      <div className="sidebar__mark" aria-label="FETCHR">
        <span className="sidebar__glyph">F</span>
      </div>

      <nav className="sidebar__nav" ref={navRef}>
        <span className="sidebar__indicator" ref={indicatorRef} aria-hidden="true" />
        {NAV.map((item) => (
          <button
            key={item.id}
            className={`sidebar__item ${active === item.id ? 'is-active' : ''}`}
            onClick={() => onNavigate(item.id)}
            aria-label={item.label}
            aria-current={active === item.id ? 'page' : undefined}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d={item.icon} />
            </svg>
            <span className="sidebar__label">{item.label}</span>
            {item.id === 'queue' && queueCount > 0 && (
              <span className="sidebar__badge">{queueCount}</span>
            )}
          </button>
        ))}
      </nav>

      <div className="sidebar__foot meta">v0.1</div>
    </aside>
  );
}
