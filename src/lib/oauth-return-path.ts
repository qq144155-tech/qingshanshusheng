export function oauthReturnPath(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(value)) return '/';
  const origin = 'https://app.invalid';
  try { const target = new URL(value, origin); return target.origin === origin && !target.pathname.startsWith('//') ? target.pathname + target.search + target.hash : '/'; } catch { return '/'; }
}
