import { describe, expect, it } from "vitest";
import { parseObserverDecision } from "./pageObserver.js";

describe("pageObserver", () => {
  it("parses valid observer JSON", () => {
    const raw = `{"action":"click","selector":"button.submit","reasoning":"Submit form"}`;
    const decision = parseObserverDecision(raw);
    expect(decision).toEqual({
      action: "click",
      selector: "button.submit",
      reasoning: "Submit form",
    });
  });

  it("extracts JSON from surrounding text", () => {
    const raw = `Here is the action:\n{"action":"done","reasoning":"Form is ready"}\nDone.`;
    const decision = parseObserverDecision(raw);
    expect(decision?.action).toBe("done");
    expect(decision?.reasoning).toBe("Form is ready");
  });

  it("returns null for invalid JSON", () => {
    expect(parseObserverDecision("not json")).toBeNull();
    expect(parseObserverDecision('{"action":"click"}')).toBeNull();
  });
});
