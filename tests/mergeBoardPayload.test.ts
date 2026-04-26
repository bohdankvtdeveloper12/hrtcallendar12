import { describe, expect, it } from "vitest";
import {
  EMPTY_QUICK_BOARD_PAYLOAD,
  mergeBoardPayloadPreferLocal,
  type QuickBoardPayload,
} from "../lib/quickBoardStore";

describe("mergeBoardPayloadPreferLocal", () => {
  it("prefers local node fields when ids collide", () => {
    const remote: QuickBoardPayload = {
      ...EMPTY_QUICK_BOARD_PAYLOAD,
      nodesByDate: {
        "2026-04-24": [{ id: "a", x: 1, y: 1, caption: "remote" }],
      },
    };
    const local: QuickBoardPayload = {
      ...EMPTY_QUICK_BOARD_PAYLOAD,
      nodesByDate: {
        "2026-04-24": [{ id: "a", x: 99, y: 2, caption: "local" }],
      },
    };
    const out = mergeBoardPayloadPreferLocal(remote, local);
    expect(out.nodesByDate["2026-04-24"]?.[0]?.x).toBe(99);
    expect(out.nodesByDate["2026-04-24"]?.[0]?.caption).toBe("local");
  });

  it("honors cleared day: empty local list wins over remote nodes", () => {
    const remote: QuickBoardPayload = {
      ...EMPTY_QUICK_BOARD_PAYLOAD,
      nodesByDate: {
        "2026-04-24": [{ id: "a", x: 0, y: 0 }],
      },
    };
    const local: QuickBoardPayload = {
      ...EMPTY_QUICK_BOARD_PAYLOAD,
      nodesByDate: {
        "2026-04-24": [],
      },
    };
    const out = mergeBoardPayloadPreferLocal(remote, local);
    expect(out.nodesByDate["2026-04-24"]).toEqual([]);
  });
});
