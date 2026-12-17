export function restoreFocus(candidates) {
  for (const target of candidates) {
    if (!target || target === target.ownerDocument.body || !target.isConnected
      || target.matches(":disabled") || !target.getClientRects().length) continue;

    target.focus({ preventScroll: true });
    if (target.ownerDocument.activeElement === target) return target;
  }
  return null;
}

// Keep the canvas mounted so React Flow retains its viewport and selection.
export function isolateCanvas(canvas) {
  const background = [];
  for (let branch = canvas; branch.parentElement && branch !== canvas.ownerDocument.body; branch = branch.parentElement) {
    for (const sibling of branch.parentElement.children) {
      if (sibling !== branch && !sibling.inert && "inert" in sibling) {
        sibling.inert = true;
        background.push(sibling);
      }
    }
  }
  return () => {
    for (const element of background) element.inert = false;
  };
}

export function handleCanvasKey(event, canvas, overlayOpen, exit) {
  if (overlayOpen || event.defaultPrevented || event.isComposing) return;
  if (event.key === "Escape" && !event.repeat) {
    exit();
    return;
  }
  if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;

  const stops = Array.from(canvas.querySelectorAll("button, a[href], [tabindex]"))
    .filter(el => el.tabIndex >= 0 && !el.matches(":disabled") && !el.closest("[inert]") && el.getClientRects().length);
  const first = stops[0], last = stops.at(-1);
  if (first && canvas.ownerDocument.activeElement === (event.shiftKey ? first : last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}
