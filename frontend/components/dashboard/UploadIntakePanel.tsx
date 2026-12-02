"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Link2, Share2, Sparkles, UploadCloud, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { GradientButton } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

const ease = [0.16, 1, 0.3, 1] as const;

export type UploadJobPhase = "idle" | "uploading" | "clipping" | "done";

type UploadIntakePanelProps = {
  open: boolean;
  busy?: boolean;
  phase?: UploadJobPhase;
  fileName?: string | null;
  uploadPercent?: number;
  clipPercent?: number;
  onClose: () => void;
  onBrowse: () => void;
  onDropFiles: (files: FileList | null) => void;
  onPasteLink: (url: string) => void;
};

function ProgressTrack({
  label,
  percent,
  active,
  done,
}: {
  label: string;
  percent: number;
  active?: boolean;
  done?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p
          className={cn(
            "font-sans text-[11px] font-semibold",
            active || done ? "text-[#5b21b6]" : "text-[#9a93a8]",
          )}
        >
          {label}
        </p>
        <p className="font-sans text-[11px] font-bold tabular-nums text-[#7c3aed]">
          {pct}%
        </p>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-[#efe8ff]">
        <motion.div
          className={cn(
            "h-full rounded-full bg-gradient-to-r from-[#c4b5fd] via-[#a78bfa] to-[#7c3aed]",
            active && pct < 100 && "animate-pulse",
          )}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.25, ease }}
        />
      </div>
    </div>
  );
}

