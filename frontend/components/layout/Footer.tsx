import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Reveal } from "@/components/ui/Reveal";

const productLinks = [
  { label: "Features", href: "/features" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "Pricing", href: "/#pricing" },
] as const;

const companyLinks = [
  { label: "About Us", href: "/about" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
] as const;

const legalLinks = [
  { label: "Terms of Service", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
] as const;

/** Site footer — shared by home and how-it-works (same as home). */
export function Footer() {
  return (
    <footer className="relative overflow-x-clip border-t border-transparent bg-[#07102a] px-5 pt-14 pb-8 sm:px-8 sm:pt-16 lg:pt-20">
      {/* Attractive purple → blue atmosphere matching CTA */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden
        style={{
          background: [
            "linear-gradient(180deg, rgba(99,102,241,0.16) 0%, transparent 28%)",
            "radial-gradient(ellipse 70% 55% at 0% 15%, rgba(139,92,246,0.28) 0%, transparent 55%)",
            "radial-gradient(ellipse 65% 50% at 100% 10%, rgba(59,130,246,0.26) 0%, transparent 55%)",
            "radial-gradient(ellipse 50% 40% at 50% 0%, rgba(167,139,250,0.14) 0%, transparent 50%)",
            "radial-gradient(ellipse 80% 45% at 50% 100%, rgba(37,99,235,0.12) 0%, transparent 55%)",
          ].join(", "),
        }}
      />
      {/* Top gradient hairline */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        aria-hidden
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgba(167,139,250,0.55) 25%, rgba(96,165,250,0.55) 50%, rgba(167,139,250,0.55) 75%, transparent 100%)",
        }}
      />
      <Reveal className="relative z-10 mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1.35fr_repeat(3,0.75fr)_1.25fr] lg:gap-8">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 font-sans text-sm leading-relaxed text-[#9ca3af]">
            Turn long videos into viral-ready clips with the power of AI. Create,
            edit, and share in seconds.
          </p>
          <div className="mt-5 flex items-center gap-2.5">
            <SocialButton label="TikTok" href="#tiktok">
              <TikTokGlyph />
            </SocialButton>
            <SocialButton label="Instagram" href="#instagram">
              <InstagramGlyph />
            </SocialButton>
            <SocialButton label="Facebook" href="#facebook">
              <FacebookGlyph />
            </SocialButton>
          </div>
        </div>

        <FooterColumn title="Product" links={productLinks} />
        <FooterColumn title="Company" links={companyLinks} />
        <FooterColumn title="Legal" links={legalLinks} />

        <div>
          <h3 className="font-sans text-[0.7rem] font-semibold tracking-[0.14em] text-[#9ca3af] uppercase">
            Stay in the Loop
          </h3>
          <p className="mt-3 font-sans text-sm leading-relaxed text-[#9ca3af]">
            Get the latest updates, tips, and creator resources delivered to your
            inbox.
          </p>
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 p-1.5 pl-3">
            <Mail
              className="h-4 w-4 shrink-0 text-[#9ca3af]"
              strokeWidth={1.75}
              aria-hidden
            />
            <input
              type="email"
              name="email"
              placeholder="Enter your email"
              className="min-w-0 flex-1 bg-transparent font-sans text-sm text-white outline-none placeholder:text-[#6b7280]"
              aria-label="Email address"
            />
            <button
              type="button"
              className="cf-icon-popup inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-r from-[#a78bfa] via-[#8b5cf6] to-[#3b82f6] text-white"
              aria-label="Subscribe"
            >
              <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
            </button>
          </div>
          <p className="mt-2.5 font-sans text-xs text-[#6b7280]">
            No spam. Unsubscribe anytime.
          </p>
        </div>
      </Reveal>

      <Reveal
        delay={0.08}
        className="relative z-10 mx-auto mt-12 flex w-full max-w-6xl items-center justify-center border-t border-white/10 pt-6 sm:mt-14"
      >
        <p className="font-sans text-xs text-[#6b7280] sm:text-sm">
          © 2026 ClipForge. All rights reserved.
        </p>
      </Reveal>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: readonly { label: string; href: string }[];
}) {
  return (
    <div>
      <h3 className="font-sans text-[0.7rem] font-semibold tracking-[0.14em] text-[#9ca3af] uppercase">
        {title}
      </h3>
      <ul className="mt-4 flex flex-col gap-2.5 overflow-visible">
        {links.map((link) => (
          <li key={link.label} className="overflow-visible">
            <Link
              href={link.href}
              prefetch={false}
              className="cf-icon-popup inline-block rounded-md px-1.5 py-0.5 font-sans text-sm text-white/85 hover:text-white"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SocialButton({
  label,
  href,
  children,
}: {
  label: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      aria-label={label}
      className="cf-icon-popup inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/[0.07] text-white hover:border-white/30 hover:bg-white/15"
    >
      {children}
    </a>
  );
}

function TikTokGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
      <path d="M16.6 5.82A4.43 4.43 0 0 1 15.2 3h-3.12v12.4a2.42 2.42 0 1 1-1.72-2.32V9.85a5.54 5.54 0 1 0 4.8 5.5V9.4a7.5 7.5 0 0 0 4.33 1.37V7.66a4.45 4.45 0 0 1-2.89-1.84Z" />
    </svg>
  );
}

function InstagramGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="5"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="17.5" cy="6.5" r="1.1" fill="currentColor" />
    </svg>
  );
}

function FacebookGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
      <path d="M14 8.2h2.1V5.1H14c-2.5 0-4.1 1.6-4.1 4.2V11H7.8v3.1h2.1V21h3.2v-6.9h2.4l.5-3.1h-2.9V9.6c0-.8.3-1.4 1.4-1.4Z" />
    </svg>
  );
}
