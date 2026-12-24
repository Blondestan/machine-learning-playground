import { expect, it } from 'vitest';
import { codeFor, networkOf } from '../../worker/visitor';

it.each([
  ['192.0.2.1', '192.0.2.1'],
  ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2'],
  ['2001:0DB8:0001:0002::9', '2001:db8:1:2'],
  ['2001:db8::1', '2001:db8:0:0'],
  ['::1', '0:0:0:0'],
  ['', ''],
])('puts %s in the network %s', (address, network) => expect(networkOf(address)).toBe(network));

it('makes a new code for every secret, without the address in it', async () => {
  const code = await codeFor('192.0.2.1', 'monday');
  expect(code).toMatch(/^[0-9a-f]{64}$/);
  expect(await codeFor('192.0.2.1', 'monday')).toBe(code);
  expect(await codeFor('192.0.2.1', 'tuesday')).not.toBe(code);
});
