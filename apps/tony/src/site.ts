// Where this app's site lives: the root domain every app is a subdomain of.
// `mono dev` sets VITE_SITE_URL to the local one; builds leave it unset.
export const SITE_URL = import.meta.env.VITE_SITE_URL ?? "https://ryanzrau.dev";

/** Cookies set on this domain are shared by every app on the site. */
export const COOKIE_DOMAIN = `.${new URL(SITE_URL).hostname}`;
