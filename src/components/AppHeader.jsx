export default function AppHeader({ title, kicker, actions }) {
  return (
    <header className="app-header">
      <div>
        {kicker && <div className="meta app-header__kicker">{kicker}</div>}
        <h2 className="app-header__title display">{title}</h2>
      </div>
      {actions && <div className="app-header__actions">{actions}</div>}
    </header>
  );
}
