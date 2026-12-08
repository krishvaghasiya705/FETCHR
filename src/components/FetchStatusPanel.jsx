const STAGES = [
  { id: 'initializing', title: 'Initializing FETCHR...', detail: 'Preparing your request' },
  { id: 'connecting', title: 'Connecting to source...', detail: 'Establishing media connection' },
  { id: 'extracting', title: 'Extracting video information...', detail: 'Analyzing title, thumbnail and available formats' },
  { id: 'processing', title: 'Processing media information...', detail: 'Getting your preview ready' },
];

export default function FetchStatusPanel({ stage, error, onRetry }) {
  if (!stage && !error) return null;

  if (error) {
    return (
      <div className="fetch-status fetch-status--error" role="alert">
        <span className="fetch-status__icon" aria-hidden="true">!</span>
        <div className="fetch-status__copy">
          <strong>We couldn’t fetch this media.</strong>
          <span>{error}</span>
        </div>
        <button className="fetch-status__retry" type="button" onClick={onRetry}>Retry <span aria-hidden="true">↻</span></button>
      </div>
    );
  }

  if (stage === 'completed') {
    return (
      <div className="fetch-status fetch-status--complete" role="status" aria-live="polite">
        <span className="fetch-status__icon" aria-hidden="true">✓</span>
        <div className="fetch-status__copy">
          <strong>Media is ready.</strong>
          <span>Opening your preview</span>
        </div>
      </div>
    );
  }

  const activeIndex = STAGES.findIndex((item) => item.id === stage);
  const activeStage = STAGES[Math.max(0, activeIndex)];

  return (
    <div className="fetch-status" role="status" aria-live="polite">
      <div className="fetch-status__top">
        <span className="fetch-status__orb" aria-hidden="true"><i /></span>
        <div className="fetch-status__copy">
          <strong>{activeStage.title}</strong>
          <span>{activeStage.detail}</span>
        </div>
        <span className="fetch-status__step meta">{String(Math.max(1, activeIndex + 1)).padStart(2, '0')} / 04</span>
      </div>
      <div className="fetch-status__track" aria-hidden="true"><span /></div>
    </div>
  );
}
