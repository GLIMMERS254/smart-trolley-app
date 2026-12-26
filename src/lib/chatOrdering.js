export function getChatActivityTime(message) {
  const timestamp = Date.parse(
    message?.sentAt || message?.createdAt || message?.timestamp || ''
  );
  if (Number.isFinite(timestamp)) return timestamp;

  const idTimestamp = String(message?.id || '').match(/(?:^|[-_])(\d{10,13})(?:[-_]|$)/)?.[1];
  if (!idTimestamp) return 0;
  const numericTimestamp = Number(idTimestamp);
  return idTimestamp.length === 10 ? numericTimestamp * 1000 : numericTimestamp;
}

export function sortChatThreadsByRecent(threads) {
  return [...threads].sort(
    (first, second) => second.lastActivityAt - first.lastActivityAt
  );
}
