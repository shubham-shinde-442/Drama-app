import type { ImageSourcePropType } from "react-native";

// Metro needs static require() paths, so catalog paths ("media/ep1.mp4") map to bundled files here.
// Adding an episode = add its files to assets/media, add a row here and in src/data/catalog.json.
/* eslint-disable @typescript-eslint/no-require-imports */
const FILES: Record<string, number> = {
  "media/ep1.mp4": require("../../assets/media/ep1.mp4"),
  "media/ep2.mp4": require("../../assets/media/ep2.mp4"),
  "media/ep3.mp4": require("../../assets/media/ep3.mp4"),
  "media/ep1.jpg": require("../../assets/media/ep1.jpg"),
  "media/ep2.jpg": require("../../assets/media/ep2.jpg"),
  "media/ep3.jpg": require("../../assets/media/ep3.jpg"),
  "media/ep1.vtt": require("../../assets/media/ep1.vtt"),
  "media/ep2.vtt": require("../../assets/media/ep2.vtt"),
  "media/ep3.vtt": require("../../assets/media/ep3.vtt"),
};
export const mediaModule = (path: string | undefined): number | null => (path && FILES[path] !== undefined ? FILES[path] : null);
export const posterSource = (path: string | undefined): ImageSourcePropType | null => mediaModule(path);
