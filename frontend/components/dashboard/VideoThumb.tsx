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
 * Shows a still frame from a video URL (paused).
 * `preload="none"` left cards black — we load metadata and seek once.
 */
export function VideoThumb({
  src,
  className,
  seekRatio = 0.08,
  seekSec = 0.35,
}: VideoThumbProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setReady(false);
    setFailed(false);
  }, [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;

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

    // Already buffered (cached src) — paint immediately.
    if (video.readyState >= 2) paintFrame();

    return () => {
      cancelled = true;
      video.removeEventListener("loadeddata", paintFrame);
      video.removeEventListener("loadedmetadata", paintFrame);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };
  }, [src, seekRatio, seekSec]);

  if (!src || failed) {
    return (
      <div
        className={cn(
          "bg-gradient-to-br from-[#2a2140] via-[#1a1a1f] to-[#0b0d14]",
          className,
        )}
        aria-hidden
      />
    );
  }

  return (
    <div className={cn("relative overflow-hidden bg-[#0b0d14]", className)}>
      {!ready ? (
        <div
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#2a2140] via-[#1a1a1f] to-[#0b0d14]"
          aria-hidden
        />
      ) : null}
      <video
        ref={videoRef}
        src={src}
        muted
        playsInline
        preload="auto"
        className={cn(
          "pointer-events-none absolute inset-0 h-full w-full min-h-full min-w-full object-cover transition-opacity duration-200",
          ready ? "opacity-100" : "opacity-0",
        )}
        style={{ objectFit: "cover" }}
        aria-hidden
      />
    </div>
  );
}
