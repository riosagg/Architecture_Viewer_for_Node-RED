"use client";

import { ChevronDown, Download, Maximize2, Minimize2, PanelRight, Printer, ScanSearch, Upload } from "lucide-react";
import type { ReactNode, Ref } from "react";

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";
import type { NodeRedRunSummary } from "@/lib/node-red-export-loader";
import { AssertionStatus } from "./assertion-status";
import type { ArchitectureRunOption, SignalMode } from "./architecture-types";

const buttonClass = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-ui-outline/15 px-2.5 py-1.5 text-xs text-ui-body-soft hover:border-ui-accent/35 hover:text-ui-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/70";

export function ArchitectureToolbar({
  runOptions, selectedRunId, status, signalMode, focusMode,
  onSelectRun, onSelectSignalMode, onToggleFocus,
}: {
  runOptions: ArchitectureRunOption[];
  selectedRunId: string;
  status?: NodeRedRunSummary["status"];
  signalMode: SignalMode;
  focusMode: boolean;
  onSelectRun: (id: string) => void;
  onSelectSignalMode: (mode: SignalMode) => void;
  onToggleFocus: () => void;
}) {
  const { t } = useI18n();
  const modes: { id: SignalMode; label: MessageKey; description: MessageKey }[] = [
    { id: "normal", label: "Normal", description: "Normal path only" },
    { id: "all", label: "All", description: "All signals" },
    { id: "forbidden", label: "Forbidden", description: "Forbidden paths only" },
    { id: "selected", label: "Selected", description: "Selected signal only" },
  ];
  return (
    <div data-slot="architecture-toolbar" className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-lg border border-ui-outline/10 bg-ui-low/20 p-3">
      <div className="min-w-0 flex-[1_1_260px] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="architecture-state-source" className="text-xs text-ui-muted">{t("Architecture state source")}</label>
          {status ? <AssertionStatus status={status} /> : null}
        </div>
        <select
          id="architecture-state-source" name="architecture-state-source" value={selectedRunId}
          onChange={event => onSelectRun(event.target.value)}
          className="h-9 w-full truncate rounded-md border border-ui-outline/15 bg-ui-input px-2.5 pr-8 text-sm text-ui-body-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/70"
        >
          {!runOptions.length ? <option value="">{t("No run selected")}</option> : null}
          {runOptions.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t("Routes")} className="flex min-w-0 flex-wrap items-center gap-1">
          <span className="mr-1 text-xs text-ui-muted">{t("Routes")}</span>
          {modes.map(mode => (
            <button
              key={mode.id} type="button" aria-label={t(mode.description)} aria-pressed={signalMode === mode.id}
              onClick={() => onSelectSignalMode(mode.id)}
              className={`${buttonClass} ${signalMode === mode.id ? "border-ui-accent/35 bg-ui-accent text-ui-on-accent hover:text-ui-on-accent" : "bg-ui-highlight/[0.025]"}`}
            >{t(mode.label)}</button>
          ))}
        </div>
        <button
          type="button" aria-label={t("Focus selected run")} aria-pressed={focusMode} onClick={onToggleFocus}
          className={`${buttonClass} ${focusMode ? "border-ui-accent/35 bg-ui-accent/10 text-ui-accent-text" : ""}`}
        >
          <span aria-hidden="true" className={`size-1.5 rounded-full ${focusMode ? "bg-ui-accent" : "bg-ui-subtle"}`} />
          {t("Focus")}
        </button>
      </div>
    </div>
  );
}

export function CanvasShell({ fullscreen, ref, children }: {
  fullscreen: boolean;
  ref: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div
      ref={ref}
      data-slot="architecture-canvas"
      role={fullscreen ? "dialog" : undefined}
      aria-modal={fullscreen || undefined}
      aria-label={fullscreen ? t("Fullscreen canvas") : undefined}
      className={`rounded-xl border bg-canvas-sheen ${
        fullscreen
          ? "fixed inset-4 z-[80] mt-0 flex flex-col border-ui-outline/15 bg-ui-panel/96 p-4 shadow-fullscreen backdrop-blur"
          : "relative border-ui-outline/10 p-2 sm:p-3"
      }`}
    >
      {children}
    </div>
  );
}

export function CanvasActions({
  onFit, onExport, onImport, onPrint, onToggleFullscreen, onDetails,
  fullscreen, hasRun, showDetails, detailsOpen, detailsId, detailsButtonRef, portalContainer,
}: {
  onFit: () => void;
  onExport: () => void;
  onImport: () => void;
  onPrint?: () => void;
  onToggleFullscreen: () => void;
  onDetails: (trigger: HTMLElement) => void;
  fullscreen: boolean;
  hasRun: boolean;
  showDetails: boolean;
  detailsOpen: boolean;
  detailsId: string;
  detailsButtonRef: Ref<HTMLButtonElement>;
  portalContainer?: HTMLElement | null;
}) {
  const { t } = useI18n();
  return (
    <div data-slot="canvas-actions" className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap gap-1.5">
        <ActionButton label={t("Fit view")} icon={<ScanSearch aria-hidden="true" className="size-3.5" />} onClick={onFit} />
        <ActionButton slot="fullscreen-toggle" label={t(fullscreen ? "Exit fullscreen" : "Fullscreen canvas")} icon={fullscreen ? <Minimize2 aria-hidden="true" className="size-3.5" /> : <Maximize2 aria-hidden="true" className="size-3.5" />} onClick={onToggleFullscreen} />
      </div>
      <div className="flex gap-1.5">
        {onPrint ? <button type="button" className={`${buttonClass} disabled:cursor-not-allowed disabled:opacity-40`} disabled={!hasRun} onClick={onPrint}>
          <Printer aria-hidden="true" className="size-3.5" />{t("Print / PDF")}
        </button> : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={buttonClass}>{t("Snapshot")}<ChevronDown aria-hidden="true" className="size-3" /></button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" portalContainer={portalContainer} className="z-[100] min-w-40 border border-ui-outline/15 bg-ui-inspector text-ui-body motion-reduce:animate-none">
            <DropdownMenuItem disabled={!hasRun} onSelect={onExport} aria-label={t("Export snapshot")}>
              <Download aria-hidden="true" />{t("Export")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onImport} aria-label={t("Import snapshot")}>
              <Upload aria-hidden="true" />{t("Import")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {showDetails ? (
          <button
            type="button" ref={detailsButtonRef} aria-haspopup="dialog" aria-expanded={detailsOpen} aria-controls={detailsId}
            onClick={event => onDetails(event.currentTarget)} className={buttonClass}
          ><PanelRight aria-hidden="true" className="size-3.5" />{t("Details")}</button>
        ) : null}
      </div>
    </div>
  );
}

function ActionButton({ label, icon, onClick, slot }: { label: string; icon: ReactNode; onClick: () => void; slot?: string }) {
  return <button type="button" data-slot={slot} onClick={onClick} className={buttonClass}>{icon}<span>{label}</span></button>;
}
