// Is an IP address on the public internet? For server code that opens addresses somebody else chose
// (api/src/lib/safe-fetch.js, browser/browser.js). The server sits inside a private network: an
// address may never lead there. Node only.
import dns from 'node:dns';
import net from 'node:net';

const blocked4 = new net.BlockList();
for (const [address, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked4.addSubnet(address, bits, 'ipv4');

// IPv6: only global unicast, without the ranges that wrap an IPv4 address or are reserved
const public6 = new net.BlockList();
public6.addSubnet('2000::', 3, 'ipv6');
const blocked6 = new net.BlockList();
for (const [address, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) blocked6.addSubnet(address, bits, 'ipv6');

export function isPublicAddress(address) {
  const family = net.isIP(address);
  if (family === 4) return !blocked4.check(address, 'ipv4');
  if (family === 6) return public6.check(address, 'ipv6') && !blocked6.check(address, 'ipv6');
  return false;
}

/** dns.lookup that fails (with what refuse() makes) unless every address is public; the connection goes to what it returns. */
export const lookupPublic = (refuse) => (host, options, done) => {
  dns.lookup(host, { ...options, all: true }, (err, addresses) => {
    if (err) return done(err);
    if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) return done(refuse());
    if (options.all) return done(null, addresses);
    done(null, addresses[0].address, addresses[0].family);
  });
};
