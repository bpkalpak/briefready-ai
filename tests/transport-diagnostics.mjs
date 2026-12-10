// Output only recognized identifiers. Provider messages, addresses and headers stay private.
const codes = new Set([
  'ENOTFOUND','EAI_AGAIN','EAI_FAIL','EACCES','EPERM','ECONNREFUSED','ECONNRESET',
  'ETIMEDOUT','ENETUNREACH','EHOSTUNREACH','EADDRNOTAVAIL','EPIPE','ENETDOWN',
  'UND_ERR_CONNECT_TIMEOUT','UND_ERR_HEADERS_TIMEOUT','UND_ERR_BODY_TIMEOUT','UND_ERR_SOCKET',
  'UND_ERR_ABORTED','UND_ERR_PRX_TLS','UND_ERR_PROXY','ERR_PROXY_CONNECTION_FAILED',
  'ABORT_ERR','CERT_HAS_EXPIRED','CERT_NOT_YET_VALID','ERR_TLS_CERT_ALTNAME_INVALID',
  'DEPTH_ZERO_SELF_SIGNED_CERT','SELF_SIGNED_CERT_IN_CHAIN','UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY','ERR_SSL_WRONG_VERSION_NUMBER','ERR_TLS_HANDSHAKE_TIMEOUT',
]);

export function classifyTransportError(error) {
  const pending = [error];
  const seen = new Set();
  const found = new Set();
  while (pending.length && seen.size < 32) {
    const item = pending.shift();
    if (!item || typeof item !== 'object' || seen.has(item)) continue;
    seen.add(item);
    if (codes.has(item.code)) found.add(item.code);
    if (item.name === 'TimeoutError' || item.name === 'AbortError') found.add(item.name);
    if (item.cause) pending.push(item.cause);
    if (Array.isArray(item.errors)) pending.push(...item.errors.slice(0, 16));
  }
  return found.size ? [...found].join(',') : 'unclassified';
}
