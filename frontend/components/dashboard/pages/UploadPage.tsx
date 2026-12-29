"use client";

import { Download, Plus, Scissors, Sparkles, Upload, X } from "lucide-react";
import {
  UploadIntakePanel,
  type UploadJobPhase,
} from "@/components/dashboard/UploadIntakePanel";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { CapCutTrimBar } from "@/components/dashboard/CapCutTrimBar";
import { AppPageHero } from "@/components/dashboard/AppPageHero";
import { DashboardMotion } from "@/components/dashboard/DashboardMotion";
import { VideoThumb } from "@/components/dashboard/VideoThumb";
import { GradientButton } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import {
  invalidateDashboardCache,
  loadDashboardBundle,
  peekDashboardCache,
  peekDashboardCacheStale,
} from "@/lib/dashboardCache";
import { softPush } from "@/lib/softNavigate";
import {
  buildCloudinaryClipUrl,
  createManualClips,
  createViralClips,
  deleteUpload,
  downloadClipToDevice,
  fetchPeakWindow,
  importVideoFromUrl,
  stashClipsForEditor,
  UploadCancelledError,
  uploadVideoToCloudinary,
  type ExportRatio,
  type PeakWindow,
  type VideoUpload,
  type ViralClip,
} from "@/lib/uploads";
import { exportCompositedClip } from "@/lib/exportCompositedClip";

type ClipMode = "ai" | "manual";

/** Set true to show Manual crop mode again on the upload page. */
const SHOW_MANUAL_CLIP_MODE = false;

type RowItem = {
  id: string;
  name: string;
  size: string;
  status: "Ready" | "Uploading" | "Failed" | "Queued" | "Processing";
  progress?: number;
  secureUrl?: string;
  durationSec?: number;
  clipUrl?: string;
  clipTitle?: string;
  viralScore?: number;
};

type DraftCrop = {
  id: string;
  startRel: number;
  endRel: number;
  startSec: number;
  endSec: number;
  clipUrl: string;
  title: string;
};

const RATIOS: { id: ExportRatio; label: string; hint: string }[] = [
  { id: "yt-shorts", label: "YT Shorts", hint: "9:16 letterbox" },
  { id: "instagram", label: "Insta Reel", hint: "9:16 letterbox" },
  { id: "tiktok", label: "TikTok", hint: "9:16 letterbox" },
  { id: "natural", label: "Natural", hint: "Original frame" },
];

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatTs(sec: number) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

function toRow(upload: VideoUpload): RowItem {
  const status =
    upload.status === "ready"
      ? "Ready"
      : upload.status === "failed"
        ? "Failed"
        : upload.status === "uploading"
          ? "Uploading"
          : upload.status === "processing"
            ? "Processing"
            : "Queued";

  return {
    id: upload.id,
    name: upload.name,
    size: formatBytes(upload.bytes ?? upload.sizeBytes),
    status,
    secureUrl: upload.secureUrl,
    durationSec: upload.durationSec,
    clipUrl: upload.latestClipUrl,
    clipTitle: upload.latestClipTitle,
    viralScore: upload.latestViralScore,
  };
}

/** Drop cancelled/failed leftovers that should never appear in Recent uploads. */
function isDisplayableUpload(upload: VideoUpload): boolean {
  if (upload.status === "failed") return false;
  if (upload.status === "uploading" && !upload.secureUrl) return false;
  return true;
}

function LetterboxPlayer({
  src,
  ratio,
  videoRef,
  className,
  controls = true,
  muted = false,
  autoPlay = false,
}: {
  src: string;
  ratio: ExportRatio;
  videoRef?: RefObject<HTMLVideoElement | null>;
  className?: string;
  controls?: boolean;
  muted?: boolean;
  autoPlay?: boolean;
}) {
  const vertical = ratio !== "natural";
  return (
    <div
      className={cn(
        "relative isolate overflow-hidden rounded-[16px] bg-black",
        vertical
          ? "mx-auto aspect-[9/16] h-auto max-h-[420px] w-[min(100%,240px)]"
          : "aspect-video w-full",
        className,
      )}
    >
      {/* Clip + inset keep landscape frames inside the 9:16 phone edges */}
      <div className="absolute inset-[2px] flex items-center justify-center overflow-hidden rounded-[14px]">
        <video
          key={`${src}-${ratio}`}
          ref={videoRef}
          className="max-h-full max-w-full object-contain"
          style={{ width: "100%", height: "100%" }}
          src={src}
          controls={controls}
          muted={muted}
          autoPlay={autoPlay}
          playsInline
          preload="auto"
        />
      </div>
    </div>
  );
}

const RATIO_LABEL: Record<ExportRatio, string> = {
  natural: "Natural",
  "yt-shorts": "YT Shorts 9:16",
  instagram: "Insta Reel 9:16",
  tiktok: "TikTok 9:16",
};

