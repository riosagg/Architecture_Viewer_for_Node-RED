import type { ArchitectureNodeDefinition, ArchitectureSignal, ArchitectureSystemDefinition } from "./architecture-types";

export type XYPosition = { x: number; y: number };
export type LaneGeometry = XYPosition & { width: number; height: number };
let hasWarnedInvalidLaneGeometry = false;

export function isFinitePosition(position: XYPosition | null | undefined): position is XYPosition {
  return Boolean(position && Number.isFinite(position.x) && Number.isFinite(position.y));
}

export function isFiniteLaneGeometry(geometry: LaneGeometry | null | undefined): geometry is LaneGeometry {
  return Boolean(geometry && isFinitePosition(geometry) && Number.isFinite(geometry.width) && Number.isFinite(geometry.height));
}

export function sanitizeNodeDefinitions(nodes: ArchitectureNodeDefinition[], systems: ArchitectureSystemDefinition[]) {
  const indices = new Map(systems.map((system, index) => [system.id, index]));
  const rows = new Map<string, number>();
  return nodes.map(node => {
    const row = rows.get(node.systemId) ?? 0;
    rows.set(node.systemId, row + 1);
    return isFinitePosition(node.position) ? node : { ...node, position: { x: (indices.get(node.systemId) ?? 0) * 430, y: row * 190 } };
  });
}

export function getLaneGeometryForSystem(systemId: string, laneIndex: number, nodes: ArchitectureNodeDefinition[]): LaneGeometry {
  const fallback = { x: laneIndex * 430 - 32, y: -170, width: 374, height: 948 };
  const members = nodes.filter(node => node.systemId === systemId);
  const geometry = members.length ? { ...fallback, x: Math.min(...members.map(node => node.position.x)) - 32 } : fallback;
  if (isFiniteLaneGeometry(geometry)) return geometry;
  if (!hasWarnedInvalidLaneGeometry && process.env.NODE_ENV !== "production") {
    hasWarnedInvalidLaneGeometry = true;
    console.warn("Sanitized invalid lane geometry");
  }
  return fallback;
}

export function chooseSourceHandle(signal: ArchitectureSignal, positions: Record<string, XYPosition>) {
  const source = positions[signal.source] ?? { x: 0, y: 0 }, target = positions[signal.target] ?? { x: 0, y: 0 };
  return source.x === target.x ? (source.y < target.y ? "bottom-source" : "top-source") : source.x < target.x ? "right-source" : "left-source";
}

export function chooseTargetHandle(signal: ArchitectureSignal, positions: Record<string, XYPosition>) {
  const source = positions[signal.source] ?? { x: 0, y: 0 }, target = positions[signal.target] ?? { x: 0, y: 0 };
  return source.x === target.x ? (source.y < target.y ? "top" : "bottom") : source.x < target.x ? "left" : "right";
}
