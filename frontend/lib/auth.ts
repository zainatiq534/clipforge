import {
  EmailAuthProvider,
  GoogleAuthProvider,
  getRedirectResult,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import { setAuthSessionCookie } from "@/lib/authSession";
import { fetchMe, syncProfile, type UserProfile } from "@/lib/api";

const AUTH_NEXT_KEY = "clipforge_auth_next";
const AUTH_GOOGLE_PENDING_KEY = "clipforge_google_pending";

function authErrorCode(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }
  return null;
}

function rememberNextPath(nextPath?: string) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(
    AUTH_NEXT_KEY,
    nextPath && nextPath.startsWith("/") ? nextPath : "/dashboard",
  );
}

function takeNextPath(): string {
  if (typeof window === "undefined") return "/dashboard";
  const stored = sessionStorage.getItem(AUTH_NEXT_KEY);
  sessionStorage.removeItem(AUTH_NEXT_KEY);
  sessionStorage.removeItem(AUTH_GOOGLE_PENDING_KEY);
  return stored?.startsWith("/") ? stored : "/dashboard";
}

async function finishGoogleUser(user: {
  getIdToken: () => Promise<string>;
  displayName: string | null;
  photoURL: string | null;
}) {
  setAuthSessionCookie(true);
  const idToken = await user.getIdToken();
  void syncProfile(idToken, {
    displayName: user.displayName ?? undefined,
    photoURL: user.photoURL ?? undefined,
    provider: "google",
  }).catch(() => null);
  return idToken;
}

export async function loginWithEmail(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(
    getFirebaseAuth(),
    email,
    password,
  );
  setAuthSessionCookie(true);
  const idToken = await cred.user.getIdToken();

  void syncProfile(idToken, { provider: "password" })
    .catch(() => fetchMe(idToken))
    .catch(() => null);

  return { user: cred.user, idToken, profile: null as UserProfile | null };
}

export type GoogleLoginResult =
  | {
      redirected: false;
      user: Awaited<ReturnType<typeof signInWithPopup>>["user"];
      idToken: string;
      profile: UserProfile | null;
    }
  | { redirected: true };

/**
 * Prefer popup (with in-app blur overlay). If the browser blocks popups,
 * fall back to redirect.
 */
export async function loginWithGoogle(options?: {
  nextPath?: string;
}): Promise<GoogleLoginResult> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const auth = getFirebaseAuth();
  rememberNextPath(options?.nextPath);

  try {
    const cred = await signInWithPopup(auth, provider);
    const idToken = await finishGoogleUser(cred.user);
    sessionStorage.removeItem(AUTH_GOOGLE_PENDING_KEY);
    sessionStorage.removeItem(AUTH_NEXT_KEY);
    return {
      redirected: false,
      user: cred.user,
      idToken,
      profile: null,
    };
  } catch (error) {
    const code = authErrorCode(error);
    if (
      code === "auth/popup-blocked" ||
      code === "auth/cancelled-popup-request"
    ) {
      if (typeof window !== "undefined") {
        sessionStorage.setItem(AUTH_GOOGLE_PENDING_KEY, "1");
      }
      await signInWithRedirect(auth, provider);
      return { redirected: true };
    }
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(AUTH_GOOGLE_PENDING_KEY);
      sessionStorage.removeItem(AUTH_NEXT_KEY);
    }
    throw error;
  }
}

/** Shared once — prevents React Strict Mode double-mount from dropping the result. */
let redirectCompletion:
  | Promise<{ nextPath: string } | null>
  | null = null;

/** Finish Google redirect (or recover if result was already applied). */
export async function completeGoogleRedirect(): Promise<{
  nextPath: string;
} | null> {
  if (!redirectCompletion) {
    redirectCompletion = (async () => {
      const auth = getFirebaseAuth();
      await auth.authStateReady();

      try {
        const result = await getRedirectResult(auth);
        if (result?.user) {
          await finishGoogleUser(result.user);
          return { nextPath: takeNextPath() };
        }
      } catch (error) {
        // Surface real redirect errors; clear pending flag
        if (typeof window !== "undefined") {
          sessionStorage.removeItem(AUTH_GOOGLE_PENDING_KEY);
        }
        throw error;
      }

      // Fallback: redirect signed the user in, but getRedirectResult was empty
      // (common with Strict Mode / storage quirks).
      const pending =
        typeof window !== "undefined" &&
        sessionStorage.getItem(AUTH_GOOGLE_PENDING_KEY) === "1";
      if (pending && auth.currentUser) {
        await finishGoogleUser(auth.currentUser);
        return { nextPath: takeNextPath() };
      }

      return null;
    })();
  }

  return redirectCompletion;
}

export async function logout() {
  await signOut(getFirebaseAuth());
  setAuthSessionCookie(false);
}

export async function sendResetPasswordEmail(email: string) {
  await sendPasswordResetEmail(getFirebaseAuth(), email);
}

export async function changeAccountPassword(input: {
  currentPassword: string;
  newPassword: string;
}) {
  const user = getFirebaseAuth().currentUser;
  if (!user?.email) {
    throw new Error("You must be signed in to change your password.");
  }
  const credential = EmailAuthProvider.credential(
    user.email,
    input.currentPassword,
  );
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, input.newPassword);
}

export function firebaseAuthErrorMessage(error: unknown): string {
  const code = authErrorCode(error);

  switch (code) {
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect email or password.";
    case "auth/weak-password":
      return "Password must be at least 8 characters with 1 uppercase letter and 1 special character.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/requires-recent-login":
      return "Please sign in again, then retry changing your password.";
    case "auth/too-many-requests":
      return "Too many attempts. Try again later.";
    case "auth/popup-closed-by-user":
      return "Google sign-in was cancelled.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google sign-in popup. Allow popups for this site and try again.";
    case "auth/unauthorized-domain":
      return "This site’s domain isn’t allowed in Firebase Auth. Open http://localhost:3000, or add your LAN IP under Firebase Console → Authentication → Settings → Authorized domains.";
    case "auth/network-request-failed":
      return "Can’t reach Firebase (network). Check your internet/VPN/firewall, then retry.";
    case "auth/operation-not-allowed":
      return "This sign-in method is disabled. Enable Email/Password (and Google if needed) in Firebase Console → Authentication → Sign-in method.";
    case "auth/internal-error":
      return "Firebase had a temporary error. Wait a moment and try again.";
    default: {
      const message =
        error instanceof Error ? error.message : "Something went wrong.";
      if (/unauthorized.?domain/i.test(message)) {
        return "This site’s domain isn’t allowed in Firebase Auth. Use localhost:3000 or add the domain in Firebase Console → Authentication → Authorized domains.";
      }
      if (/network/i.test(message)) {
        return "Can’t reach Firebase (network). Check your internet/VPN/firewall, then retry.";
      }
      return message;
    }
  }
}
