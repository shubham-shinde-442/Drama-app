const mockMem = new Map<string, string>();
let mockFail = false;
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    multiGet: jest.fn(async (keys: string[]) => keys.map((k) => [k, mockMem.has(k) ? mockMem.get(k)! : null])),
    setItem: jest.fn(async (k: string, v: string) => { if (mockFail) throw new Error("disk full"); mockMem.set(k, v); }),
    removeItem: jest.fn(async (k: string) => { mockMem.delete(k); }),
  },
}));
import { openStorage } from "../services/persist";
import { createStore } from "../core/store";
import { DEVICE_KEY, STATE_KEY_V1, LEGACY_SERIES_ID as SID, seriesView } from "../core/device";
import { recordPlayed } from "../core/deviceActions";
import AsyncStorage from "@react-native-async-storage/async-storage";

beforeEach(() => { mockMem.clear(); mockFail = false; });
const flush = () => new Promise((r) => setTimeout(r, 0));

test("a rejected AsyncStorage write reaches the store: non-persistent + the save-failed notice (NS-8)", async () => {
  const errs: unknown[] = [];
  const storage = await openStorage((e) => errs.push(e));
  const store = createStore({ getStorage: () => storage, now: () => 1_700_000_000_000 });
  expect(store.isPersistent()).toBe(true);
  mockFail = true;
  store.update((s) => recordPlayed(s, SID, 2, 10, 60, 1_700_000_000_000));
  await flush();
  expect(errs.length).toBe(1);
  store.markWriteFailed();
  expect(store.isPersistent()).toBe(false);
  expect(store.takeStorageNotice()).toBe(true);
  expect(store.takeStorageNotice()).toBe(false);
});
test("a good write persists", async () => {
  const storage = await openStorage();
  storage.setItem(DEVICE_KEY, "{}"); await flush();
  expect(mockMem.get(DEVICE_KEY)).toBe("{}");
});
test("preloads exactly r12:v2, r12:v1 and the old keys", async () => {
  mockMem.set(DEVICE_KEY, JSON.stringify({ v: 2, series: { [SID]: { last: 4 } } }));
  const storage = await openStorage();
  expect((AsyncStorage.multiGet as jest.Mock).mock.calls.at(-1)[0]).toEqual(["r12:v2", "r12:v1", "r12_unlocked", "r12_progress", "r12_last"]);
  const store = createStore({ getStorage: () => storage, now: () => 1_700_000_000_000 });
  expect(seriesView(store.get(), SID).last).toBe(4);
});
test("v1 migrates once through the async adapter: v2 written, v1 removed on disk", async () => {
  mockMem.set(STATE_KEY_V1, JSON.stringify({ v: 1, last: 2, progress: { 2: 30 }, likes: [1], myList: true }));
  const store = createStore({ getStorage: await openStorage(), now: () => 1_700_000_000_000 });
  await flush();
  expect(seriesView(store.get(), SID)).toMatchObject({ last: 2, progress: { 2: 30 }, likes: [1], myList: true });
  expect(mockMem.has(STATE_KEY_V1)).toBe(false);
  expect(JSON.parse(mockMem.get(DEVICE_KEY)!).series[SID].last).toBe(2);
  const again = createStore({ getStorage: await openStorage(), now: () => 1_700_000_000_000 });
  expect(seriesView(again.get(), SID).last).toBe(2);
});
test("a rejected write wired as in AppContext still flips persistent and raises the notice", async () => {
  let storeRef: ReturnType<typeof createStore> | null = null;
  const storage = await openStorage(() => storeRef?.markWriteFailed());
  const store = createStore({ getStorage: () => storage, now: () => 1_700_000_000_000 });
  storeRef = store;
  mockFail = true;
  store.update((s) => recordPlayed(s, SID, 1, 10, 60, 1_700_000_000_000));
  expect(store.isPersistent()).toBe(true); // the sync adapter accepted it; the rejection arrives later
  await flush();
  expect(store.isPersistent()).toBe(false);
  expect(seriesView(store.get(), SID).last).toBe(1);
  expect(store.takeStorageNotice()).toBe(true);
});
