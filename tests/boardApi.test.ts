import { describe, expect, it, vi } from "vitest";

vi.mock("../app/lib/authApi", () => ({
  getAuthApiBaseUrl: vi.fn(() => "http://127.0.0.1:65530/api"),
  tryRefreshWithStoredRefresh: vi.fn(async () => null),
}));

import { putRemoteBoard } from "../app/lib/boardApi";
import { EMPTY_QUICK_BOARD_PAYLOAD } from "../lib/quickBoardStore";

describe("putRemoteBoard", () => {
  it("sends X-Board-Base-Updated-At when baseUpdatedAt is set", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true, updatedAt: "2026-04-24T10:00:00.000Z" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await putRemoteBoard("access-token", EMPTY_QUICK_BOARD_PAYLOAD, {
      baseUpdatedAt: "2026-04-24T09:00:00.000Z",
    });

    expect(result.kind).toBe("ok");
    if (result.kind === "ok") {
      expect(result.updatedAt).toBe("2026-04-24T10:00:00.000Z");
    }
    expect(fetchSpy).toHaveBeenCalled();
    const init = fetchSpy.mock.calls[0]?.[1] as RequestInit | undefined;
    const headers = init?.headers as Record<string, string>;
    expect(headers["X-Board-Base-Updated-At"]).toBe("2026-04-24T09:00:00.000Z");
  });
});
