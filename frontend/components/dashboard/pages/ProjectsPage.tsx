"use client";

import {
  ArrowLeft,
  Download,
  Eye,
  Film,
  MoreHorizontal,
  Scissors,
  Trash2,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppPageHero } from "@/components/dashboard/AppPageHero";
import { DashboardMotion } from "@/components/dashboard/DashboardMotion";
import { VideoThumb } from "@/components/dashboard/VideoThumb";
import { cn } from "@/lib/cn";
import {
  invalidateDashboardCache,
  paintStaleDashboardCache,
  refreshDashboardBundle,
} from "@/lib/dashboardCache";
import { softPush } from "@/lib/softNavigate";
import {
  deleteClip,
  deleteUpload,
  downloadClipToDevice,
  stashClipsForEditor,
  type VideoUpload,
  type ViralClip,
} from "@/lib/uploads";

type ProjectFilter = "All" | "Ready" | "Processing" | "Failed";

type ProjectCard = {
  id: string;
  title: string;
  status: ProjectFilter | "Uploading";
  filterKey: ProjectFilter;
  clipCount: number;
  viralScore?: number;
  durationLabel: string;
  updatedLabel: string;
  updatedAt: string;
  thumbUrl?: string;
  clips: ViralClip[];
};

const FILTERS: ProjectFilter[] = ["All", "Ready", "Processing", "Failed"];

const GRADIENTS = [
  "from-[#a78bfa] via-[#8b5cf6] to-[#3b82f6]",
  "from-[#c4b5fd] via-[#a78bfa] to-[#7c3aed]",
  "from-[#8b5cf6] via-[#7c3aed] to-[#3b82f6]",
  "from-[#ddd6fe] via-[#a78bfa] to-[#60a5fa]",
  "from-[#a78bfa] via-[#8b5cf6] to-[#6366f1]",
  "from-[#8b5cf6] via-[#6366f1] to-[#3b82f6]",
];

