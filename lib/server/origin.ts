// A reverse proxy must pass the original Host (including non-default port).
// Never accept an origin supplied through client-controlled forwarding headers.
export function workspaceOrigin(
  host: string | null,
  protocol: string,
  configured?: string,
) {
  if (!host) return null;
  const name = host.toLowerCase();
  if (/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(name))
    return protocol + "//" + name;
  if (!configured || configured !== "https://" + name) return null;
  try {
    return new URL(configured).origin === configured ? configured : null;
  } catch {
    return null;
  }
}
