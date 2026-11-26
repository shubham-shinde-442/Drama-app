// Shared test helpers: fake storages and a sample catalog.
export class MemStorage {
  constructor(init = {}) { this.m = new Map(Object.entries(init)); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
export class ThrowingStorage {
  getItem() { throw new Error("blocked"); }
  setItem() { throw new Error("quota"); }
  removeItem() { throw new Error("blocked"); }
}
export class WriteFailStorage extends MemStorage {
  setItem() { throw new Error("QuotaExceededError"); }
}
export const DAY = 24 * 3600 * 1000;
export const sampleCatalog = () => ({
  schema: 1,
  series: { id: "room-12", title: "ROOM 12", tagline: "t", genre: "Thriller", aiLabel: "AI-generated fictional series", freeEpisodes: 2 },
  episodes: [
    { n: 1, title: "One", video: "media/ep1.mp4", poster: "media/ep1.jpg", captions: "burned" },
    { n: 2, title: "Two", video: "media/ep2.mp4", poster: "media/ep2.jpg", captions: "media/ep2.vtt" },
    { n: 3, title: "Three", video: "media/ep3.mp4", captions: "burned" },
    { n: 4, title: "Coming soon" },
    { n: 5, title: "Five", video: "media/ep5.mp4", captions: "burned" },
  ],
});