export function UploadPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deepLinkUploadId = searchParams.get("upload");
  const inputRef = useRef<HTMLInputElement>(null);
  const playerRef = useRef<HTMLVideoElement>(null);
  const manualVideoRef = useRef<HTMLVideoElement>(null);

  const [rows, setRows] = useState<RowItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [clipping, setClipping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<ClipMode>("ai");
  // Keep AI-only while Manual is hidden
  const effectiveMode: ClipMode = SHOW_MANUAL_CLIP_MODE ? mode : "ai";
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** All known clips across uploads — used when picking a previous video in Recent uploads. */
  const [libraryClips, setLibraryClips] = useState<ViralClip[]>([]);
  const [resultClips, setResultClips] = useState<ViralClip[]>([]);
  const [activeClip, setActiveClip] = useState<ViralClip | null>(null);
  const [exporting, setExporting] = useState(false);
  const [ratio, setRatio] = useState<ExportRatio>("natural");
  const [floatBatch, setFloatBatch] = useState(0);

  const [peakWindow, setPeakWindow] = useState<PeakWindow | null>(null);
  const [peakLoading, setPeakLoading] = useState(false);
  const [trimStart, setTrimStart] = useState(4);
  const [trimEnd, setTrimEnd] = useState(16);
  const [playhead, setPlayhead] = useState(4);
  const [draftCrops, setDraftCrops] = useState<DraftCrop[]>([]);
  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [jobPhase, setJobPhase] = useState<UploadJobPhase>("idle");
  const [jobFileName, setJobFileName] = useState<string | null>(null);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [clipPercent, setClipPercent] = useState(0);
  const [pasteLinkHint, setPasteLinkHint] = useState<string | null>(null);
  /** Manual center player: full source video or a selected crop. */
  const [manualCenter, setManualCenter] = useState<"full" | string>("full");

  const selected = useMemo(
    () => rows.find((r) => r.id === selectedId) ?? null,
    [rows, selectedId],
  );

  const readyTarget = useMemo(() => {
    if (
      selected &&
      selected.status === "Ready" &&
      !selected.id.startsWith("local-")
    ) {
      return selected;
    }
    return (
      rows.find((r) => r.status === "Ready" && !r.id.startsWith("local-")) ??
      null
    );
  }, [rows, selected]);

  const playOnRight = useCallback((clip: ViralClip) => {
    setActiveClip(clip);
    requestAnimationFrame(() => {
      playerRef.current?.load();
      void playerRef.current?.play().catch(() => undefined);
    });
  }, []);

  const revealClips = useCallback(
    (clips: ViralClip[]) => {
      const uploadId = clips[0]?.uploadId;
      if (uploadId) {
        setLibraryClips((prev) => [
          ...prev.filter((c) => c.uploadId !== uploadId),
          ...clips,
        ]);
      }
      setResultClips(clips);
      setFloatBatch((n) => n + 1);
      if (clips[0]) playOnRight(clips[0]);
    },
    [playOnRight],
  );

  const selectRecentUpload = useCallback((uploadId: string) => {
    if (uploadId.startsWith("local-")) return;
    setSelectedId(uploadId);
  }, []);

  const applyBundleRows = useCallback(
    (bundle: { uploads: VideoUpload[]; clips: ViralClip[] }) => {
      const nextRows = bundle.uploads.filter(isDisplayableUpload).map(toRow);
      setRows((prev) => {
        const locals = prev.filter(
          (r) =>
            r.id.startsWith("local-") ||
            r.status === "Uploading" ||
            r.status === "Processing",
        );
        const localIds = new Set(locals.map((r) => r.id));
        return [...locals, ...nextRows.filter((r) => !localIds.has(r.id))];
      });
      setLibraryClips(bundle.clips);
      setSelectedId((prev) => {
        if (
          deepLinkUploadId &&
          nextRows.some((r) => r.id === deepLinkUploadId)
        ) {
          return deepLinkUploadId;
        }
        if (prev && nextRows.some((r) => r.id === prev)) return prev;
        return nextRows.find((r) => r.status === "Ready")?.id ?? null;
      });
    },
    [deepLinkUploadId],
  );

  const prevSelectedUploadRef = useRef<string | null>(null);

  /** When a previous upload is selected, show that video's saved clips. */
  useEffect(() => {
    if (!selectedId || clipping) return;

    const clips = libraryClips
      .filter((c) => c.uploadId === selectedId)
      .slice()
      .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));

    setResultClips((prev) => {
      // Keep freshly generated clips until the library refresh catches up.
      if (
        clips.length === 0 &&
        prev.length > 0 &&
        prev.every((c) => c.uploadId === selectedId)
      ) {
        return prev;
      }
      return clips;
    });

    const selectionChanged = prevSelectedUploadRef.current !== selectedId;
    prevSelectedUploadRef.current = selectedId;

    if (clips.length === 0) {
      setActiveClip((prev) => (prev?.uploadId === selectedId ? prev : null));
      return;
    }

    if (selectionChanged) {
      playOnRight(clips[0]!);
      return;
    }

    setActiveClip((prev) => {
      if (prev && clips.some((c) => c.id === prev.id)) return prev;
      return clips[0] ?? null;
    });
  }, [selectedId, libraryClips, clipping, playOnRight]);

  const refresh = useCallback(
    async (force = false) => {
      try {
        const warm = !force ? peekDashboardCacheStale() : null;
        const fresh = !force ? peekDashboardCache() : null;
        if (warm) applyBundleRows(warm);
        if (!force && fresh) {
          setError(null);
          return;
        }
        const bundle = await loadDashboardBundle({ force });
        applyBundleRows(bundle);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load uploads.",
        );
      }
    },
    [applyBundleRows],
  );

  useLayoutEffect(() => {
    const warm = peekDashboardCacheStale();
    if (warm) applyBundleRows(warm);
  }, [applyBundleRows]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const loadPeakEditor = useCallback(async (uploadId: string) => {
    setPeakLoading(true);
    setError(null);
    setDraftCrops([]);
    try {
      const { peakWindow: window } = await fetchPeakWindow(uploadId);
      setPeakWindow(window);
      setManualCenter("full");
      // Full video timeline — start with a short selection near ~20%
      const w = Math.max(8, window.durationSec || window.windowDurationSec);
      const len = Math.min(20, Math.max(10, Math.round(w * 0.05)));
      const start = Math.min(Math.max(5, Math.round(w * 0.2)), Math.max(0, w - len - 1));
      setTrimStart(start);
      setTrimEnd(Math.min(w, start + len));
      setPlayhead(start);
    } catch (err) {
      setPeakWindow(null);
      setError(
        err instanceof Error
          ? err.message
          : "Could not load the full video for manual cropping.",
      );
    } finally {
      setPeakLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode !== "manual" || !readyTarget) return;
    void loadPeakEditor(readyTarget.id);
  }, [mode, readyTarget?.id, loadPeakEditor]);

  const uploadAbortRef = useRef<Map<string, AbortController>>(new Map());
  const clipAbortRef = useRef<AbortController | null>(null);
  const importAbortRef = useRef<AbortController | null>(null);
  const activeUploadTempIdRef = useRef<string | null>(null);
  const jobCancelledRef = useRef(false);
  const clipProgressTimerRef = useRef<number | null>(null);
  const importProgressTimerRef = useRef<number | null>(null);

  const clearClipProgressTimer = useCallback(() => {
    if (clipProgressTimerRef.current != null) {
      window.clearInterval(clipProgressTimerRef.current);
      clipProgressTimerRef.current = null;
    }
  }, []);

  const clearImportProgressTimer = useCallback(() => {
    if (importProgressTimerRef.current != null) {
      window.clearInterval(importProgressTimerRef.current);
      importProgressTimerRef.current = null;
    }
  }, []);

  const resetJobUi = useCallback(() => {
    clearClipProgressTimer();
    clearImportProgressTimer();
    setJobPhase("idle");
    setJobFileName(null);
    setUploadPercent(0);
    setClipPercent(0);
  }, [clearClipProgressTimer, clearImportProgressTimer]);

  const startClipProgressSimulation = useCallback(() => {
    clearClipProgressTimer();
    setClipPercent(4);
    clipProgressTimerRef.current = window.setInterval(() => {
      setClipPercent((prev) => {
        if (prev >= 92) return prev;
        const step = prev < 40 ? 3 : prev < 70 ? 2 : 1;
        return Math.min(92, prev + step);
      });
    }, 900);
  }, [clearClipProgressTimer]);

  const runAutoAiClipping = useCallback(
    async (uploadId: string) => {
      setSelectedId(uploadId);
      setClipping(true);
      setJobPhase("clipping");
      setUploadPercent(100);
      startClipProgressSimulation();
      setRows((prev) =>
        prev.map((r) =>
          r.id === uploadId ? { ...r, status: "Processing" as const } : r,
        ),
      );

      const controller = new AbortController();
      clipAbortRef.current = controller;

      try {
        const { clips } = await createViralClips(uploadId, {
          signal: controller.signal,
        });
        clearClipProgressTimer();
        setClipPercent(100);
        setJobPhase("done");
        invalidateDashboardCache();
        setRows((prev) =>
          prev.map((r) =>
            r.id === uploadId
              ? {
                  ...r,
                  status: "Ready",
                  clipUrl: clips[0]?.clipUrl,
                  clipTitle: clips[0]?.title,
                  viralScore: clips[0]?.viralScore,
                }
              : r,
          ),
        );
        revealClips(clips);
        window.setTimeout(() => {
          setUploadPanelOpen(false);
          resetJobUi();
        }, 900);
      } catch (err) {
        clearClipProgressTimer();
        if (err instanceof UploadCancelledError) {
          void deleteUpload(uploadId).catch(() => undefined);
          setRows((prev) => prev.filter((r) => r.id !== uploadId));
          resetJobUi();
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "AI clipping failed. Try again.",
        );
        setRows((prev) =>
          prev.map((r) =>
            r.id === uploadId ? { ...r, status: "Ready" as const } : r,
          ),
        );
        resetJobUi();
      } finally {
        if (clipAbortRef.current === controller) {
          clipAbortRef.current = null;
        }
        setClipping(false);
        void refresh();
      }
    },
    [
      clearClipProgressTimer,
      refresh,
      resetJobUi,
      revealClips,
      startClipProgressSimulation,
    ],
  );

  const uploadFiles = useCallback(
    async (list: FileList | null) => {
      if (!list?.length) return;
      const videos = Array.from(list).filter(
        (f) =>
          f.type.startsWith("video/") ||
          /\.(mp4|mov|mkv|webm)$/i.test(f.name),
      );
      if (!videos.length) {
        setError("Please choose an MP4, MOV, MKV, or WEBM video.");
        return;
      }

      setBusy(true);
      setError(null);
      setPasteLinkHint(null);
      jobCancelledRef.current = false;
      setUploadPanelOpen(true);

      for (const file of videos) {
        if (jobCancelledRef.current) break;
        const tempId = `local-${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`;
        const controller = new AbortController();
        uploadAbortRef.current.set(tempId, controller);
        activeUploadTempIdRef.current = tempId;

        setJobFileName(file.name);
        setJobPhase("uploading");
        setUploadPercent(0);
        setClipPercent(0);

        setRows((prev) => [
          {
            id: tempId,
            name: file.name,
            size: formatBytes(file.size),
            status: "Uploading",
            progress: 0,
          },
          ...prev.filter((r) => r.id !== tempId),
        ]);

        try {
          const uploaded = await uploadVideoToCloudinary(file, {
            signal: controller.signal,
            onProgress: (pct) => {
              setUploadPercent(pct);
              setRows((prev) =>
                prev.map((r) =>
                  r.id === tempId
                    ? { ...r, progress: pct, status: "Uploading" as const }
                    : r,
                ),
              );
            },
          });
          uploadAbortRef.current.delete(tempId);
          if (activeUploadTempIdRef.current === tempId) {
            activeUploadTempIdRef.current = null;
          }
          setUploadPercent(100);
          invalidateDashboardCache();
          setRows((prev) => [
            toRow(uploaded),
            ...prev.filter((r) => r.id !== tempId && r.id !== uploaded.id),
          ]);
          setSelectedId(uploaded.id);
          await runAutoAiClipping(uploaded.id);
        } catch (err) {
          uploadAbortRef.current.delete(tempId);
          if (activeUploadTempIdRef.current === tempId) {
            activeUploadTempIdRef.current = null;
          }
          setRows((prev) => prev.filter((r) => r.id !== tempId));
          if (err instanceof UploadCancelledError || jobCancelledRef.current) {
            resetJobUi();
            break;
          }
          resetJobUi();
          setError(
            err instanceof Error ? err.message : "Upload failed. Try again.",
          );
        }
      }

      setBusy(false);
      void refresh();
    },
    [refresh, resetJobUi, runAutoAiClipping],
  );

  const openPicker = () => inputRef.current?.click();
  /** Opens upload chooser only — PC picker / YT paste are user choices inside the panel. */
  const openUploadPanel = () => {
    setPasteLinkHint(null);
    if (jobPhase === "idle" || jobPhase === "done") {
      resetJobUi();
    }
    setUploadPanelOpen(true);
  };

  const closeUploadPanel = useCallback(() => {
    jobCancelledRef.current = true;
    const tempId = activeUploadTempIdRef.current;
    if (tempId) {
      const controller = uploadAbortRef.current.get(tempId);
      controller?.abort();
      uploadAbortRef.current.delete(tempId);
      activeUploadTempIdRef.current = null;
      setRows((prev) => prev.filter((r) => r.id !== tempId));
    }
    if (importAbortRef.current) {
      importAbortRef.current.abort();
      importAbortRef.current = null;
    }
    if (clipAbortRef.current) {
      clipAbortRef.current.abort();
      clipAbortRef.current = null;
    }
    clearClipProgressTimer();
    clearImportProgressTimer();
    setBusy(false);
    setClipping(false);
    setPasteLinkHint(null);
    setUploadPanelOpen(false);
    resetJobUi();
  }, [clearClipProgressTimer, clearImportProgressTimer, resetJobUi]);

  const handlePasteLink = (url: string) => {
    void (async () => {
      const controller = new AbortController();
      importAbortRef.current = controller;
      jobCancelledRef.current = false;
      try {
        const parsed = new URL(url.trim());
        if (!/^https?:$/i.test(parsed.protocol)) {
          throw new Error("invalid");
        }
        setError(null);
        setUploadPanelOpen(true);
        setJobFileName(url);
        setJobPhase("uploading");
        setUploadPercent(8);
        setClipPercent(0);
        setBusy(true);

        clearImportProgressTimer();
        importProgressTimerRef.current = window.setInterval(() => {
          setUploadPercent((prev) => (prev >= 90 ? prev : prev + 4));
        }, 800);

        const { upload } = await importVideoFromUrl(parsed.toString(), {
          signal: controller.signal,
        });
        clearImportProgressTimer();
        if (jobCancelledRef.current || controller.signal.aborted) {
          void deleteUpload(upload.id).catch(() => undefined);
          resetJobUi();
          return;
        }
        setUploadPercent(100);
        invalidateDashboardCache();
        await refresh(true);
        setSelectedId(upload.id);
        setJobFileName(upload.name);
        await runAutoAiClipping(upload.id);
      } catch (err) {
        clearImportProgressTimer();
        if (err instanceof UploadCancelledError || jobCancelledRef.current) {
          resetJobUi();
          return;
        }
        resetJobUi();
        setError(
          err instanceof Error
            ? err.message
            : "Could not import that video link.",
        );
      } finally {
        if (importAbortRef.current === controller) {
          importAbortRef.current = null;
        }
        setBusy(false);
      }
    })();
  };

  useEffect(() => {
    if (!uploadPanelOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeUploadPanel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeUploadPanel, uploadPanelOpen]);

  const removeFile = async (id: string) => {
    // Cancel in-flight upload — abort PUT and wipe any partial R2/Firestore record.
    if (id.startsWith("local-")) {
      const controller = uploadAbortRef.current.get(id);
      if (controller) {
        controller.abort();
        uploadAbortRef.current.delete(id);
      }
      setRows((prev) => prev.filter((r) => r.id !== id));
      return;
    }
    try {
      await deleteUpload(id);
      invalidateDashboardCache();
      setRows((prev) => prev.filter((r) => r.id !== id));
      setLibraryClips((prev) => prev.filter((c) => c.uploadId !== id));
      if (selectedId === id) setSelectedId(null);
      if (activeClip?.uploadId === id) setActiveClip(null);
      setResultClips((prev) => prev.filter((c) => c.uploadId !== id));
      if (peakWindow?.uploadId === id) {
        setPeakWindow(null);
        setDraftCrops([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove upload.");
    }
  };

  const startAiClipping = async () => {
    if (!readyTarget) {
      setError("Upload a video first — clipping starts automatically after upload.");
      return;
    }
    setError(null);
    await runAutoAiClipping(readyTarget.id);
  };

  const addDraftCrop = () => {
    if (!peakWindow) return;
    if (trimEnd - trimStart < 3) {
      setError("Selection must be at least 3 seconds.");
      return;
    }

    const startSec = round1(peakWindow.windowStartSec + trimStart);
    const endSec = round1(peakWindow.windowStartSec + trimEnd);
    const clipUrl = buildCloudinaryClipUrl(
      peakWindow.cloudName,
      peakWindow.publicId,
      startSec,
      endSec,
      peakWindow.previewUrl || peakWindow.secureUrl,
    );
    const next: DraftCrop = {
      id: `draft-${Date.now()}-${draftCrops.length}`,
      startRel: trimStart,
      endRel: trimEnd,
      startSec,
      endSec,
      clipUrl,
      title: `Crop ${draftCrops.length + 1} · ${formatTs(startSec)}–${formatTs(endSec)}`,
    };
    setDraftCrops((prev) => [...prev, next]);
    setError(null);

    // Nudge trim for the next cut along the full timeline
    const w = peakWindow.durationSec || peakWindow.windowDurationSec;
    const len = trimEnd - trimStart;
    const nextStart = Math.min(w - len - 1, trimEnd + 1);
    setTrimStart(Math.max(0, nextStart));
    setTrimEnd(Math.min(w, nextStart + len));
  };

  const playDraftInCenter = (draft: DraftCrop) => {
    setManualCenter(draft.id);
    setActiveClip(null);
    requestAnimationFrame(() => {
      const el = manualVideoRef.current;
      if (!el) return;
      el.load();
      void el.play().catch(() => undefined);
    });
  };

  const showFullVideoInCenter = useCallback(() => {
    setManualCenter("full");
    setActiveClip(null);
  }, []);

  const centerVideoSrc = useMemo(() => {
    if (!peakWindow) return "";
    if (manualCenter === "full") return peakWindow.previewUrl;
    const draft = draftCrops.find((d) => d.id === manualCenter);
    return draft?.clipUrl ?? peakWindow.previewUrl;
  }, [peakWindow, manualCenter, draftCrops]);

  // Keep playhead synced while full source video plays in center
  useEffect(() => {
    if (mode !== "manual" || manualCenter !== "full") return;
    const el = manualVideoRef.current;
    if (!el) return;
    const onTime = () => setPlayhead(el.currentTime);
    el.addEventListener("timeupdate", onTime);
    return () => el.removeEventListener("timeupdate", onTime);
  }, [mode, manualCenter, centerVideoSrc]);

  const commitManualClips = async () => {
    if (!readyTarget || !peakWindow) {
      setError("Select a Ready upload and open Manual first.");
      return;
    }
    if (draftCrops.length < 1) {
      setError("Add at least one crop from the trim bar, then save clips.");
      return;
    }

    setClipping(true);
    setError(null);
    try {
      const segments = draftCrops.map((d) => ({
        startSec: d.startSec,
        endSec: d.endSec,
      }));
      const { clips } = await createManualClips(readyTarget.id, segments);
      invalidateDashboardCache();
      setRows((prev) =>
        prev.map((r) =>
          r.id === readyTarget.id
            ? {
                ...r,
                status: "Ready",
                clipUrl: clips[0]?.clipUrl,
                clipTitle: clips[0]?.title,
              }
            : r,
        ),
      );
      // Keep drafts in sync with saved clips; stay in manual view
      setDraftCrops(
        clips.map((c, i) => ({
          id: c.id,
          startRel: Math.max(0, c.startSec - peakWindow.windowStartSec),
          endRel: Math.max(1, c.endSec - peakWindow.windowStartSec),
          startSec: c.startSec,
          endSec: c.endSec,
          clipUrl: c.clipUrl,
          title: c.title,
        })),
      );
      setLibraryClips((prev) => [
        ...prev.filter((c) => c.uploadId !== readyTarget.id),
        ...clips,
      ]);
      setResultClips(clips);
      if (clips[0]) playOnRight(clips[0]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Manual clipping failed. Try again.",
      );
    } finally {
      setClipping(false);
      void refresh();
    }
  };

  const clipsReady =
    effectiveMode === "ai" ? resultClips.length > 0 : draftCrops.length > 0;

  const continueToEditor = () => {
    const clipsForEditor =
      effectiveMode === "manual" && draftCrops.length
        ? draftCrops.map((d, i) => ({
            id: d.id,
            uploadId: peakWindow?.uploadId ?? "",
            uid: "",
            title: d.title,
            hook: "Manual crop",
            reason: "",
            viralScore: 0,
            startSec: d.startSec,
            endSec: d.endSec,
            durationSec: round1(d.endSec - d.startSec),
            sourcePublicId: peakWindow?.publicId ?? "",
            clipUrl: d.clipUrl,
            status: "ready" as const,
            source: "manual" as const,
            rank: i + 1,
            createdAt: "",
            updatedAt: "",
          }))
        : resultClips;

    if (!clipsForEditor.length) {
      setError("Create clips first (AI or Manual), then continue to editor.");
      return;
    }
    stashClipsForEditor({
      clips: clipsForEditor,
      ratio,
      uploadId: clipsForEditor[0]?.uploadId,
    });
    softPush(router, "/dashboard/editor");
  };

  /** Same PC download path as the editor — composite ratio then save file. */
  const exportSelectedClip = async () => {
    setError(null);
    let url = "";
    let fileName = "clipforge-clip";
    let durationSec = 30;

    if (effectiveMode === "ai") {
      const clip = activeClip ?? resultClips[0] ?? null;
      if (!clip?.clipUrl) {
        setError("Select a clip first, then export.");
        return;
      }
      url = clip.clipUrl;
      fileName =
        clip.title?.trim() ||
        clip.hook?.trim() ||
        `clipforge-short-${clip.rank ?? 1}`;
      durationSec = Math.max(
        0.5,
        clip.durationSec || round1(clip.endSec - clip.startSec) || 30,
      );
    } else {
      const draft =
        (manualCenter !== "full"
          ? draftCrops.find((d) => d.id === manualCenter)
          : null) ?? draftCrops[0];
      if (!draft?.clipUrl) {
        setError("Add a crop first, then export.");
        return;
      }
      url = draft.clipUrl;
      fileName = draft.title?.trim() || "clipforge-manual-clip";
      durationSec = Math.max(0.5, round1(draft.endSec - draft.startSec) || 30);
    }

    setExporting(true);
    try {
      // Same pipeline as editor export (ratio letterbox → file download).
      try {
        await exportCompositedClip({
          videoUrl: url,
          fileName,
          ratio,
          durationSec,
          layers: [],
        });
      } catch {
        await downloadClipToDevice({ url, fileName, ratio });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not export this clip.",
      );
    } finally {
      setExporting(false);
    }
  };

  const readyCount = rows.filter((r) => r.status === "Ready").length;
  const windowDur =
    peakWindow?.durationSec ?? peakWindow?.windowDurationSec ?? 45;

  const centerVideoLabel =
    manualCenter === "full"
      ? `Full video · ${RATIO_LABEL[ratio]} · ${formatTs(0)}–${formatTs(windowDur)} (${Math.round(windowDur)}s)`
      : (() => {
          const draft = draftCrops.find((d) => d.id === manualCenter);
          if (!draft) return `Crop · ${RATIO_LABEL[ratio]}`;
          const idx = draftCrops.findIndex((d) => d.id === draft.id) + 1;
          return `Crop ${idx} · ${RATIO_LABEL[ratio]} · ${formatTs(draft.startSec)}–${formatTs(draft.endSec)}`;
        })();

  return (
    <div className="flex min-w-0 flex-col gap-3 pb-2">
      <DashboardMotion delay={0.06}>
        <AppPageHero
          title="Upload your long-form video"
          description="Open the upload screen, then choose a PC file or paste a YouTube link. ClipForge finds viral moments automatically and keeps only those short clips in Cloudflare."
          actions={[
            {
              label: "Browse files",
              onClick: openUploadPanel,
              tone: "primary",
              icon: <Upload className="h-3.5 w-3.5" />,
              disabled: busy || clipping,
            },
          ]}
        />
      </DashboardMotion>

      <input
        ref={inputRef}
        type="file"
        accept="video/*,.mp4,.mov,.mkv,.webm"
        multiple
        className="sr-only"
        onChange={(e) => {
          void uploadFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {error ? (
        <p
          role="alert"
          className="rounded-[14px] border border-[#ffd8e1] bg-[#fff0f3] px-3 py-2 font-sans text-xs text-[#9d2945]"
        >
          {error}
        </p>
      ) : null}
      {pasteLinkHint ? (
        <p
          role="status"
          className="rounded-[14px] border border-[#ddd6fe] bg-[#f5f3ff] px-3 py-2 font-sans text-xs text-[#5b21b6]"
        >
          {pasteLinkHint}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.45fr)_minmax(260px,0.75fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <DashboardMotion delay={0.12}>
            <UploadIntakePanel
              open={uploadPanelOpen}
              busy={busy}
              phase={jobPhase}
              fileName={jobFileName}
              uploadPercent={uploadPercent}
              clipPercent={clipPercent}
              onClose={closeUploadPanel}
              onBrowse={openPicker}
              onDropFiles={(files) => void uploadFiles(files)}
              onPasteLink={handlePasteLink}
            />

            <section className="relative overflow-hidden rounded-[22px] bg-white p-3.5 shadow-[0_10px_28px_rgba(20,20,40,0.06)] sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-sans text-[13px] font-bold text-[#111827]">
                    {effectiveMode === "manual"
                      ? "Manual crop editor"
                      : resultClips.length
                        ? `Your ${resultClips.length} AI clips`
                        : "Your AI clips"}
                  </h2>
                  <p className="font-sans text-[10px] text-[#7a738c]">
                    {effectiveMode === "manual"
                      ? "Timeline shows video frames · crops go left · tap a crop to play in the center"
                      : resultClips.length
                        ? "Most-watched first, then AI viral picks · 30–60s each · tap to play"
                        : "Clips appear here right after upload"}
                  </p>
                </div>
                {SHOW_MANUAL_CLIP_MODE ? (
                  <div className="inline-flex rounded-[12px] bg-[#f5f3ff] p-1">
                    <button
                      type="button"
                      onClick={() => setMode("ai")}
                      disabled={clipping}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 font-sans text-[11px] font-semibold transition",
                        mode === "ai"
                          ? "bg-white text-[#111827] shadow-sm"
                          : "text-[#6b6680]",
                      )}
                    >
                      <Sparkles className="h-3 w-3" />
                      AI
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("manual")}
                      disabled={clipping}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 font-sans text-[11px] font-semibold transition",
                        mode === "manual"
                          ? "bg-white text-[#111827] shadow-sm"
                          : "text-[#6b6680]",
                      )}
                    >
                      <Scissors className="h-3 w-3" />
                      Manual
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="mt-3">
              {/* AI: viral clip cards */}
              {effectiveMode === "ai" ? (
                <div className="mt-3 grid min-h-[148px] grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {resultClips.length ? (
                    resultClips.map((clip, index) => (
                      <button
                        key={`${floatBatch}-${clip.id}`}
                        type="button"
                        onClick={() => playOnRight(clip)}
                        className={cn(
                          "overflow-hidden rounded-[16px] border bg-[#faf5ff] text-left transition hover:-translate-y-0.5",
                          activeClip?.id === clip.id
                            ? "border-[#8b5cf6] shadow-md"
                            : "border-transparent",
                        )}
                      >
                        <VideoThumb
                          src={clip.clipUrl}
                          className="aspect-video w-full"
                        />
                        <div className="p-2.5">
                          <p className="font-sans text-[9px] font-bold tracking-wide text-[#7c3aed] uppercase">
                            Viral · #{clip.rank ?? index + 1}
                            {clip.viralScore
                              ? ` · ${Math.round(clip.viralScore)}`
                              : ""}
                          </p>
                          <p className="mt-0.5 line-clamp-2 font-sans text-[11px] font-semibold text-[#111827]">
                            {clip.title}
                          </p>
                          <p className="mt-0.5 font-sans text-[9px] text-[#7a738c]">
                            {formatTs(clip.startSec)}–{formatTs(clip.endSec)}
                          </p>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="col-span-full flex items-center justify-center rounded-[16px] border border-dashed border-[#ddd6fe] bg-[#faf5ff]/70 px-4 py-10 text-center">
                      <p className="font-sans text-[12px] text-[#7a738c]">
                        {clipping
                          ? "Finding most-watched + viral clips…"
                          : selectedId
                            ? "No saved clips for this upload yet — use Retry AI clipping"
                            : "No AI clips yet — press Start AI clipping"}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                /* Manual: Clipchamp-style — crops left-up, video, colorful timeline */
                <div className="mt-3 space-y-3">
                  {!readyTarget ? (
                    <div className="flex items-center justify-center rounded-[16px] border border-dashed border-[#ddd6fe] bg-[#faf5ff]/70 px-4 py-10 text-center">
                      <p className="font-sans text-[12px] text-[#7a738c]">
                        Select a Ready upload to open the full video editor.
                      </p>
                    </div>
                  ) : peakLoading ? (
                    <div className="flex items-center justify-center rounded-[16px] bg-gradient-to-br from-[#ede9fe] to-[#dbeafe] px-4 py-10">
                      <p className="font-sans text-[12px] text-[#5b21b6]">
                        Loading your full Cloudinary video…
                      </p>
                    </div>
                  ) : peakWindow ? (
                    <>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[108px_minmax(0,1fr)]">
                        {/* Left-upside crop bin */}
                        <div className="rounded-[16px] bg-gradient-to-b from-[#ede9fe] via-[#f5f3ff] to-[#dbeafe] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                          <p className="mb-1.5 px-0.5 font-sans text-[9px] font-bold tracking-wide text-[#7c3aed] uppercase">
                            Crops
                          </p>
                          <div className="flex max-h-[220px] flex-col gap-2 overflow-y-auto sm:max-h-[260px]">
                            {draftCrops.length === 0 ? (
                              <p className="rounded-[12px] border border-dashed border-[#c4b5fd] bg-white/60 px-2 py-4 text-center font-sans text-[10px] leading-snug text-[#6b6680]">
                                Crops float here after you add them
                              </p>
                            ) : (
                              draftCrops.map((draft, index) => (
                                <button
                                  key={draft.id}
                                  type="button"
                                  onClick={() => playDraftInCenter(draft)}
                                  className={cn(
                                    "overflow-hidden rounded-[12px] border-2 bg-white text-left shadow-sm transition",
                                    manualCenter === draft.id
                                      ? "border-[#8b5cf6] shadow-[0_8px_20px_rgba(139,92,246,0.35)]"
                                      : "border-white/80 hover:border-[#c4b5fd]",
                                  )}
                                >
                                  <div className="relative overflow-hidden bg-black">
                                    <LetterboxPlayer
                                      src={draft.clipUrl}
                                      ratio={ratio}
                                      controls={false}
                                      muted
                                      className={
                                        ratio === "natural"
                                          ? "!rounded-none !max-h-none w-full"
                                          : "!rounded-none !max-h-[140px] !w-full !max-w-none"
                                      }
                                    />
                                    <span className="absolute top-1 left-1 z-10 rounded-[6px] bg-black/50 px-1.5 py-0.5 font-sans text-[8px] font-bold text-white">
                                      {index + 1}
                                    </span>
                                    <button
                                      type="button"
                                      className="absolute top-1 right-1 z-10 inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
                                      aria-label="Remove crop"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setDraftCrops((prev) =>
                                          prev.filter((d) => d.id !== draft.id),
                                        );
                                        setManualCenter((cur) =>
                                          cur === draft.id ? "full" : cur,
                                        );
                                      }}
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </div>
                                  <div className="bg-white px-1.5 py-1">
                                    <p className="font-sans text-[9px] font-bold text-[#5b21b6]">
                                      Crop {index + 1}
                                    </p>
                                    <p className="font-sans text-[8px] text-[#7a738c]">
                                      {formatTs(draft.startSec)}–
                                      {formatTs(draft.endSec)}
                                    </p>
                                  </div>
                                </button>
                              ))
                            )}
                          </div>
                        </div>

                        {/* Center player + filmstrip timeline */}
                        <div className="min-w-0">
                          <div
                            className={cn(
                              "overflow-hidden rounded-[16px] bg-[#0b0d14] ring-1 ring-[#c4b5fd]/40",
                              ratio !== "natural" && "flex justify-center p-3",
                            )}
                          >
                            <LetterboxPlayer
                              src={centerVideoSrc}
                              ratio={ratio}
                              videoRef={manualVideoRef}
                            />
                          </div>
                          <p className="mt-1.5 font-sans text-[10px] text-[#7a738c]">
                            {centerVideoLabel}
                            {ratio !== "natural"
                              ? " · letterbox (no crop)"
                              : ""}
                          </p>

                          <div className="mt-2 w-full">
                            <CapCutTrimBar
                              durationSec={windowDur}
                              startRel={trimStart}
                              endRel={trimEnd}
                              playheadRel={playhead}
                              cloudName={peakWindow.cloudName}
                              publicId={peakWindow.publicId}
                              mediaUrl={
                                peakWindow.previewUrl || peakWindow.secureUrl
                              }
                              onActivateTimeline={() => {
                                showFullVideoInCenter();
                              }}
                              cropMarkers={draftCrops.map((d, i) => ({
                                startRel: d.startRel,
                                endRel: d.endRel,
                                color:
                                  i === 0
                                    ? "#a78bfa"
                                    : i === 1
                                      ? "#8b5cf6"
                                      : "#818cf8",
                              }))}
                              onChange={({ startRel, endRel }) => {
                                setTrimStart(startRel);
                                setTrimEnd(endRel);
                              }}
                              onSeek={(rel) => {
                                showFullVideoInCenter();
                                setPlayhead(rel);
                                requestAnimationFrame(() => {
                                  const el = manualVideoRef.current;
                                  if (el) el.currentTime = rel;
                                });
                              }}
                            />
                          </div>

                          <div className="mt-2.5 flex flex-wrap gap-2">
                            <GradientButton
                              size="sm"
                              onClick={addDraftCrop}
                              leftIcon={<Plus className="h-3.5 w-3.5" />}
                            >
                              Add crop ({draftCrops.length})
                            </GradientButton>
                            <GradientButton
                              size="sm"
                              disabled={draftCrops.length < 1 || clipping}
                              onClick={() => void commitManualClips()}
                            >
                              {clipping
                                ? "Saving clips…"
                                : `Save ${draftCrops.length} clip${draftCrops.length === 1 ? "" : "s"}`}
                            </GradientButton>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="rounded-[14px] bg-[#fff0f3] px-3 py-3 font-sans text-[12px] text-[#9d2945]">
                      Full video unavailable. Re-select the upload or try again.
                    </div>
                  )}
                </div>
              )}

              {effectiveMode === "ai" ? (
                <div className="mt-3">
                  <GradientButton
                    size="sm"
                    disabled={!readyCount || busy || clipping}
                    onClick={() => void startAiClipping()}
                  >
                    {clipping
                      ? "Cutting viral clips…"
                      : busy
                        ? "Uploading…"
                        : "Retry AI clipping"}
                  </GradientButton>
                  <p className="mt-1.5 font-sans text-[10px] text-[#7a738c]">
                    Clip count scales with length: short → 3, medium → 5–6,
                    long → 8–10. Long source is removed after clips are ready.
                  </p>
                </div>
              ) : null}
              </div>
            </section>
          </DashboardMotion>
        </div>

        <DashboardMotion direction="right" delay={0.14}>
          <section className="rounded-[22px] bg-white p-3.5 shadow-[0_10px_28px_rgba(20,20,40,0.06)] sm:p-4">
            <h2 className="font-sans text-[13px] font-bold text-[#111827]">
              Recent uploads
            </h2>
            <div className="mt-2.5 max-h-[220px] space-y-2 overflow-y-auto pr-0.5">
              {rows.length === 0 ? (
                <p className="rounded-[14px] bg-[#faf5ff] px-3 py-3 font-sans text-[12px] text-[#7a738c]">
                  No uploads yet.
                </p>
              ) : (
                rows.map((item) => (
                  <article
                    key={item.id}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-2 rounded-[14px] bg-[#faf5ff] px-2.5 py-2 transition",
                      selectedId === item.id &&
                        "bg-[#ede9fe]/90 ring-2 ring-[#8b5cf6]/45",
                    )}
                    onClick={() => selectRecentUpload(item.id)}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <VideoThumb
                        src={item.clipUrl || item.secureUrl}
                        className="h-11 w-[4.25rem] shrink-0 rounded-[10px]"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-sans text-[11px] font-semibold text-[#111827]">
                          {item.name}
                        </p>
                        <p className="font-sans text-[9px] text-[#7a738c]">
                          {item.size}
                          {item.status === "Uploading" && item.progress != null
                            ? ` · ${item.progress}%`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span
                        className={
                          item.clipUrl
                            ? "rounded-[8px] bg-[#dcfce7] px-2 py-0.5 font-sans text-[9px] font-semibold text-[#15803d]"
                            : item.status === "Ready"
                              ? "rounded-[8px] bg-[#dcfce7] px-2 py-0.5 font-sans text-[9px] font-semibold text-[#15803d]"
                              : item.status === "Failed"
                                ? "rounded-[8px] bg-[#ffe4e6] px-2 py-0.5 font-sans text-[9px] font-semibold text-[#be123c]"
                                : "rounded-[8px] bg-[#ede9fe] px-2 py-0.5 font-sans text-[9px] font-semibold text-[#7c3aed]"
                        }
                      >
                        {item.clipUrl
                          ? "Clips"
                          : item.status === "Processing"
                            ? "Clipping…"
                            : item.status}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void removeFile(item.id);
                        }}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-[8px] text-[#6b6680] hover:bg-white hover:text-[#be123c]"
                        aria-label={
                          item.status === "Uploading"
                            ? `Cancel upload ${item.name}`
                            : `Remove ${item.name}`
                        }
                        title={
                          item.status === "Uploading"
                            ? "Cancel upload — nothing will be stored"
                            : "Remove"
                        }
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>

            {effectiveMode === "manual" ? (
              <div className="mt-3 rounded-[14px] bg-[#f5f3ff] px-3 py-3">
                <p className="font-sans text-[10px] font-bold tracking-wide text-[#7c3aed] uppercase">
                  Manual · {RATIO_LABEL[ratio]}
                </p>
                <p className="mt-1 font-sans text-[11px] text-[#6b6680]">
                  Center + crop cards follow your ratio (letterbox, never
                  cropped). Tap timeline for full video.
                </p>
              </div>
            ) : (
              <div className="mt-3">
                <p className="mb-2 font-sans text-[10px] font-bold tracking-wide text-[#7c3aed] uppercase">
                  Preview · {RATIOS.find((r) => r.id === ratio)?.label}
                </p>
                {activeClip?.clipUrl ? (
                  <>
                    <LetterboxPlayer
                      src={activeClip.clipUrl}
                      ratio={ratio}
                      videoRef={playerRef}
                    />
                    <p className="mt-2 line-clamp-2 font-sans text-[11px] font-semibold text-[#111827]">
                      {activeClip.title}
                    </p>
                  </>
                ) : (
                  <div className="flex aspect-video items-center justify-center rounded-[16px] bg-[#0b0d14] px-4 text-center">
                    <p className="font-sans text-[11px] text-white/55">
                      Tap an AI clip card to play here
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Export ratio + export / editor — bottom of Recent uploads */}
            <div className="mt-4 border-t border-[#ede9fe] pt-3">
              <p className="font-sans text-[11px] font-bold text-[#111827]">
                Export ratio
              </p>
              <p className="font-sans text-[10px] text-[#7a738c]">
                Pick a clip + ratio, then export now or open the editor
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {RATIOS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRatio(r.id)}
                    className={cn(
                      "rounded-[12px] px-2.5 py-1.5 font-sans text-[11px] font-semibold transition",
                      ratio === r.id
                        ? "bg-gradient-to-r from-[#a78bfa] via-[#8b5cf6] to-[#3b82f6] text-white"
                        : "bg-[#f5f3ff] text-[#5b21b6] hover:bg-[#ede9fe]",
                    )}
                    title={r.hint}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <GradientButton
                  size="sm"
                  fullWidth
                  className="from-[#6366f1] via-[#8b5cf6] to-[#a78bfa]"
                  disabled={!clipsReady || exporting || busy || clipping}
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                  onClick={() => void exportSelectedClip()}
                >
                  {exporting ? "Exporting…" : "Export now"}
                </GradientButton>
                <button
                  type="button"
                  disabled={!clipsReady || exporting || busy || clipping}
                  onClick={continueToEditor}
                  className="inline-flex h-9 w-full items-center justify-center rounded-full border border-[#ddd6fe] bg-white px-3 font-sans text-[12px] font-semibold text-[#5b21b6] transition hover:bg-[#f5f3ff] disabled:opacity-50"
                >
                  Continue with editor
                </button>
              </div>
            </div>
          </section>
        </DashboardMotion>
      </div>
    </div>
  );
}
