const TERMINAL_STATUSES = new Set(['done', 'failed', 'cancelled']);

export const mergeDownloads = (current, updates) => {
  const byId = new Map(current.map((item) => [item.id, item]));
  const newItems = [];

  for (const incoming of updates) {
    const existing = byId.get(incoming.id);
    if (!existing) {
      newItems.push(incoming);
      continue;
    }

    const existingIsNewer = existing.updatedAt && incoming.updatedAt && existing.updatedAt > incoming.updatedAt;
    const existingIsTerminal = TERMINAL_STATUSES.has(existing.status);
    const incomingIsTerminal = TERMINAL_STATUSES.has(incoming.status);
    const retryStarted = (existing.status === 'failed' || existing.status === 'cancelled')
      && (incoming.status === 'active' || incoming.status === 'preparing')
      && Number(incoming.updatedAt) > Number(existing.updatedAt || 0);
    if (existingIsNewer || (existingIsTerminal && !incomingIsTerminal && !retryStarted)) continue;

    byId.set(incoming.id, {
      ...existing,
      ...incoming,
      progress: retryStarted
        ? Number(incoming.progress) || 0
        : Math.max(Number(existing.progress) || 0, Number(incoming.progress) || 0),
    });
  }

  return [...newItems.reverse(), ...current.map((item) => byId.get(item.id))];
};
