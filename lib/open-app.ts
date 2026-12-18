/**
 * Opens the owner app after logging in, with a full page load. The browser keeps pages it has seen, and from before
 * the login those are "go to log in", or worse, the pages of another person who used this phone.
 */
export function openApp() {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the full load is the point
  window.location.assign("/dashboard");
}
