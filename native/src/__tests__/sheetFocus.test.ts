import { scheduleSheetFocus, SHEET_FOCUS_DELAY_MS } from "../components/glass/sheetFocus";

describe("scheduleSheetFocus", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  test("focuses once, after the delay, when visible", () => {
    const f = jest.fn();
    scheduleSheetFocus(true, f);
    jest.advanceTimersByTime(SHEET_FOCUS_DELAY_MS - 1); expect(f).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1); expect(f).toHaveBeenCalledTimes(1);
  });
  test("does nothing when not visible", () => {
    const f = jest.fn();
    scheduleSheetFocus(false, f); jest.runAllTimers(); expect(f).not.toHaveBeenCalled();
  });
  test("cancel prevents the focus (sheet closed early)", () => {
    const f = jest.fn();
    scheduleSheetFocus(true, f)(); jest.runAllTimers(); expect(f).not.toHaveBeenCalled();
  });
  test("a throwing focus call never escapes", () => {
    scheduleSheetFocus(true, () => { throw new Error("x"); });
    expect(() => jest.runAllTimers()).not.toThrow();
  });
});
