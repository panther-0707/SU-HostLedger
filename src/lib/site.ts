/** Deployment settings read from the environment. */
export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export const site = {
  name: "HostLedger",
  /** Shown on the privacy and terms pages. Set CONTACT_EMAIL on the server. */
  get contactEmail(): string | null {
    return process.env.CONTACT_EMAIL || null;
  },
  /** Your company name once registered, e.g. "HostLedger Ltd". Until then it's you as an individual. */
  get legalEntity(): string | null {
    return process.env.LEGAL_ENTITY || null;
  },
};
