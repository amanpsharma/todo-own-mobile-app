import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useUser } from "@clerk/clerk-expo";
import { Feather } from "@expo/vector-icons";
import {
  fetchActivityThunk,
  selectActivityItems,
  selectActivityLoading,
} from "../store/slices/activitySlice";
import { selectSharedWithMe } from "../store/slices/sharesSlice";
import { Colors } from "../constants/colors";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days}d ago`;
}

const ACTION_CONFIG = {
  completed: { label: "completed", icon: "check-circle", color: "#10b981" },
  uncompleted: {
    label: "marked incomplete",
    icon: "rotate-ccw",
    color: "#f59e0b",
  },
  added: { label: "added", icon: "plus-circle", color: "#6366f1" },
  deleted: { label: "deleted", icon: "trash-2", color: "#f43f5e" },
  edited: { label: "edited", icon: "edit-2", color: "#8b5cf6" },
};

// Simple deterministic color from email string
function emailColor(email) {
  const PALETTE = [
    "#6366f1",
    "#8b5cf6",
    "#ec4899",
    "#f59e0b",
    "#10b981",
    "#3b82f6",
    "#f43f5e",
    "#06b6d4",
  ];
  if (!email) return PALETTE[0];
  let hash = 0;
  for (let i = 0; i < email.length; i++)
    hash = email.charCodeAt(i) + ((hash << 5) - hash);
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

// ─── Single row ───────────────────────────────────────────────────────────────

function ActivityRow({ item, C, slideIn }) {
  const cfg = ACTION_CONFIG[item.action] || ACTION_CONFIG.completed;
  const name = item.actorEmail?.split("@")[0] || "?";
  const initial = name[0].toUpperCase();
  const color = emailColor(item.actorEmail);

  return (
    <Animated.View
      style={[
        s.row,
        {
          borderBottomColor: C.border,
          opacity: slideIn,
          transform: [
            {
              translateX: slideIn.interpolate({
                inputRange: [0, 1],
                outputRange: [20, 0],
              }),
            },
          ],
        },
      ]}
    >
      {/* Avatar */}
      <View style={[s.avatar, { backgroundColor: color + "22" }]}>
        <Text style={[s.avatarText, { color }]}>{initial}</Text>
      </View>

      {/* Text */}
      <View style={s.rowContent}>
        <Text style={[s.rowText, { color: C.foreground }]} numberOfLines={2}>
          <Text style={s.rowActor}>{name}</Text>{" "}
          <Text style={[s.rowAction, { color: cfg.color }]}>{cfg.label}</Text>
          {' "'}
          <Text style={s.rowTodo}>{item.todoText}</Text>
          {'"'}
        </Text>
        <View style={s.rowMeta}>
          <View style={[s.catPill, { backgroundColor: C.surfaceAlt }]}>
            <Text style={[s.catPillText, { color: C.foregroundMuted }]}>
              {item.category}
            </Text>
          </View>
          <Text style={[s.rowTime, { color: C.foregroundSubtle }]}>
            {timeAgo(item.createdAt)}
          </Text>
        </View>
      </View>

      {/* Action icon */}
      <View style={[s.actionIcon, { backgroundColor: cfg.color + "18" }]}>
        <Feather name={cfg.icon} size={13} color={cfg.color} />
      </View>
    </Animated.View>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function ActivityFeed() {
  const dispatch = useDispatch();
  const { user } = useUser();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const C = isDark ? Colors.dark : Colors.light;
  const items = useSelector(selectActivityItems);
  const loading = useSelector(selectActivityLoading);
  const sharedWithMe = useSelector(selectSharedWithMe);
  const [expanded, setExpanded] = useState(true);
  const chevronAnim = useRef(new Animated.Value(1)).current;

  // Derive owner UIDs: people who shared with me + myself
  const ownerUids = [
    ...new Set([
      ...(user?.id ? [user.id] : []),
      ...sharedWithMe.map((s) => s.ownerUid),
    ]),
  ];

  // Initial fetch (and re-fetch when share list changes)
  useEffect(() => {
    if (ownerUids.length) dispatch(fetchActivityThunk({ ownerUids }));
  }, [sharedWithMe.length, user?.id]); // eslint-disable-line

  // Re-sync with server ~1 s after an optimistic item is prepended,
  // so the feed stays accurate after the Supabase write lands.
  const itemsLenRef = useRef(items.length);
  useEffect(() => {
    if (items.length <= itemsLenRef.current) {
      itemsLenRef.current = items.length;
      return;
    }
    itemsLenRef.current = items.length;
    const t = setTimeout(() => {
      if (ownerUids.length) dispatch(fetchActivityThunk({ ownerUids }));
    }, 1200);
    return () => clearTimeout(t);
  }, [items.length]); // eslint-disable-line

  const toggleExpanded = () => {
    const next = !expanded;
    setExpanded(next);
    Animated.spring(chevronAnim, {
      toValue: next ? 1 : 0,
      friction: 8,
      useNativeDriver: true,
    }).start();
  };

  const chevronRot = chevronAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["180deg", "0deg"],
  });

  // Staggered slide-in anims — keyed by item id so new prepended items animate in
  const animMap = useRef(new Map()).current;
  const prevIdsRef = useRef(new Set());

  const visible = items.slice(0, 8);

  useEffect(() => {
    const prevIds = prevIdsRef.current;
    const newItems = visible.filter((item) => !prevIds.has(item.id));

    // Ensure every visible item has an anim value
    visible.forEach((item) => {
      if (!animMap.has(item.id)) {
        animMap.set(
          item.id,
          new Animated.Value(newItems.includes(item) ? 0 : 1),
        );
      }
    });

    // Animate only newly-appeared items
    if (newItems.length > 0) {
      const animations = newItems.map((item, i) =>
        Animated.timing(animMap.get(item.id), {
          toValue: 1,
          duration: 220,
          delay: i * 40,
          useNativeDriver: true,
        }),
      );
      Animated.parallel(animations).start();
    }

    prevIdsRef.current = new Set(visible.map((item) => item.id));
  }, [visible.map((item) => item.id).join(",")]); // eslint-disable-line

  return (
    // <View
    //   style={[
    //     s.container,
    //     { backgroundColor: C.surface, borderBottomColor: C.border },
    //   ]}
    // >
    //   {/* Header */}
    //   <TouchableOpacity
    //     style={s.header}
    //     onPress={toggleExpanded}
    //     activeOpacity={0.7}
    //   >
    //     <View style={s.headerLeft}>
    //       <View style={[s.headerIconWrap, { backgroundColor: C.primaryLight }]}>
    //         <Feather name="activity" size={13} color={C.primary} />
    //       </View>
    //       <Text style={[s.headerTitle, { color: C.foreground }]}>
    //         Recent Activity
    //       </Text>
    //       {items.length > 0 && (
    //         <View style={[s.countBadge, { backgroundColor: C.primaryLight }]}>
    //           <Text style={[s.countText, { color: C.primary }]}>
    //             {items.length}
    //           </Text>
    //         </View>
    //       )}
    //     </View>
    //     <Animated.View style={{ transform: [{ rotate: chevronRot }] }}>
    //       <Feather name="chevron-down" size={15} color={C.foregroundMuted} />
    //     </Animated.View>
    //   </TouchableOpacity>

    //   {/* Body */}
    //   {expanded &&
    //     (loading ? (
    //       <View style={s.loadingWrap}>
    //         <ActivityIndicator size="small" color={C.primary} />
    //         <Text style={[s.loadingText, { color: C.foregroundMuted }]}>
    //           Loading activity...
    //         </Text>
    //       </View>
    //     ) : visible.length === 0 ? (
    //       <View style={s.emptyWrap}>
    //         <Feather name="clock" size={22} color={C.foregroundSubtle} />
    //         <Text style={[s.emptyText, { color: C.foregroundMuted }]}>
    //           No activity yet. Actions on shared tasks will appear here.
    //         </Text>
    //       </View>
    //     ) : (
    //       visible.map((item) => (
    //         <ActivityRow
    //           key={item.id}
    //           item={item}
    //           C={C}
    //           slideIn={animMap.get(item.id) || new Animated.Value(1)}
    //         />
    //       ))
    //     ))}
    // </View>
    <View style={{ padding: 20, alignItems: "center" }}>
      <Text style={{ color: C.foregroundMuted, fontSize: 13 }}>
        Activity feed is coming soon! Stay tuned.
      </Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 4,
    borderRadius: 20,
    overflow: "hidden",
    borderBottomWidth: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: { fontSize: 14, fontWeight: "700" },
  countBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 100,
    minWidth: 22,
    alignItems: "center",
  },
  countText: { fontSize: 11, fontWeight: "700" },

  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  avatarText: { fontSize: 13, fontWeight: "800" },
  rowContent: { flex: 1, gap: 4 },
  rowText: { fontSize: 13, lineHeight: 18 },
  rowActor: { fontWeight: "700" },
  rowAction: { fontWeight: "600" },
  rowTodo: { fontStyle: "italic" },
  rowMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  catPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 100 },
  catPillText: { fontSize: 10, fontWeight: "600", textTransform: "capitalize" },
  rowTime: { fontSize: 11 },
  actionIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },

  loadingWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 18,
  },
  loadingText: { fontSize: 13 },
  emptyWrap: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 8,
  },
  emptyText: { fontSize: 12, textAlign: "center", lineHeight: 18 },
});
