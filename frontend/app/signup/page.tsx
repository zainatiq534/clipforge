import type { Metadata } from "next";
import { Suspense } from "react";
import { Clapperboard, ShieldCheck, Sparkles, Star } from "lucide-react";
import {
  LOGIN_VIDEO_BOTTOM,
  LOGIN_VIDEO_TOP,
  LoginClipCard,
} from "@/components/auth/LoginClipVideos";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Get Started — ClipForge AI",
  description: "Create your ClipForge account and start making scroll-stopping clips.",
};

export default function SignupPage() {
  return (
    <div className="relative isolate min-h-dvh bg-[#fbf9ff] text-[#171126]">
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        aria-hidden
        style={{
          background:
            "radial-gradient(ellipse at 12% 10%, rgba(196,160,255,0.28), transparent 34%), radial-gradient(ellipse at 88% 82%, rgba(223,202,255,0.4), transparent 33%), #fbf9ff",
        }}
      />
      <div
        className="pointer-events-none fixed -top-[200px] -right-[80px] -z-10 h-[340px] w-[340px] rounded-full border border-[rgba(151,91,255,0.12)]"
        aria-hidden
      />
      <div
        className="pointer-events-none fixed -bottom-[220px] -left-[100px] -z-10 h-[400px] w-[400px] rounded-full border border-[rgba(151,91,255,0.12)]"
        aria-hidden
      />

      {/* Same pattern as login — no overflow clipping */}
      <div className="relative z-10 flex min-h-dvh flex-col pt-20">
        <main className="mx-auto grid w-[min(1040px,calc(100%-2rem))] flex-1 grid-cols-1 items-center gap-8 py-5 sm:py-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 xl:gap-14">
          <section
            className="relative w-full max-w-[520px] justify-self-start lg:max-w-none"
            aria-labelledby="intro-title"
          >
            <div className="pointer-events-none absolute -top-1 -left-5 z-20 sm:-left-10 lg:-left-14 xl:-left-20">
              <LoginClipCard
                src={LOGIN_VIDEO_TOP}
                label="Clip preview 1"
                rotate="-rotate-[8deg]"
                badgeStart={0}
                size="md"
              />
            </div>

            <div className="pointer-events-none absolute -right-2 bottom-2 z-20 sm:-right-4 sm:bottom-3 lg:-right-6 lg:bottom-4">
              <LoginClipCard
                src={LOGIN_VIDEO_BOTTOM}
                label="Clip preview 2"
                rotate="rotate-[7deg]"
                badgeStart={1}
                size="md"
              />
            </div>

            <div className="relative z-10 pl-[6.5rem] pr-[5.75rem] sm:pl-[7.25rem] sm:pr-[6.25rem] lg:pl-20 lg:pr-16 xl:pl-24">
              <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#e6d5ff] bg-white/80 px-2.5 py-1 font-sans text-[10px] font-extrabold tracking-[0.08em] text-[#7c35df] uppercase">
                <Sparkles className="h-3 w-3" strokeWidth={2.2} aria-hidden />
                Your Creative Workspace
              </div>

              <h1
                id="intro-title"
                className="mt-2 max-w-[20rem] font-display text-[clamp(1.65rem,2.9vw,2.15rem)] leading-[1.06] font-black tracking-[-0.05em] text-[#171126] sm:max-w-[22rem]"
              >
                Welcome back.
                <br />
                Make something{" "}
                <span className="bg-gradient-to-r from-[#9b4dff] via-[#6f2be5] to-[#c052eb] bg-clip-text text-transparent">
                  brilliant.
                </span>
              </h1>

              <p className="mt-2 max-w-[19rem] font-sans text-[13px] leading-[1.5] text-[#6e687b]">
                Sign in to your workspace and keep turning your videos into
                scroll-stopping content. Your next great clip is just a few clicks
                away.
              </p>

              <ul className="mt-3 hidden max-w-[19rem] flex-col gap-1.5 lg:flex">
                {[
                  {
                    icon: Clapperboard,
                    text: "Create clips faster with AI-powered tools",
                  },
                  {
                    icon: Star,
                    text: "Keep your projects and edits in one place",
                  },
                  {
                    icon: ShieldCheck,
                    text: "Your creative workspace, ready when you are",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <li
                      key={item.text}
                      className="flex items-center gap-2 font-sans text-[12px] font-semibold text-[#494254]"
                    >
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-[#f0e5ff] text-[#8538ee]">
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden />
                      </span>
                      {item.text}
                    </li>
                  );
                })}
              </ul>

              <div className="h-[7.25rem] sm:h-[7.75rem]" aria-hidden />
            </div>
          </section>

          <div
            id="create-account"
            className="mx-auto w-full max-w-[420px] lg:mx-0 lg:justify-self-end"
          >
            <Suspense fallback={null}>
              <SignupForm compact />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
