export type NodeRedRunStatus = "PASS" | "FAIL" | "UNKNOWN";

export type NodeRedAssertionStage = {
  stage: string;
  pass: boolean | null;
  rule: string | null;
  failures: string[];
};

export type NodeRedRunSummary = {
  id: string;
  fileName: string;
  flow: string;
  scenario?: string;
  mode: string;
  exportedAt: string | null;
  status: NodeRedRunStatus;
  totalAssertions: number;
  passedAssertions: number;
  failedAssertions: number;
  failureCount: number;
  stageCount: number;
  isNegativeTest: boolean;
  assertionStages: NodeRedAssertionStage[];
};

export function normalizeNodeRedExport(fileName: string, value: unknown): NodeRedRunSummary | null;
