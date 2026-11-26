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

beforeEach(() => { mockMem.clear(); mockFail = false; });
const flush = () => new Promise((r) => setTimeout(r, 0));

test("a rejected AsyncStorage write reaches the store: non-persistent + the save-failed notice (NS-8)", async () => {
  const errs: unknown[] = [];
  const storage = await openStorage((e) => errs.push(e));
  const store = createStore({ getStorage: () => storage, now: () => 1_700_000_000_000 });
  expect(store.isPersistent()).toBe(true);
  mockFail = true;
  store.update((s) => ({ ...s, last: 2 }));
  await flush();
  expect(errs.length).toBe(1);
  store.markWriteFailed();
  expect(store.isPersistent()).toBe(false);
  expect(store.takeStorageNotice()).toBe(true);
  expect(store.takeStorageNotice()).toBe(false);
});
test("a good write persists", async () => {
  const storage = await openStorage();
  storage.setItem("r12:v1", "{}"); await flush();
  expect(mockMem.get("r12:v1")).toBe("{}");
});
