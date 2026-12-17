import { unionPrintBounds, type PrintRect } from "./architecture-print-model";

export function measurePrintScene(scene: HTMLElement, nodes: number, edges: number): PrintRect | null {
  if (document.fonts.status !== "loaded" || !scene.querySelector('[data-print-layout-ready="true"]')) return null;
  const nodeElements = [...scene.querySelectorAll<HTMLElement>(".react-flow__node")];
  const paths = [...scene.querySelectorAll<SVGPathElement>(".react-flow__edge-path")];
  const labels = [...scene.querySelectorAll<HTMLElement>('[data-slot="architecture-signal"]')];
  if (nodeElements.length !== nodes || paths.length !== edges || labels.length !== edges
    || nodeElements.some(node => node.getBoundingClientRect().height <= 0)) return null;
  const origin = scene.getBoundingClientRect();
  const elements = [...nodeElements, ...paths, ...labels, ...scene.querySelectorAll<HTMLElement>('[data-slot="system-lane-backdrop"]')];
  const rectangles = elements.map(element => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x - origin.x, y: rect.y - origin.y, width: rect.width, height: rect.height };
  });
  const attribution = scene.querySelector<HTMLElement>(".react-flow__attribution");
  if (attribution) {
    // The host is intentionally tiny; position attribution below the actual graph.
    attribution.style.inset = "auto";
    attribution.style.left = `${Math.min(...rectangles.map(rect => rect.x))}px`;
    attribution.style.top = `${Math.max(...rectangles.map(rect => rect.y + rect.height)) + 16}px`;
    const rect = attribution.getBoundingClientRect();
    rectangles.push({ x: rect.x - origin.x, y: rect.y - origin.y, width: rect.width, height: rect.height });
  }
  return unionPrintBounds(rectangles);
}

export function waitForPrintBounds(read: () => PrintRect | null, signal: AbortSignal, timeout = 15000): Promise<PrintRect> {
  return new Promise((resolve, reject) => {
    let frame = 0, previous = "", stableSince = performance.now();
    const cleanup = () => { cancelAnimationFrame(frame); clearTimeout(timer); signal.removeEventListener("abort", abort); };
    const abort = () => { cleanup(); reject(new DOMException("Print preparation aborted.", "AbortError")); };
    const timer = setTimeout(() => { cleanup(); reject(new Error("Print preparation timed out.")); }, timeout);
    const tick = () => {
      try {
        const bounds = read();
        const key = JSON.stringify(bounds);
        if (bounds && key === previous && performance.now() - stableSince >= 100) { cleanup(); resolve(bounds); return; }
        if (key !== previous) stableSince = performance.now();
        previous = key;
        frame = requestAnimationFrame(tick);
      } catch (error) { cleanup(); reject(error); }
    };
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort(); else frame = requestAnimationFrame(tick);
  });
}
