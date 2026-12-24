const IPV6_PARTS = 8;
/** One home or phone usually gets a whole /64 network, which is the first four parts. */
const NETWORK_PARTS = 4;

/** The network a request comes from. All IPv6 addresses of one connection count as the same. */
export function networkOf(address: string): string {
  if (!address.includes(':')) return address;
  const [head = '', tail] = address.toLowerCase().split('::');
  const parts = head === '' ? [] : head.split(':');
  if (tail !== undefined) {
    const ending = tail === '' ? [] : tail.split(':');
    while (parts.length + ending.length < IPV6_PARTS) parts.push('0');
    parts.push(...ending);
  }
  return parts
    .slice(0, NETWORK_PARTS)
    .map((part) => part.replace(/^0+(?=.)/, ''))
    .join(':');
}

/** A one-way code for counting. It cannot be linked to other days, because every day has a new secret. */
export async function codeFor(network: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(network));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
