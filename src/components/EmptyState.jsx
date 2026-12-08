export default function EmptyState({ title, body, action }) {
  return (
    <div className="empty">
      <div className="empty__mark" aria-hidden="true">
        <span /><span /><span />
      </div>
      <h3 className="display empty__title">{title}</h3>
      <p className="muted empty__body">{body}</p>
      {action}
    </div>
  );
}
