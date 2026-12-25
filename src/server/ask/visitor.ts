/**
 * Who a request counts for: its IP address. One connection has a whole block of IPv6 addresses (a /64) and can use a new one
 * each time, so there the block counts.
 */
export function visitorOf(ip: string | null): string {
  if (!ip) return "local";
  if (!ip.includes(":")) return ip;
  const [start, end] = ip.toLowerCase().split("::");
  const groups = start ? start.split(":") : [];
  // "::" stands for as many zeros as it takes to make eight groups.
  if (end !== undefined) {
    const last = end ? end.split(":") : [];
    groups.push(...Array<string>(Math.max(0, 8 - groups.length - last.length)).fill("0"), ...last);
  }
  const block = groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, ""));
  return `${block.join(":")}::/64`;
}
