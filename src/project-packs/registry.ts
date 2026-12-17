import { templateProjectPack } from "./template";
import type { ProjectPack } from "./types";
import { generatorDemoProjectPack } from "./generator-demo";

export const projectPackRegistry: Record<string, ProjectPack> = {
  "generator-demo": generatorDemoProjectPack,
  template: templateProjectPack,
};

export function resolveProjectPackId(projectPackId: string | null | undefined) {
  if (!projectPackId || projectPackId.trim().length === 0) {
    return "template";
  }

  const id = projectPackId.trim();
  return Object.hasOwn(projectPackRegistry, id) ? id : "template";
}

export function getProjectPackById(projectPackId: string | null | undefined): ProjectPack {
  return projectPackRegistry[resolveProjectPackId(projectPackId)];
}