export function UploadIntakePanel({
  open,
  busy,
  phase = "idle",
  fileName,
  uploadPercent = 0,
  clipPercent = 0,
  onClose,
  onBrowse,
  onDropFiles,
  onPasteLink,
}: UploadIntakePanelProps) {
  const reduce = useReducedMotion();
  const [dragging, setDragging] = useState(false);
  const [link, setLink] = useState("");
  const [mounted, setMounted] = useState(false);
  const inProgress = phase === "uploading" || phase === "clipping";

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="upload-modal"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease }}
        >
          <button
            type="button"
            aria-label="Close upload dialog"
            className="absolute inset-0 bg-[#12081f]/45 backdrop-blur-md"
            onClick={onClose}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Upload video"
            initial={reduce ? false : { opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.22, ease }}
            className="relative z-10 w-full max-w-[440px] overflow-hidden rounded-[22px] bg-gradient-to-br from-[#f5f3ff] via-white to-[#eff6ff] shadow-[0_28px_80px_rgba(40,20,70,0.28)] ring-1 ring-[#ddd6fe]/90"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pointer-events-none absolute -top-12 -right-8 h-36 w-36 rounded-full bg-[#a78bfa]/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-10 -left-6 h-32 w-32 rounded-full bg-[#3b82f6]/15 blur-3xl" />

            <div className="relative z-10 flex flex-col gap-3.5 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-1.5 font-sans text-[10px] font-bold tracking-wide text-[#7c3aed] uppercase">
                    <Sparkles className="h-3 w-3" />
                    {inProgress
                      ? phase === "uploading"
                        ? "Uploading"
                        : "AI clipping"
                      : "New upload"}
                  </p>
                  <h3 className="mt-0.5 font-sans text-[15px] font-extrabold tracking-[-0.02em] text-[#111827]">
                    {inProgress
                      ? "Working on your video"
                      : "Bring your long-form video"}
                  </h3>
                  <p className="mt-0.5 font-sans text-[12px] text-[#6b6680]">
                    {inProgress
                      ? fileName
                        ? `“${fileName}”`
                        : "Closing this card cancels the job"
                      : "Upload from your PC or paste a YouTube link"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[12px] bg-white text-[#6b6680] shadow-sm ring-1 ring-[#ddd6fe] transition hover:text-[#111827]"
                  aria-label={
                    inProgress ? "Cancel upload and close" : "Close upload panel"
                  }
                  title={inProgress ? "Cancel & close" : "Close"}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {inProgress || phase === "done" ? (
                <div className="rounded-[16px] border border-[#e4d9ff] bg-[#f7f2ff] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#a78bfa] via-[#8b5cf6] to-[#7c3aed] text-white shadow-[0_8px_18px_rgba(124,58,237,0.28)]">
                      <UploadCloud className="h-4 w-4" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-sans text-[12px] font-bold text-[#2e1065]">
                        {phase === "done"
                          ? "Clips ready"
                          : phase === "clipping"
                            ? "Finding & cutting viral clips…"
                            : "Uploading to ClipForge…"}
                      </p>
                      <p className="font-sans text-[10px] text-[#7c3aed]/80">
                        Live progress · close to cancel
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <ProgressTrack
                      label="Upload progress"
                      percent={uploadPercent}
                      active={phase === "uploading"}
                      done={uploadPercent >= 100}
                    />
                    <ProgressTrack
                      label="AI clips progress"
                      percent={clipPercent}
                      active={phase === "clipping"}
                      done={clipPercent >= 100}
                    />
                  </div>

                  {inProgress ? (
                    <p className="mt-3 font-sans text-[10px] leading-relaxed text-[#6b6680]">
                      Close this card anytime to stop the upload/clipping. Nothing
                      incomplete is kept in Cloudflare.
                    </p>
                  ) : null}
                </div>
              ) : (
                <>
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label="Upload files"
                    onClick={() => {
                      if (!busy) onBrowse();
                    }}
                    onKeyDown={(e) => {
                      if (busy) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onBrowse();
                      }
                    }}
                    onDragEnter={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      setDragging(false);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      onDropFiles(e.dataTransfer.files);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col items-center justify-center rounded-[16px] border-[1.5px] border-dashed px-4 py-7 text-center outline-none transition duration-300 focus-visible:ring-2 focus-visible:ring-[#8b5cf6]/40",
                      dragging
                        ? "border-[#8b5cf6] bg-[#ede9fe]"
                        : "border-[#c4b5fd] bg-white/80 hover:border-[#8b5cf6] hover:bg-[#faf5ff]",
                      busy && "pointer-events-none opacity-70",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex h-12 w-12 items-center justify-center rounded-[16px] bg-gradient-to-br from-[#a78bfa] via-[#8b5cf6] to-[#3b82f6] text-white shadow-[0_10px_24px_rgba(99,102,241,0.35)] transition",
                        dragging && "scale-105",
                      )}
                    >
                      {dragging ? (
                        <UploadCloud className="h-5 w-5" strokeWidth={1.75} />
                      ) : (
                        <Share2 className="h-5 w-5" strokeWidth={1.75} />
                      )}
                    </span>

                    <p className="mt-3 font-sans text-[14px] font-bold tracking-[-0.02em] text-[#111827]">
                      {dragging ? "Drop to upload" : "Upload from PC"}
                    </p>
                    <p className="mt-1 max-w-[17rem] font-sans text-[11px] leading-relaxed text-[#6b6680]">
                      Drag & drop your video here, or click to browse from your
                      device
                    </p>
                    <p className="mt-1.5 font-sans text-[10px] font-medium text-[#8b5cf6]">
                      MP4 · MOV · MKV · WEBM
                    </p>

                    <div
                      className="mt-3"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                    >
                      <GradientButton size="sm" disabled={busy} onClick={onBrowse}>
                        Choose video
                      </GradientButton>
                    </div>
                  </div>

                  <div className="shrink-0 rounded-[14px] bg-white p-2.5 shadow-[0_6px_18px_rgba(91,33,182,0.08)] ring-1 ring-[#ddd6fe]/90">
                    <label className="mb-1.5 flex items-center gap-1.5 px-0.5 font-sans text-[10px] font-bold tracking-wide text-[#7c3aed] uppercase">
                      <Link2 className="h-3 w-3" />
                      Paste video link
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={link}
                        disabled={busy}
                        placeholder="Paste YouTube or direct MP4 URL"
                        onChange={(e) => setLink(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const value = link.trim();
                            if (value) {
                              onPasteLink(value);
                              setLink("");
                            }
                          }
                        }}
                        className="min-w-0 flex-1 rounded-[12px] border border-[#e9e4ff] bg-[#faf5ff] px-3 py-2.5 font-sans text-[12px] text-[#111827] outline-none placeholder:text-[#9ca3af] focus:border-[#8b5cf6] focus:bg-white focus:ring-2 focus:ring-[#8b5cf6]/20"
                      />
                      <GradientButton
                        size="sm"
                        disabled={busy || !link.trim()}
                        onClick={() => {
                          const value = link.trim();
                          if (value) {
                            onPasteLink(value);
                            setLink("");
                          }
                        }}
                        className="shrink-0"
                      >
                        Import
                      </GradientButton>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
