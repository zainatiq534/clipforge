"use client";

import type { CSSProperties, ReactNode } from "react";
import "./editor-layout.css";

export type EditorLayoutSkeletonProps = {
  /** Top bar left — omit with headerRight to hide the header row */
  title?: ReactNode;
  /** Top bar right (export, user, shorts…) */
  headerRight?: ReactNode;
  /** When false, skips the top header row so work starts higher */
  showHeader?: boolean;
  /** Horizontal mode tabs row */
  modeTabs?: ReactNode;
  /** Left work stack (caption list / packs / tools) */
  work?: ReactNode;
  /** Optional middle inspector column (hidden by default for wider styles) */
  inspector?: ReactNode;
  /** When true, shows the inspector column */
  showInspector?: boolean;
  /** Preview column header (undo/redo chips) */
  previewHeader?: ReactNode;
  /** Video stage content (video + overlays) */
  previewStage?: ReactNode;
  /** Transport under video */
  playerBar?: ReactNode;
  /** Bottom timeline under work + inspector */
  timeline?: ReactNode;
  /** CSS vars */
  timelineH?: number;
  inspectorW?: number;
  previewW?: number;
  /** 9/16 default; set 16/9 via landscape */
  landscape?: boolean;
  className?: string;
};

/**
 * Lykhaari-style editor chrome (grid positions only).
 * ClipForge light colors live in editor-layout.css.
 */
export function EditorLayoutSkeleton({
  title,
  headerRight,
  showHeader = true,
  modeTabs,
  work,
  inspector,
  showInspector = false,
  previewHeader,
  previewStage,
  playerBar,
  timeline,
  timelineH = 200,
  inspectorW = 280,
  previewW = 340,
  landscape = false,
  className,
}: EditorLayoutSkeletonProps) {
  const withInspector = Boolean(showInspector && inspector);
  const withTabs = Boolean(modeTabs);
  const withHeader = Boolean(showHeader && (title != null || headerRight != null));
  return (
    <div
      className={[
        "editor-shell",
        withHeader ? "" : "no-header",
        withTabs ? "has-tabs" : "",
        withInspector ? "has-inspector" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={
        {
          "--timeline-h": `${timelineH}px`,
          "--inspector-w": `${inspectorW}px`,
          "--preview-w": `${previewW}px`,
        } as CSSProperties
      }
    >
      {withHeader ? (
        <header className="editor-header">
          {title != null ? (
            <div className="min-w-0 shrink-0">{title}</div>
          ) : null}
          <div className="editor-header-right">{headerRight}</div>
        </header>
      ) : null}

      {modeTabs ? (
        <div className="editor-mode-tabs-wrap">
          <nav className="editor-mode-tabs" aria-label="Editor modes">
            {modeTabs}
          </nav>
        </div>
      ) : null}

      <div className="editor-grid">
        <div className="editor-left-stack editor-panel">{work}</div>

        {withInspector ? (
          <aside className="editor-inspector editor-panel">{inspector}</aside>
        ) : null}

        <section className="editor-video-col editor-panel">
          {previewHeader ? (
            <div className="editor-preview-header">{previewHeader}</div>
          ) : null}
          <div className="editor-video-stage">
            <div
              className={[
                "editor-video-frame",
                landscape ? "is-landscape" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {previewStage}
            </div>
          </div>
          {playerBar ? (
            <div className="editor-player-bar">{playerBar}</div>
          ) : null}
        </section>

        <div className="editor-timeline editor-panel">{timeline}</div>
      </div>
    </div>
  );
}
