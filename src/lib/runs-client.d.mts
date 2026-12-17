import type { NodeRedRunsResponse } from "./node-red-export-store.mjs";
export function fetchRunSummaries(signal?: AbortSignal, fetchImpl?: typeof fetch): Promise<NodeRedRunsResponse>;
