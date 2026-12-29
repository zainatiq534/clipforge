"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { UploadFilesPill } from "@/components/home/UploadFilesPill";
import { GradientButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import {
  DASHBOARD_UPLOAD_PATH,
  marketingAuthHref,
  marketingAuthHrefSSR,
} from "@/lib/authRedirect";
import { hasLiveAuthSession } from "@/lib/authSession";
import { getFirebaseAuth } from "@/lib/firebase";

/**
 * Hero CTAs: new visitors → signup, returning → login, signed-in → upload.
 */
export function HeroAuthCtas() {
  // SSR-safe default; localStorage / Firebase only after mount.
  const [href, setHref] = useState(() =>
    marketingAuthHrefSSR(DASHBOARD_UPLOAD_PATH),
  );

  useEffect(() => {
    const signedIn =
      Boolean(getFirebaseAuth().currentUser) && hasLiveAuthSession();
    setHref(
      signedIn
        ? DASHBOARD_UPLOAD_PATH
        : marketingAuthHref(DASHBOARD_UPLOAD_PATH),
    );
  }, []);

  return (
    <div className="mt-7 flex w-full max-w-md flex-col items-stretch justify-center gap-3 sm:mt-8 sm:max-w-none sm:w-auto sm:flex-row sm:items-center sm:gap-4">
      <GradientButton
        size="lg"
        href={href}
        leftIcon={<Icon icon={Sparkles} size="md" />}
        rightIcon={<Icon icon={ArrowRight} size="md" />}
        className="w-full justify-center sm:w-auto"
      >
        Start Creating Clips
      </GradientButton>
      <UploadFilesPill className="w-full sm:w-auto" href={href} />
    </div>
  );
}
