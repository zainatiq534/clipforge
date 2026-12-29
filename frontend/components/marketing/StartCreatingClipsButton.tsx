"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { GradientButton, type ButtonSize } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import {
  DASHBOARD_UPLOAD_PATH,
  marketingAuthHref,
  marketingAuthHrefSSR,
} from "@/lib/authRedirect";
import { hasLiveAuthSession } from "@/lib/authSession";
import { getFirebaseAuth } from "@/lib/firebase";
import { cn } from "@/lib/cn";

function resolveAuthHref() {
  const signedIn =
    Boolean(getFirebaseAuth().currentUser) && hasLiveAuthSession();
  return signedIn
    ? DASHBOARD_UPLOAD_PATH
    : marketingAuthHref(DASHBOARD_UPLOAD_PATH);
}

export function useMarketingAuthHref() {
  // Same href on server + first client paint; upgrade after mount.
  const [href, setHref] = useState(() =>
    marketingAuthHrefSSR(DASHBOARD_UPLOAD_PATH),
  );
  useEffect(() => {
    setHref(resolveAuthHref());
  }, []);
  return href;
}

type StartCreatingClipsButtonProps = {
  className?: string;
  size?: ButtonSize;
  /** Use the purple gradient GradientButton (default) or a plain link with custom styles. */
  variant?: "gradient" | "link";
  style?: React.CSSProperties;
  children?: ReactNode;
};

/** New → signup, returning → login, signed-in → upload. */
export function StartCreatingClipsButton({
  className,
  size = "lg",
  variant = "gradient",
  style,
  children = "Start Creating Clips",
}: StartCreatingClipsButtonProps) {
  const href = useMarketingAuthHref();

  if (variant === "link") {
    return (
      <a href={href} className={cn(className)} style={style}>
        {children}
        <Icon
          icon={ArrowRight}
          size="md"
          strokeWidth={2.25}
          className="text-white"
        />
      </a>
    );
  }

  return (
    <GradientButton
      size={size}
      href={href}
      rightIcon={<Icon icon={ArrowRight} size="md" />}
      className={className}
    >
      {children}
    </GradientButton>
  );
}
