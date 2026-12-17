const TYPES = new Set(["content", "control", "assertion", "policy", "delivery", "payment", "entitlement", "key", "relay", "forbidden"]);

export function getSignalLineStyle(type, tone = "default") {
  const kind = TYPES.has(type) ? type : "content";
  return {
    stroke: `var(--signal-${kind})`,
    strokeDasharray: kind === "content" ? "none" : `var(--signal-${kind}-dash)`,
    strokeWidth: tone === "primary" ? "var(--theme-edge-width-selected)"
      : tone === "related" ? "var(--theme-edge-width-related)" : "var(--theme-edge-width)",
  };
}
