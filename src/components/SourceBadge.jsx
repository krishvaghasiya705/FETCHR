const LABELS = { youtube: 'YouTube', shorts: 'Shorts', instagram: 'Instagram' };

export default function SourceBadge({ source }) {
  return <span className={`source-badge source-badge--${source}`}>{LABELS[source] ?? source}</span>;
}
