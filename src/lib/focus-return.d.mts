export function restoreFocus(candidates: Iterable<HTMLElement | null | undefined>): HTMLElement | null;
export function isolateCanvas(canvas: HTMLElement): () => void;
export function handleCanvasKey(event: KeyboardEvent, canvas: HTMLElement, overlayOpen: boolean, exit: () => void): void;
