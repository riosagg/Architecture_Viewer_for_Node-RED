"use client";

import { useEffect, useState } from "react";

import type { NodeRedRunsResponse } from "@/lib/node-red-export-loader";
import { fetchRunSummaries } from "@/lib/runs-client.mjs";
import { useI18n } from "@/i18n/provider";
import { sourceMessage, sourceNote } from "@/i18n/presentation";
import { ArchitectureCanvas } from "./architecture-canvas";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: NodeRedRunsResponse };

export function ArchitectureDashboard({ projectPackId }: { projectPackId?: string }) {
  const { t } = useI18n();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [hasSettled, setHasSettled] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchRunSummaries(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setState({ status: "ready", data });
          setHasSettled(true);
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setState({ status: "error" });
          setHasSettled(true);
        }
      },
    );
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }

  if (state.status === "loading" && !hasSettled) {
    return <p role="status" className="rounded-xl border border-ui-outline/10 p-6">{t("Loading run results...")}</p>;
  }

  return (
    <>
      {state.status === "loading" ? <p role="status">{t("Retrying run results...")}</p> : null}
      {state.status === "error" ? (
        <div role="alert" className="rounded-xl border border-ui-danger/30 p-4">
          <p>{t("Unable to load run results. You can retry or import a snapshot below.")}</p>
          <button type="button" onClick={retry} className="mt-3 rounded-md border border-ui-outline/30 px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2">
            {t("Retry loading")}
          </button>
        </div>
      ) : null}
      {state.status === "ready" && state.data.loadIssue ? (
        <div role="alert" className="rounded-xl border border-ui-danger/30 p-4">
          <p>{sourceNote(state.data.errors.at(-1) ?? "Run result loading is busy. Try again.", t)}</p>
          <button type="button" onClick={retry} className="mt-3 rounded-md border border-ui-outline/30 px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2">
            {t("Retry loading")}
          </button>
        </div>
      ) : null}
      <ArchitectureCanvas
        runs={state.status === "ready" ? state.data.runs : []}
        errors={state.status === "ready" ? state.data.errors : []}
        source={state.status === "ready" ? state.data.source : "samples/template/node-red-exports"}
        sourceLabel={state.status === "ready" ? sourceMessage(state.data.source) : "Run results unavailable"}
        projectPackId={projectPackId}
      />
    </>
  );
}
