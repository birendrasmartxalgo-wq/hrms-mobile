let seq = 0;

function nextId(): string {
  seq = (seq + 1) % 10000;
  return String(seq).padStart(4, '0');
}

function truncate(value: unknown, max = 500): string {
  if (value === null || value === undefined) return '';
  if (value instanceof FormData) return '[FormData]';
  const str = typeof value === 'string' ? value : JSON.stringify(value);
  if (str.length <= max) return str;
  return str.slice(0, max) + `… (${str.length} chars)`;
}

function statusTag(status: number): string {
  if (status === 0) return '⛔ NETWORK';
  if (status < 300) return `✅ ${status}`;
  if (status < 500) return `⚠️ ${status}`;
  return `❌ ${status}`;
}

export function logRequest(
  id: string,
  method: string,
  url: string,
  body: unknown,
): void {
  if (!__DEV__) return;
  const bodyStr = body ? `  body: ${truncate(body)}` : '';
  console.log(`→ [${id}] ${method} ${url}${bodyStr}`);
}

export function logResponse(
  id: string,
  method: string,
  url: string,
  status: number,
  body: unknown,
  durationMs: number,
): void {
  if (!__DEV__) return;
  const tag = statusTag(status);
  const ms = `${Math.round(durationMs)}ms`;
  const bodyStr = truncate(body, 800);
  console.log(`← [${id}] ${tag} ${method} ${url} (${ms})  ${bodyStr}`);
}

export { nextId };
