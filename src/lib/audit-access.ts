type RequestHeaders = Pick<Headers, "get">;

function isLocal(headers: RequestHeaders) {
  return (
    !process.env.VERCEL &&
    /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(headers.get("host") ?? "")
  );
}

// Require a password for hosted requests, including server actions and direct API calls.
export function canAudit(headers: RequestHeaders) {
  if (isLocal(headers)) return true;
  const password = process.env.DEMO_PIN;
  if (!password) return false;
  const expected = "Basic " + btoa("witness:" + password);
  const supplied = headers.get("authorization") ?? "";
  if (expected.length !== supplied.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++)
    difference |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
  return difference === 0;
}
export function validAuditPost(headers: RequestHeaders) {
  const origin = headers.get("origin");
  const host = headers.get("host");
  return (
    !!host &&
    canAudit(headers) &&
    headers.get("content-type") === "application/json" &&
    (origin === "https://" + host ||
      (isLocal(headers) && origin === "http://" + host))
  );
}
