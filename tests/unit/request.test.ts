import { describe, expect, it } from "vitest";
import { ipFrom } from "@/lib/server/request";

const ip = (v: string) => ipFrom(new Headers({ "x-forwarded-for": v }));

describe("client address for rate limits", () => {
  it("keeps IPv4 whole and takes the first entry", () => {
    expect(ip("203.0.113.7, 10.0.0.1")).toBe("203.0.113.7");
    expect(ip("::ffff:203.0.113.7")).toBe("::ffff:203.0.113.7");
    expect(ipFrom(new Headers())).toBe("unknown");
  });
  it("treats one IPv6 /64 network as one client, however it is written", () => {
    expect(ip("2001:db8:1:2:aaaa::1")).toBe(ip("2001:0DB8:0001:0002:ffff:1:2:3"));
    expect(ip("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(ip("2001:db8:1:3::1")).not.toBe(ip("2001:db8:1:2::1"));
  });
});