function formatDuration(sec?: number) {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return "—";
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}h ${m % 60}m`;
  }
  return `${m}:${String(r).padStart(2, "0")}`;
}

function formatUpdated(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function toFilterKey(status: VideoUpload["status"]): ProjectFilter {
  if (status === "ready") return "Ready";
  if (status === "failed") return "Failed";
  return "Processing";
}

function toStatusLabel(status: VideoUpload["status"]): ProjectCard["status"] {
  if (status === "ready") return "Ready";
  if (status === "failed") return "Failed";
  if (status === "uploading") return "Uploading";
  return "Processing";
}

function buildCards(
  uploads: VideoUpload[],
  clips: ViralClip[],
): ProjectCard[] {
  const byUpload = new Map<string, ViralClip[]>();
  for (const clip of clips) {
    const list = byUpload.get(clip.uploadId) ?? [];
    list.push(clip);
    byUpload.set(clip.uploadId, list);
  }

  const cards = uploads.map((upload) => {
    const projectClips = (byUpload.get(upload.id) ?? []).slice().sort((a, b) => {
      const rank = (a.rank ?? 999) - (b.rank ?? 999);
      if (rank !== 0) return rank;
      return (b.createdAt || "").localeCompare(a.createdAt || "");
    });
    const topScore =
      upload.latestViralScore ??
      projectClips.reduce(
        (max, c) => Math.max(max, Number(c.viralScore) || 0),
        0,
      );
    const updatedAt = upload.updatedAt || upload.createdAt;

    return {
      id: upload.id,
      title: upload.name || "Untitled upload",
      status: toStatusLabel(upload.status),
      filterKey: toFilterKey(upload.status),
      clipCount: Math.max(
        projectClips.length,
        upload.latestClipIds?.length ?? 0,
      ),
      viralScore: topScore > 0 ? Math.round(topScore) : undefined,
      durationLabel: formatDuration(upload.durationSec),
      updatedLabel: formatUpdated(updatedAt),
      updatedAt,
      thumbUrl: upload.latestClipUrl || upload.secureUrl,
      clips: projectClips,
    };
  });

  // Recent first — real usage order
  return cards.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function ProjectsPage() {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [cards, setCards] = useState<ProjectCard[]>([]);
  const [filter, setFilter] = useState<ProjectFilter>("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportProgress, setExportProgress] = useState(0);

  const applyCards = useCallback(
    (bundle: { uploads: VideoUpload[]; clips: ViralClip[] }) => {
      setCards(buildCards(bundle.uploads, bundle.clips));
    },
    [],
  );

  const refresh = useCallback(
    async (force = false) => {
      if (paintStaleDashboardCache(applyCards)) setLoading(false);
      else setLoading(true);
      try {
        await refreshDashboardBundle({ force, apply: applyCards });
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load projects.",
        );
      } finally {
        setLoading(false);
      }
    },
    [applyCards],
  );

  useLayoutEffect(() => {
    if (paintStaleDashboardCache(applyCards)) setLoading(false);
  }, [applyCards]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!menuId) return;
    const onPointer = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuId(null);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuId]);

  const visible = useMemo(() => {
    if (filter === "All") return cards;
    return cards.filter((c) => c.filterKey === filter);
  }, [cards, filter]);

  const selected = useMemo(
    () => cards.find((c) => c.id === selectedId) ?? null,
    [cards, selectedId],
  );

  const openProject = (id: string) => {
    setMenuId(null);
    setSelectedId(id);
  };

  const openEditor = (clips: ViralClip[], uploadId: string) => {
    if (!clips.length) return;
    stashClipsForEditor({
      clips,
      ratio: "natural",
      uploadId,
    });
    softPush(router, "/dashboard/editor");
  };

  const exportOne = async (clip: ViralClip) => {
    if (!clip.clipUrl) return;
    setExportingId(clip.id);
    setExportProgress(0);
    setError(null);
    const fileName =
      clip.title?.trim() ||
      clip.hook?.trim() ||
      `clipforge-short-${clip.rank ?? 1}`;
    const durationSec = Math.max(
      0.5,
      clip.durationSec || Math.max(0.5, clip.endSec - clip.startSec) || 30,
    );
    try {
      try {
        const { exportCompositedClip } = await import("@/lib/exportCompositedClip");
        await exportCompositedClip({
          videoUrl: clip.clipUrl,
          fileName,
          ratio: "natural",
          durationSec,
          layers: [],
          onProgress: setExportProgress,
        });
      } catch {
        setExportProgress(25);
        await downloadClipToDevice({
          url: clip.clipUrl,
          fileName,
          ratio: "natural",
        });
        setExportProgress(100);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export clip.");
    } finally {
      setExportingId(null);
      setExportProgress(0);
    }
  };

  const removeProject = async (id: string) => {
    setBusyId(id);
    setMenuId(null);
    try {
      await deleteUpload(id);
      invalidateDashboardCache();
      setCards((prev) => prev.filter((c) => c.id !== id));
      if (selectedId === id) setSelectedId(null);
      void refresh(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete project.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const removeClip = async (clip: ViralClip) => {
    setBusyId(clip.id);
    try {
      await deleteClip(clip.id);
      invalidateDashboardCache();
      setCards((prev) =>
        prev.map((card) => {
          if (card.id !== clip.uploadId) return card;
          const nextClips = card.clips.filter((c) => c.id !== clip.id);
          return {
            ...card,
            clips: nextClips,
            clipCount: nextClips.length,
            thumbUrl: nextClips[0]?.clipUrl ?? card.thumbUrl,
          };
        }),
      );
      void refresh(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete clip.");
    } finally {
      setBusyId(null);
    }
  };

  /* —— Project clips view —— */
  if (selected) {
    return (
      <div className="flex min-w-0 flex-col gap-3">
        <DashboardMotion delay={0.06}>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="inline-flex h-9 items-center gap-1.5 rounded-[12px] border border-[#ede9fe] bg-white px-3 font-sans text-[12px] font-semibold text-[#5b21b6] shadow-sm transition hover:bg-[#f5f3ff]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All projects
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-sans text-[18px] font-bold text-[#111827]">
                {selected.title}
              </h1>
              <p className="font-sans text-[11px] text-[#7a738c]">
                {selected.clips.length} clip
                {selected.clips.length === 1 ? "" : "s"}
                {selected.updatedLabel ? ` · ${selected.updatedLabel}` : ""}
              </p>
            </div>
            <button
              type="button"
              disabled={!selected.clips.length || busyId === selected.id}
              onClick={() => openEditor(selected.clips, selected.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-[12px] bg-gradient-to-r from-[#a78bfa] via-[#8b5cf6] to-[#3b82f6] px-3 font-sans text-[12px] font-semibold text-white shadow-[0_8px_18px_rgba(99,102,241,0.28)] disabled:opacity-50"
            >
              <Scissors className="h-3.5 w-3.5" />
              Open all in editor
            </button>
          </div>
        </DashboardMotion>

        {error ? (
          <p className="rounded-[14px] bg-red-50 px-3 py-2 font-sans text-[12px] text-red-700">
            {error}
          </p>
        ) : null}

        {selected.clips.length === 0 ? (
          <DashboardMotion delay={0.1}>
            <section className="flex flex-col items-center justify-center gap-3 rounded-[22px] bg-white px-4 py-12 text-center shadow-[0_10px_28px_rgba(20,20,40,0.06)]">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#ede9fe] text-[#7c3aed]">
                <Film className="h-5 w-5" />
              </span>
              <h2 className="font-sans text-[14px] font-bold text-[#111827]">
                No clips in this project yet
              </h2>
              <p className="max-w-sm font-sans text-[12px] text-[#7a738c]">
                Generate AI clips from Upload, then they will show up here.
              </p>
              <Link
                href={`/dashboard/upload?upload=${encodeURIComponent(selected.id)}`}
                className="mt-1 inline-flex items-center gap-2 rounded-[14px] bg-gradient-to-r from-[#a78bfa] via-[#8b5cf6] to-[#3b82f6] px-4 py-2 font-sans text-[12px] font-semibold text-white"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Go to Upload
              </Link>
            </section>
          </DashboardMotion>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {selected.clips.map((clip, i) => (
              <DashboardMotion key={clip.id}>
                <article
                  className={cn(
                    "group relative overflow-hidden rounded-[22px] bg-white p-2.5 shadow-[0_8px_24px_rgba(15,15,25,0.06)] transition duration-200 ease-out",
                    "hover:-translate-y-1.5 hover:scale-[1.02] hover:shadow-[0_22px_48px_rgba(91,33,182,0.16)]",
                  )}
                >
                  <div className="relative isolate h-40 overflow-hidden rounded-[16px] bg-[#1a1a1f]">
                    <div
                      className={cn(
                        "absolute inset-0 bg-gradient-to-br",
                        GRADIENTS[i % GRADIENTS.length],
                      )}
                      aria-hidden
                    />
                    {clip.clipUrl ? (
                      <VideoThumb
                        src={clip.clipUrl}
                        className="absolute inset-0 z-[1] h-full w-full transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                    ) : null}
                    <div
                      className={cn(
                        "pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-black/55 via-transparent to-transparent transition duration-200",
                        exportingId === clip.id
                          ? "opacity-100"
                          : "opacity-0 group-hover:opacity-100",
                      )}
                    />
                    {exportingId === clip.id ? (
                      <div className="absolute inset-x-3 top-1/2 z-[4] -translate-y-1/2 rounded-[12px] bg-black/70 px-3 py-2.5 shadow-lg backdrop-blur-sm">
                        <div className="flex items-center justify-between gap-2 font-sans text-[10px] font-bold text-white">
                          <span>Exporting</span>
                          <span className="tabular-nums">
                            {Math.min(100, Math.max(0, exportProgress))}%
                          </span>
                        </div>
                        <div
                          className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/20"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.min(100, Math.max(0, exportProgress))}
                          aria-label="Export progress"
                        >
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#a78bfa] via-[#8b5cf6] to-[#3b82f6] transition-[width] duration-150 ease-out"
                            style={{
                              width: `${Math.min(100, Math.max(2, exportProgress))}%`,
                            }}
                          />
                        </div>
                        <p className="mt-1.5 font-sans text-[9px] font-semibold text-white/80">
                          {Math.min(100, Math.max(0, exportProgress))}% exported
                          {" · "}
                          {Math.max(0, 100 - Math.min(100, exportProgress))}% left
                        </p>
                      </div>
                    ) : (
                      <div className="absolute inset-x-2 bottom-2 z-[3] flex translate-y-2 items-center justify-center gap-1.5 opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                        <button
                          type="button"
                          disabled={Boolean(exportingId) || busyId === clip.id}
                          onClick={() => void exportOne(clip)}
                          className="pointer-events-auto inline-flex h-8 items-center gap-1 rounded-[10px] bg-white/95 px-2.5 font-sans text-[10px] font-bold text-[#5b21b6] shadow-md backdrop-blur-sm transition hover:bg-white disabled:opacity-50"
                        >
                          <Download className="h-3 w-3" />
                          Export
                        </button>
                        <button
                          type="button"
                          disabled={busyId === clip.id || Boolean(exportingId)}
                          onClick={() => openEditor([clip], clip.uploadId)}
                          className="pointer-events-auto inline-flex h-8 items-center gap-1 rounded-[10px] bg-gradient-to-r from-[#a78bfa] via-[#8b5cf6] to-[#3b82f6] px-2.5 font-sans text-[10px] font-bold text-white shadow-md transition disabled:opacity-50"
                        >
                          <Scissors className="h-3 w-3" />
                          Editor
                        </button>
                        <button
                          type="button"
                          disabled={busyId === clip.id || Boolean(exportingId)}
                          onClick={() => void removeClip(clip)}
                          className="pointer-events-auto inline-flex h-8 items-center gap-1 rounded-[10px] bg-[#fee2e2] px-2.5 font-sans text-[10px] font-bold text-[#b91c1c] shadow-md transition hover:bg-[#fecaca] disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="mt-2.5 px-1 pb-0.5">
                    <p className="font-sans text-[9px] font-bold tracking-wide text-[#7c3aed] uppercase">
                      Clip · #{clip.rank ?? i + 1}
                      {clip.viralScore
                        ? ` · Viral ${Math.round(clip.viralScore)}`
                        : ""}
                    </p>
                    <h2 className="mt-0.5 line-clamp-2 font-sans text-[13px] font-bold text-[#111827]">
                      {clip.title || "Untitled clip"}
                    </h2>
                    <p className="mt-0.5 font-sans text-[10px] text-[#7a738c]">
                      {formatDuration(clip.durationSec || clip.endSec - clip.startSec)}
                    </p>
                  </div>
                </article>
              </DashboardMotion>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* —— Project list —— */
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <DashboardMotion delay={0.08}>
        <AppPageHero
          title="Projects & videos"
          description="Your recent projects from real uploads. Open a project to see its clips, export, edit, or delete — storage follows your plan."
          actions={[
            {
              label: "+ New project",
              onClick: () => softPush(router, "/dashboard/upload"),
            },
          ]}
        />
      </DashboardMotion>

      <DashboardMotion delay={0.14}>
        <div
          className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-[18px] border border-white/50 bg-white/35 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_10px_28px_rgba(124,58,237,0.08)] backdrop-blur-xl"
          role="tablist"
          aria-label="Project status filters"
        >
          {FILTERS.map((item) => {
            const active = filter === item;
            return (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item)}
                className={cn(
                  "relative rounded-[14px] px-3.5 py-1.5 font-sans text-[11px] font-semibold transition-colors duration-300",
                  active
                    ? "text-[#5b21b6]"
                    : "text-[#6b6680] hover:text-[#111827]",
                )}
              >
                {active ? (
                  <span className="pointer-events-none absolute inset-0 z-0 rounded-[14px] border border-white/70 bg-white/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_8px_22px_rgba(124,58,237,0.16)] backdrop-blur-xl" />
                ) : null}
                <span className="relative z-10">{item}</span>
              </button>
            );
          })}
        </div>
      </DashboardMotion>

      {error ? (
        <p className="rounded-[14px] bg-red-50 px-3 py-2 font-sans text-[12px] text-red-700">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-56 animate-pulse rounded-[22px] bg-white/80 shadow-[0_10px_28px_rgba(20,20,40,0.06)]"
            />
          ))}
        </div>
      ) : null}

      {!loading && visible.length === 0 ? (
        <DashboardMotion delay={0.16}>
          <section className="flex flex-col items-center justify-center gap-3 rounded-[22px] bg-white px-4 py-12 text-center shadow-[0_10px_28px_rgba(20,20,40,0.06)]">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#ede9fe] text-[#7c3aed]">
              <Film className="h-5 w-5" />
            </span>
            <h2 className="font-sans text-[14px] font-bold text-[#111827]">
              {filter === "All"
                ? "No projects yet"
                : `No ${filter.toLowerCase()} projects`}
            </h2>
            <p className="max-w-sm font-sans text-[12px] text-[#7a738c]">
              Upload a long-form video to create your first project, then
              generate clips from Upload.
            </p>
            <Link
              href="/dashboard/upload"
              className="mt-1 inline-flex items-center gap-2 rounded-[14px] bg-gradient-to-r from-[#a78bfa] via-[#8b5cf6] to-[#3b82f6] px-4 py-2 font-sans text-[12px] font-semibold text-white shadow-[0_8px_20px_rgba(99,102,241,0.28)]"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Go to Upload
            </Link>
          </section>
        </DashboardMotion>
      ) : null}

      {!loading && visible.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((project, i) => (
            <DashboardMotion key={project.id}>
              <article className="group overflow-hidden rounded-[22px] bg-white p-3 shadow-[0_8px_24px_rgba(15,15,25,0.06)] outline-none transition duration-150 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(15,15,25,0.10)]">
                <button
                  type="button"
                  onClick={() => openProject(project.id)}
                  className="relative isolate block h-40 w-full overflow-hidden rounded-[18px] bg-[#1a1a1f] text-left"
                >
                  <div
                    className={cn(
                      "absolute inset-0 bg-gradient-to-br",
                      GRADIENTS[i % GRADIENTS.length],
                    )}
                    aria-hidden
                  />
                  {project.thumbUrl ? (
                    <VideoThumb
                      src={project.thumbUrl}
                      className="absolute inset-0 z-[1] h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : null}
                </button>

                <div
                  className="relative mt-3 px-1 pb-1"
                  ref={menuId === project.id ? menuRef : undefined}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openProject(project.id)}
                      className="min-w-0 text-left"
                    >
                      <h2 className="truncate font-sans text-[13px] font-bold text-[#111827]">
                        {project.title}
                      </h2>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="rounded-[10px] bg-[#ede9fe] px-2 py-0.5 font-sans text-[10px] font-semibold text-[#7c3aed]">
                        {project.status}
                      </span>
                      <button
                        type="button"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[10px] text-[#7a738c] hover:bg-[#f5f3ff] hover:text-[#111827]"
                        aria-label="More"
                        disabled={busyId === project.id}
                        onClick={() =>
                          setMenuId((prev) =>
                            prev === project.id ? null : project.id,
                          )
                        }
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {menuId === project.id ? (
                    <div className="absolute top-8 right-0 z-20 min-w-[10.5rem] overflow-hidden rounded-[14px] border border-[#ede9fe] bg-white py-1 shadow-[0_12px_30px_rgba(20,20,40,0.14)]">
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2 font-sans text-[11px] font-semibold text-[#111827] hover:bg-[#f5f3ff]"
                        onClick={() => openProject(project.id)}
                      >
                        <Film className="h-3.5 w-3.5 text-[#7c3aed]" />
                        View clips
                      </button>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2 font-sans text-[11px] font-semibold text-[#111827] hover:bg-[#f5f3ff]"
                        onClick={() => {
                          setMenuId(null);
                          openEditor(project.clips, project.id);
                        }}
                      >
                        <Scissors className="h-3.5 w-3.5 text-[#7c3aed]" />
                        {project.clips.length
                          ? "Open in Editor"
                          : "No clips yet"}
                      </button>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2 font-sans text-[11px] font-semibold text-red-600 hover:bg-red-50"
                        onClick={() => void removeProject(project.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete project
                      </button>
                    </div>
                  ) : null}

                  <p className="mt-1 font-sans text-[11px] text-[#7a738c]">
                    {project.clipCount} clip
                    {project.clipCount === 1 ? "" : "s"}
                    {" · "}
                    {project.durationLabel}
                    {project.updatedLabel ? ` · ${project.updatedLabel}` : ""}
                  </p>
                  <div className="mt-2.5 flex items-center gap-3 font-sans text-[10px] text-[#7a738c]">
                    {project.viralScore != null ? (
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3 w-3" /> Viral {project.viralScore}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3 w-3" /> Not scored yet
                      </span>
                    )}
                  </div>
                </div>
              </article>
            </DashboardMotion>
          ))}
        </div>
      ) : null}
    </div>
  );
}
