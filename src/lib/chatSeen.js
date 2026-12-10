/**
 * Who has seen which message: each other member appears once, under the newest loaded message
 * sent at or before their `lastReadAt`. Members whose read point is their own message, or older
 * than everything loaded, are left out.
 * Returns a Map of messageId → members.
 */
export function seenByMessage(messages, members, myUserId) {
  const seen = new Map();
  for (const member of members) {
    if (!member.lastReadAt || member.userId === myUserId) continue;
    const readAt = new Date(member.lastReadAt).getTime();
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const message = messages[i];
      // Unsent (outbox) messages have no server time yet.
      if (!message.createdAt || message.status) continue;
      if (new Date(message.createdAt).getTime() > readAt) continue;
      if (message.sender?.userId !== member.userId) {
        seen.set(message.id, [...(seen.get(message.id) ?? []), member]);
      }
      break;
    }
  }
  return seen;
}

/** Moves `userId`'s read point forward to `readAt` in a members list (never backwards). */
export function withReadAt(members, userId, readAt) {
  if (!Array.isArray(members) || !userId || !readAt) return members;
  let changed = false;
  const next = members.map((member) => {
    if (member.userId !== userId) return member;
    if (member.lastReadAt && new Date(member.lastReadAt) >= new Date(readAt)) return member;
    changed = true;
    return { ...member, lastReadAt: readAt };
  });
  return changed ? next : members;
}
