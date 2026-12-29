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
import { getFirebaseApp, getFirebaseAuth } from "@/lib/firebase";
import {
  clearAuthSession,
  markAuthSessionPending,
  startAuthSession,
} from "@/lib/authSession";
import { markHasAccount } from "@/lib/authRedirect";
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

/** Chrome blocks redirect result storage when authDomain ≠ app origin (localhost). */
function redirectAuthWorksHere(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host !== "localhost" && host !== "127.0.0.1";
}

async function finishGoogleUser(user: {
  getIdToken: () => Promise<string>;
  getIdTokenResult: () => Promise<{ authTime: string }>;
  displayName: string | null;
  photoURL: string | null;
}) {
  try {
    const token = await user.getIdTokenResult();
    const authTimeMs = new Date(token.authTime).getTime();
    startAuthSession(Number.isFinite(authTimeMs) ? authTimeMs : Date.now());
  } catch {
    startAuthSession();
  }
  markHasAccount();
  const idToken = await user.getIdToken();
  void syncProfile(idToken, {
    displayName: user.displayName ?? undefined,
    photoURL: user.photoURL ?? undefined,
    provider: "google",
  }).catch(() => null);
  return idToken;
}

export async function loginWithEmail(email: string, password: string) {
  // Mark pending BEFORE Firebase resolves so AuthSessionSync doesn't
  // treat the new user as an expired overnight session and sign out.
  markAuthSessionPending();
  try {
    const cred = await signInWithEmailAndPassword(
      getFirebaseAuth(),
      email,
      password,
    );
    try {
      const token = await cred.user.getIdTokenResult();
      const authTimeMs = new Date(token.authTime).getTime();
      startAuthSession(Number.isFinite(authTimeMs) ? authTimeMs : Date.now());
    } catch {
      startAuthSession();
    }
    markHasAccount();
    const idToken = await cred.user.getIdToken();

    void syncProfile(idToken, { provider: "password" })
      .catch(() => fetchMe(idToken))
      .catch(() => null);

    return { user: cred.user, idToken, profile: null as UserProfile | null };
  } catch (error) {
    clearAuthSession();
    throw error;
  }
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
 * Prefer popup — required on localhost/Chrome (redirect silently returns null).
 * Redirect only on real deployed hosts when the popup is blocked.
 */
export async function loginWithGoogle(options?: {
  nextPath?: string;
}): Promise<GoogleLoginResult> {
  // Touch Firebase early so config/init errors surface before the popup.
  void getFirebaseApp();
  const provider = new GoogleAuthProvider();
  provider.addScope("email");
  provider.addScope("profile");
  provider.setCustomParameters({ prompt: "select_account" });
  const auth = getFirebaseAuth();
  rememberNextPath(options?.nextPath);
  markAuthSessionPending();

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

    if (code === "auth/popup-closed-by-user") {
      clearAuthSession();
      if (typeof window !== "undefined") {
        sessionStorage.removeItem(AUTH_GOOGLE_PENDING_KEY);
        sessionStorage.removeItem(AUTH_NEXT_KEY);
      }
      throw error;
    }

    const popupBlocked =
      code === "auth/popup-blocked" ||
      code === "auth/cancelled-popup-request";

    if (popupBlocked && redirectAuthWorksHere()) {
      if (typeof window !== "undefined") {
        sessionStorage.setItem(AUTH_GOOGLE_PENDING_KEY, "1");
      }
      await signInWithRedirect(auth, provider);
      return { redirected: true };
    }

    clearAuthSession();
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
        if (typeof window !== "undefined") {
          sessionStorage.removeItem(AUTH_GOOGLE_PENDING_KEY);
        }
        // Allow a later retry after a failed attempt.
        redirectCompletion = null;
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

      if (pending) {
        // Redirect completed without a session (Chrome 3P storage). Clear flag.
        sessionStorage.removeItem(AUTH_GOOGLE_PENDING_KEY);
      }

      return null;
    })();
  }

  return redirectCompletion;
}

export async function logout() {
  clearAuthSession();
  await signOut(getFirebaseAuth());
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
      return "Google sign-in was cancelled. Click Continue with Google again and finish in the popup.";
    case "auth/popup-blocked":
    case "auth/cancelled-popup-request":
      return "Your browser blocked the Google popup. Allow popups for localhost, then try again.";
    case "auth/unauthorized-domain":
      return "This site’s domain isn’t allowed in Firebase Auth. Open http://localhost:3000, or add your domain under Firebase Console → Authentication → Settings → Authorized domains.";
    case "auth/network-request-failed":
      return "Can’t reach Google/Firebase. Turn off VPN or ad-block for this tab, check your internet, then retry.";
    case "auth/operation-not-allowed":
      return "Google sign-in is disabled. Enable Google in Firebase Console → Authentication → Sign-in method.";
    case "auth/internal-error":
      return "Firebase had a temporary error. Wait a moment and try again.";
    case "auth/admin-restricted-operation":
      return "New sign-ups are restricted in Firebase. Enable account creation in Authentication settings.";
    default: {
      const message =
        error instanceof Error ? error.message : "Something went wrong.";
      if (/unauthorized.?domain/i.test(message)) {
        return "This site’s domain isn’t allowed in Firebase Auth. Use localhost:3000 or add the domain in Firebase Console → Authentication → Authorized domains.";
      }
      if (/network/i.test(message)) {
        return "Can’t reach Google/Firebase. Turn off VPN or ad-block for this tab, check your internet, then retry.";
      }
      return message;
    }
  }
}
