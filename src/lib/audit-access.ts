type RequestHeaders = Pick<Headers, "get">;

function isLocal(headers: RequestHeaders) {
  return (
    !process.env.VERCEL &&
    /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(headers.get("host") ?? "")
  );
}

export function canAudit() {
  return true;
}

// Enforce same-origin JSON writes without gating audits behind a login prompt.
export function validAuditPost(headers: RequestHeaders) {
  const origin = headers.get("origin");
  const host = headers.get("host");
  return (
    !!host &&
    headers.get("content-type") === "application/json" &&
    (origin === "https://" + host ||
      (isLocal(headers) && origin === "http://" + host))
  );
}
