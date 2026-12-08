import { useEffect, useRef } from 'react';
import gsap from 'gsap';

export default function Modal({ open, onClose, children, label }) {
  const panelRef = useRef(null);
  const overlayRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    gsap.fromTo(overlayRef.current, { opacity: 0 }, { opacity: 1, duration: 0.3 });
    gsap.fromTo(panelRef.current, { opacity: 0, y: 24, scale: 0.98 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'power3.out' });
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div ref={overlayRef} className="modal" role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <div ref={panelRef} className="modal__panel" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
