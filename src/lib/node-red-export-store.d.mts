import type { NodeRedRunSummary } from "./node-red-normalizer.mjs";

export type NodeRedRunsSource = "NODE_RED_EXPORT_DIR" | "NODE_RED_SAMPLE_EXPORT_DIR" | "PACK_SAMPLE_EXPORT_DIR" | "samples/template/node-red-exports";
export type NodeRedRunsResponse = { source: NodeRedRunsSource; runs: NodeRedRunSummary[]; errors: string[]; loadIssue?: "limit" | "busy" };
export function loadNodeRedRuns(projectPackId?: string, options?: {
  rootDirectory?: string;
  env?: Record<string, string | undefined>;
  limits?: { maxEntries?: number; maxFileBytes?: number; maxTotalBytes?: number };
}): Promise<NodeRedRunsResponse>;
