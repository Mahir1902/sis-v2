import { describe, expect, it } from "vitest";
import { assertLocalDeployment } from "./guard.mjs";

/**
 * Intent (screenshot harness brief): "refuse to start unless the deployment
 * is local" — the harness must never run against a cloud deployment.
 */
describe("assertLocalDeployment", () => {
  it("returns the backend URL for an anonymous deployment on 127.0.0.1", () => {
    expect(
      assertLocalDeployment({
        CONVEX_DEPLOYMENT: "anonymous:anonymous-agent",
        NEXT_PUBLIC_CONVEX_URL: "http://127.0.0.1:3210",
      }),
    ).toBe("http://127.0.0.1:3210");
  });

  it.each([
    [
      "a cloud dev deployment",
      {
        CONVEX_DEPLOYMENT: "dev:tidy-otter-123",
        NEXT_PUBLIC_CONVEX_URL: "https://tidy-otter-123.convex.cloud",
      },
    ],
    [
      "a cloud URL behind an anonymous name",
      {
        CONVEX_DEPLOYMENT: "anonymous:anonymous-agent",
        NEXT_PUBLIC_CONVEX_URL: "https://tidy-otter-123.convex.cloud",
      },
    ],
    [
      "a local deployment linked to a cloud project",
      {
        CONVEX_DEPLOYMENT: "local:local-team-project",
        NEXT_PUBLIC_CONVEX_URL: "http://127.0.0.1:3210",
      },
    ],
    ["an empty env file", {}],
  ])("refuses %s", (_label, env) => {
    expect(() => assertLocalDeployment(env)).toThrow(/Refusing to continue/);
  });
});
