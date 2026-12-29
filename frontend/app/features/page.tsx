import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { Features } from "@/components/features/Features";
import { FeaturesLightCanvas } from "@/components/features/FeaturesLightCanvas";
import { FeaturesMotion } from "@/components/features/FeaturesMotion";
import { BackgroundImage } from "@/components/ui/Image";
import { Typography } from "@/components/ui/Typography";

const CaptionsFeature = dynamic(() =>
  import("@/components/features/CaptionsFeature").then((m) => m.CaptionsFeature),
);
const ReframeFeature = dynamic(() =>
  import("@/components/features/ReframeFeature").then((m) => m.ReframeFeature),
);
const PlatformFeature = dynamic(() =>
  import("@/components/features/PlatformFeature").then((m) => m.PlatformFeature),
);
const AiEngineFeature = dynamic(() =>
  import("@/components/features/AiEngineFeature").then((m) => m.AiEngineFeature),
);
const EditingExportFeature = dynamic(() =>
  import("@/components/features/EditingExportFeature").then(
    (m) => m.EditingExportFeature,
  ),
);

export const metadata: Metadata = {
  title: "Features — ClipForge",
  description:
    "AI-powered smart clipping: find hooks, rank viral scores, and auto-cut short-form clips with ClipForge.",
};

export default function FeaturesPage() {
  return (
    <>
      {/* Half-height hero — same bg, title only */}
      <div className="relative flex min-h-[50dvh] flex-col overflow-x-clip">
        <div className="absolute inset-0 overflow-hidden" aria-hidden>
          <BackgroundImage src="/hero-bg.jpg" />
        </div>

        <div className="relative z-10 flex min-h-[50dvh] flex-col items-center justify-center px-4 pt-20 pb-10 sm:px-8">
          <h1 className="flex items-center justify-center gap-3 text-center sm:gap-4">
            <span
              className="h-px w-7 bg-white/75 sm:w-10"
              aria-hidden
            />
            <Typography
              as="span"
              variant="display"
              tone="gradient"
              className="text-[2rem] leading-[1.12] sm:text-5xl lg:text-[3.5rem]"
            >
              Features
            </Typography>
            <span
              className="h-px w-7 bg-white/75 sm:w-10"
              aria-hidden
            />
          </h1>
          <Typography
            as="p"
            variant="body"
            tone="muted"
            className="mt-4 max-w-xl px-1 text-center text-pretty text-[0.95rem] sm:mt-5 sm:text-lg"
          >
            Everything you need to turn long videos into scroll-stopping clips —
            AI clipping, captions, reframing, and export for every platform.
          </Typography>
        </div>
      </div>

      <FeaturesLightCanvas>
        <FeaturesMotion direction="up">
          <Features />
        </FeaturesMotion>
        <FeaturesMotion direction="left">
          <CaptionsFeature />
        </FeaturesMotion>
        <FeaturesMotion direction="right">
          <ReframeFeature />
        </FeaturesMotion>
        <FeaturesMotion direction="scale">
          <PlatformFeature />
        </FeaturesMotion>
        <FeaturesMotion direction="left">
          <AiEngineFeature />
        </FeaturesMotion>
        <FeaturesMotion direction="up">
          <EditingExportFeature />
        </FeaturesMotion>
      </FeaturesLightCanvas>
    </>
  );
}
