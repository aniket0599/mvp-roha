import "server-only";

/**
 * Email sign-in links: off for the pilot (Google only). On only where Google can't
 * run, the local stack and CI. Read per request, fails closed: only "on" enables it.
 */
export function emailSignInEnabled(): boolean {
  return process.env.EMAIL_SIGNIN === "on";
}
