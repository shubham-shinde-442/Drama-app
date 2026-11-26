import React from "react";
import { View } from "react-native";
import { useApp } from "../state/AppContext";
import { episodeRows } from "../core/episodes";
import { formatTime } from "../core/time";
import { t } from "../data/copy";
import { GlassCard, GlassListRow, GlassSheet, GlassText, space } from "../components/glass";

/** All episodes as a glass sheet. Switching / paywall / soon are decided by the caller (Root.openEpisode) so the paywall path is shared. */
export function EpisodesSheet({ visible, currentN, onClose, onPick }: { visible: boolean; currentN: number; onClose: () => void; onPick: (n: number) => void }) {
  const { catalog, state, now } = useApp();
  const rows = episodeRows(catalog, state, now(), currentN);
  return (
    <GlassSheet visible={visible} onClose={onClose} title={t("episodes_title")} maxHeightRatio={0.8}>
      <View testID="episodes-sheet" style={{ paddingBottom: space[2], gap: space[3] }}>
        <GlassCard tint="dark" blur={false} padding={space[1]}>
          {rows.map((r) => {
            const dur = r.durationSec ? formatTime(r.durationSec) : undefined;
            const sub = [r.current ? t("episodes_now_playing") : undefined, dur].filter(Boolean).join(" · ") || undefined;
            return (
              <View key={r.n} testID={`ep-row-${r.n}`}>
                <GlassListRow
                  icon={r.current ? "play" : r.tag === "locked" ? "lock" : r.tag === "soon" ? "clock" : undefined}
                  title={t("ep_label_title", { n: r.n, title: r.title })}
                  subtitle={sub}
                  tag={r.tag}
                  onPress={() => { if (r.action === "none") onClose(); else onPick(r.n); }}
                />
              </View>
            );
          })}
        </GlassCard>
      </View>
    </GlassSheet>
  );
}
