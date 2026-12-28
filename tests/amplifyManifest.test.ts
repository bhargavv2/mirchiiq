import { describe, expect, it } from "vitest";
import { splitOversizedArtifactRoutes } from "../scripts/amplify-build.mjs";

describe("Amplify Gen 3 routing manifest artifact chunking", () => {
  it("splits oversized prerenderArtifactDenyRoutes under edge pattern length limit without changing matching", () => {
    const pages = [
      "dashboard",
      "demo",
      "drying",
      "evidence",
      "facilities",
      "harvest",
      "help",
      "index",
      "login",
      "market",
      "notifications",
      "operator",
      "passports",
      "privacy",
      "security",
      "sell-or-store",
      "settings"
    ];

    const fragments: string[] = [];
    for (const p of pages) {
      fragments.push(`${p}\\.html`);
      fragments.push(`${p}\\.rsc\\.html`);
      fragments.push(`${p}\\.segments/_tree\\.segment\\.rsc\\.html`);
      fragments.push(`${p}\\.segments/${p}/__PAGE__\\.segment\\.rsc\\.html`);
    }

    const oversizedRoute = {
      source: `^/(?:${fragments.join("|")})/?$`,
      target: { kind: "compute", computeName: "default" }
    };
    expect(oversizedRoute.source.length).toBeGreaterThan(2000);

    const normalRoute = {
      source: "^(?:/dashboard)(?:/$)?$",
      target: { kind: "rewrite", targetUri: "/dashboard.html" }
    };

    const split = splitOversizedArtifactRoutes([normalRoute, oversizedRoute], 512);
    expect(split.length).toBeGreaterThan(2);
    for (const r of split) {
      expect(r.source.length).toBeLessThanOrEqual(512);
    }

    // Verify all artifact paths match at least one split compute route
    const computeRegexes = split
      .filter((r) => r.target.kind === "compute")
      .map((r) => new RegExp(r.source));

    for (const p of pages) {
      expect(computeRegexes.some((rx) => rx.test(`/${p}.html`))).toBe(true);
      expect(computeRegexes.some((rx) => rx.test(`/${p}.rsc.html`))).toBe(true);
      expect(
        computeRegexes.some((rx) => rx.test(`/${p}.segments/${p}/__PAGE__.segment.rsc.html`))
      ).toBe(true);
      expect(computeRegexes.some((rx) => rx.test(`/${p}`))).toBe(false);
    }
  });
});
