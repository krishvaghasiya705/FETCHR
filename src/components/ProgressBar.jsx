export default function ProgressBar({ value, status = 'active' }) {
  const progress = Math.min(100, Math.max(0, Number(value) || 0));

  return (
    <div className={`progress progress--${status}`} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress__fill" style={{ width: `${progress}%` }} />
    </div>
  );
}
