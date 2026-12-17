export function restoreFocus(candidates) {
  for (const target of candidates) {
    if (!target || target === target.ownerDocument.body || !target.isConnected
      || target.matches(":disabled") || !target.getClientRects().length) continue;

    target.focus({ preventScroll: true });
    if (target.ownerDocument.activeElement === target) return target;
  }
  return null;
}
