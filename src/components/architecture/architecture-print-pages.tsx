"use client";

import type { CSSProperties, Ref } from "react";
import { useI18n } from "@/i18n/provider";
import { translateKnown } from "@/i18n/presentation";
import { ArchitecturePrintScene } from "./architecture-print-scene";
import { PRINT_PAPERS, type PrintFit, type PrintPaper, type PrintReport } from "./architecture-print-model";

export function ArchitecturePrintPages({ report, paper, fit, sceneRef, frameRef, instanceId }: {
  report: PrintReport; paper: PrintPaper; fit: PrintFit | null; sceneRef: Ref<HTMLDivElement>;
  frameRef: Ref<HTMLDivElement>; instanceId: string;
}) {
  const { t } = useI18n();
  const size = PRINT_PAPERS[paper];
  const style = { "--print-width": `${size.width - 24}mm`, "--print-height": `${size.height - 24}mm` } as CSSProperties;
  return <article className="architecture-print-pages" style={style} aria-hidden inert lang={report.locale}>
    <section className="print-graph-page" aria-label={t("Architecture diagram")}>
      <header className="print-page-header">
        <div className="print-kicker">{t("Architecture report")} / {report.packId}</div>
        <h1>{report.title}</h1>
        <p>{report.run.status} · {report.run.isNegativeTest ? t("negative test") : t("Validation results")} · {report.run.id}</p>
      </header>
      <div className="print-graph-frame" ref={frameRef}>
        <div className="print-scene-transform" style={{ transform: fit ? `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})` : undefined }}>
          <div className="print-scene" ref={sceneRef}><ArchitecturePrintScene report={report} instanceId={instanceId} /></div>
        </div>
      </div>
      <footer className="print-page-footer">
        <span>PASS / FAIL / UNKNOWN · {t("Allowed routes and scenario-relevant forbidden routes")}</span>
        <span>{t("Validation details follow on the next page.")}</span>
      </footer>
    </section>
    <PrintResultDetails report={report} />
  </article>;
}

export function PrintResultDetails({ report }: { report: PrintReport }) {
  const { t } = useI18n();
  const run = report.run;
  return <section className="print-result-details">
    <header><div className="print-kicker">{t("Validation results")}</div><h1>{report.title}</h1></header>
    <dl className="print-metadata">
      <dt>{t("Run ID")}</dt><dd>{run.id}</dd>
      <dt>{t("Status")}</dt><dd>{run.status}{run.isNegativeTest ? ` · ${t("negative test")}` : ""}{report.snapshotOnly ? ` · ${t("snapshot-only")}` : ""}</dd>
      <dt>{t("Flow")}</dt><dd>{run.flow || "—"}</dd>
      <dt>{t("Scenario")}</dt><dd>{report.scenario ? `${report.scenario.label} (${report.scenario.code})` : run.scenario || "—"}</dd>
      <dt>{t("Exported")}</dt><dd>{run.exportedAt || t("Unknown")}</dd>
      <dt>{t("Report generated")}</dt><dd>{report.generatedAt}</dd>
      <dt>{t("Assertion totals")}</dt><dd>{run.totalAssertions} · PASS {run.passedAssertions} · FAIL {run.failedAssertions}</dd>
      <dt>{t("Node coverage")}</dt><dd>{report.nodes.length} · PASS {report.nodes.filter(item => item.state.status === "PASS").length} · FAIL {report.nodes.filter(item => item.state.status === "FAIL").length} · UNKNOWN {report.nodes.filter(item => item.state.status === "UNKNOWN").length}</dd>
    </dl>
    <h2>{t("Node coverage")}</h2>
    <table><thead><tr><th>{t("Node")}</th><th>{t("Status")}</th><th>{t("Coverage and failures")}</th></tr></thead>
      <tbody>{report.nodes.map(({ node, state }) => <tr key={node.id}>
        <td><strong>{node.title}</strong><div className="print-secondary">{node.id}</div></td>
        <td>{state.status}<div>{t(state.derived ? "Derived" : "Direct")}</div></td>
        <td><div>{translateKnown(t, state.coveredBy)}</div>{state.assertion?.rule ? <p>{state.assertion.rule}</p> : null}<FailureMessages messages={state.failures} /></td>
      </tr>)}</tbody>
    </table>
    <h2>{t("All assertions")}</h2>
    <table><thead><tr><th>{t("Assertion and rule")}</th><th>{t("Status")}</th><th>{t("Failures")}</th></tr></thead>
      <tbody>{run.assertionStages.map((assertion, index) => <tr key={`${assertion.stage}-${index}`}>
        <td><strong>{assertion.stage}</strong>{assertion.rule ? <p>{assertion.rule}</p> : null}</td>
        <td>{assertion.pass === true ? "PASS" : assertion.pass === false ? "FAIL" : "UNKNOWN"}</td>
        <td><FailureMessages messages={assertion.failures} /></td>
      </tr>)}</tbody>
    </table>
    <h2>{t("Report routes")}</h2>
    <table><thead><tr><th>{t("Routes")}</th><th>{t("Source")}</th><th>{t("Target")}</th></tr></thead>
      <tbody>{report.signals.map(signal => <tr key={signal.id}><td>{signal.label}<div>{t(signal.allowed ? "Allowed" : "Forbidden")}</div></td><td>{report.nodes.find(item => item.node.id === signal.source)?.node.title ?? signal.source}</td><td>{report.nodes.find(item => item.node.id === signal.target)?.node.title ?? signal.target}</td></tr>)}</tbody>
    </table>
  </section>;
}

function FailureMessages({ messages }: { messages: string[] }) {
  return messages.length ? <ul>{messages.map((message, index) => <li key={index}>{message}</li>)}</ul> : <span>—</span>;
}
