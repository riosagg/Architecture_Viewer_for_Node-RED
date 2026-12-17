"use client";

import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ReactFlowProvider } from "@xyflow/react";
import { I18nContext } from "@/i18n/provider";
import { translate } from "@/i18n/messages";
import { ArchitecturePrintPages } from "./architecture-print-pages";
import { fitPrintBounds, PRINT_PAPERS, type PrintFit, type PrintPaper, type PrintReport } from "./architecture-print-model";
import { measurePrintScene, waitForPrintBounds } from "./architecture-print-dom";

export function ArchitecturePrintReport({ report, onClose }: { report: PrintReport; onClose: () => void }) {
  const [paper, setPaper] = useState<PrintPaper>("A4");
  const [result, setResult] = useState<{ fit: PrintFit } | { error: true } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const sceneRef = useRef<HTMLDivElement>(null), frameRef = useRef<HTMLDivElement>(null), dialogRef = useRef<HTMLDialogElement>(null);
  const oldTitle = useRef<string | null>(null), printing = useRef(false);
  const instanceId = useId();
  const t = (key: Parameters<typeof translate>[1]) => translate(report.locale, key);
  const finish = useEffectEvent(() => { if (printing.current) { printing.current = false; onClose(); } });

  useEffect(() => {
    const controller = new AbortController();
    const scene = sceneRef.current, frame = frameRef.current;
    if (!scene || !frame) return;
    waitForPrintBounds(() => measurePrintScene(scene, report.nodes.length + report.lanes.length, report.signals.length), controller.signal)
      .then(bounds => { if (!controller.signal.aborted) setResult({ fit: fitPrintBounds(bounds, frame.clientWidth, frame.clientHeight) }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ error: true }); });
    return () => controller.abort();
  }, [report, paper, attempt]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const invoker = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    const afterPrint = () => finish();
    const media = window.matchMedia("print");
    const mediaChange = (event: MediaQueryListEvent) => { if (!event.matches) finish(); };
    window.addEventListener("afterprint", afterPrint);
    media.addEventListener("change", mediaChange);
    return () => {
      window.removeEventListener("afterprint", afterPrint);
      media.removeEventListener("change", mediaChange);
      if (oldTitle.current !== null) document.title = oldTitle.current;
      dialog?.close();
      if (invoker?.isConnected) invoker.focus({ preventScroll: true });
    };
  }, []);

  const fit = result && "fit" in result ? result.fit : null;
  const print = () => {
    if (!fit) return;
    printing.current = true;
    oldTitle.current = document.title;
    document.title = `Architecture_${report.run.id.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0,100)}`;
    try { window.print(); } catch {
      printing.current = false;
      document.title = oldTitle.current;
      setResult({ error: true });
    }
  };
  return createPortal(<I18nContext value={{ locale: report.locale, t: (key, values) => translate(report.locale, key, values), setLocale: () => {} }}>
    <div className="architecture-print-root" data-ready={Boolean(fit)}>
      {fit ? <style media="print">{`@page { size: ${paper} landscape; margin: 12mm; }
        html:has(.architecture-print-root[data-ready="true"]), body:has(.architecture-print-root[data-ready="true"]), .architecture-print-root[data-ready="true"] { width: ${PRINT_PAPERS[paper].width - 24}mm !important; min-width: 0 !important; overflow-x: clip !important; }`}</style> : null}
      <dialog ref={dialogRef} className="print-tools" aria-labelledby={`${instanceId}-title`} onCancel={event => { event.preventDefault(); onClose(); }}>
        <h2 id={`${instanceId}-title`}>{t("Print / PDF")}</h2>
        <label htmlFor={`${instanceId}-paper`}>{t("Paper")}</label>
        <select id={`${instanceId}-paper`} value={paper} onChange={event => { setResult(null); setPaper(event.target.value as PrintPaper); }}>
          <option value="A4">{t("A4 landscape")}</option><option value="A3">{t("A3 landscape")}</option>
        </select>
        <p role={result && "error" in result ? "alert" : "status"}>{result && "error" in result ? t("Unable to prepare the report. Retry or close this window.") : fit ? t("Diagram on page 1. Validation details on following pages.") : t("Preparing report...")}</p>
        <p className="print-tools-note">{t("Choose Save as PDF, matching paper, 100% scale, and no browser headers or footers. Review data before sharing.")}</p>
        <div className="print-tools-actions">
          <button type="button" onClick={onClose}>{t("Close")}</button>
          {result && "error" in result ? <button type="button" onClick={() => { setResult(null); setAttempt(value => value + 1); }}>{t("Retry")}</button> : null}
          <button type="button" className="print-primary" disabled={!fit} onClick={print}>{t("Print")}</button>
        </div>
      </dialog>
      <ReactFlowProvider><ArchitecturePrintPages report={report} paper={paper} fit={fit} sceneRef={sceneRef} frameRef={frameRef} instanceId={instanceId} /></ReactFlowProvider>
    </div>
  </I18nContext>, document.body);
}
