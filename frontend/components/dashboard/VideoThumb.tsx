"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

type VideoThumbProps = {
  src?: string | null;
  className?: string;
  /** Seek target as a fraction of duration (default ~first beat of the clip). */
  seekRatio?: number;
  /** Fixed seek in seconds when duration is unknown / very short. */
  seekSec?: number;
};

/**
 * Paints a still frame from a video URL.
 * Lazy-mounts the video when visible so grids of clips stay light.
 */
export function VideoThumb({
  src,
  className,
  seekRatio = 0.08,
  seekSec = 0.35,
}: VideoThumbProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setReady(false);
    setFailed(false);
  }, [src]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !src) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "120px", threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src || !visible) return;

    let cancelled = false;

    const paintFrame = () => {
      if (cancelled) return;
      try {
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        const target =
          duration > 0.5
            ? Math.min(duration * seekRatio, Math.max(0.1, duration - 0.05))
            : seekSec;
        if (Math.abs(video.currentTime - target) > 0.05) {
          video.currentTime = target;
        } else {
          setReady(true);
        }
      } catch {
        setReady(true);
      }
    };

    const onSeeked = () => {
      if (!cancelled) setReady(true);
    };
    const onError = () => {
      if (!cancelled) setFailed(true);
    };

    video.addEventListener("loadeddata", paintFrame);
    video.addEventListener("loadedmetadata", paintFrame);
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("error", onError);

    if (video.readyState >= 2) paintFrame();

    return () => {
      cancelled = true;
      video.removeEventListener("loadeddata", paintFrame);
      video.removeEventListener("loadedmetadata", paintFrame);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };
  }, [src, seekRatio, seekSec, visible]);

  if (!src || failed) {
    return (
      <div
        ref={wrapRef}
        className={cn(
          "bg-gradient-to-br from-[#2a2140] via-[#1a1a1f] to-[#0b0d14]",
          className,
        )}
        aria-hidden
      />
    );
  }

  return (
    <div
      ref={wrapRef}
      className={cn("relative overflow-hidden bg-[#0b0d14]", className)}
    >
      {!ready ? (
        <div
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#2a2140] via-[#1a1a1f] to-[#0b0d14]"
          aria-hidden
        />
      ) : null}
      {visible ? (
        <video
          ref={videoRef}
          src={src}
          muted
          playsInline
          preload="metadata"
          className={cn(
            "pointer-events-none absolute inset-0 h-full w-full min-h-full min-w-full object-cover transition-opacity duration-200",
            ready ? "opacity-100" : "opacity-0",
          )}
          style={{ objectFit: "cover" }}
          aria-hidden
        />
      ) : null}
    </div>
  );
}
