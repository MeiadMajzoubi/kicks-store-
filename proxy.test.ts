// @vitest-environment node
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "./proxy";

const visit = (cookie?: string) =>
  proxy(new NextRequest("https://shop.test/account", cookie ? { headers: { cookie } } : undefined));

describe("proxy", () => {
  it("sends a visitor without a sign-in cookie to /sign-in", () => {
    expect(visit().headers.get("location")).toBe("https://shop.test/sign-in");
    expect(visit("theme=dark").headers.get("location")).toBe("https://shop.test/sign-in");
  });

  it("lets a visitor with a sign-in cookie through, on http and on https", () => {
    expect(visit("better-auth.session_token=abc").headers.get("location")).toBeNull();
    expect(visit("__Secure-better-auth.session_token=abc").headers.get("location")).toBeNull();
  });

  it("guards the account pages and nothing else", () => {
    const guards = (url: string) => unstable_doesMiddlewareMatch({ config, url });
    expect(["/account", "/account/orders"].map(guards)).toEqual([true, true]);
    expect(["/", "/men", "/sign-in", "/sign-in/password", "/api/auth/get-session"].map(guards)).toEqual(Array(5).fill(false));
  });

  it("ignores links Next.js loads early, which would otherwise repeat forever after signing out", () => {
    const headers = { "next-router-prefetch": "1" };
    expect(unstable_doesMiddlewareMatch({ config, url: "/account", headers })).toBe(false);
  });
});
