import { useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Platform,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useUser } from "@clerk/clerk-expo";
import { Feather } from "@expo/vector-icons";
import { Swipeable } from "react-native-gesture-handler";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import {
  selectFilteredTodos,
  selectFilteredSharedTodos,
  selectSortBy,
  selectManualOrder,
  toggleTodoRemote,
  deleteTodoRemote,
  optimisticToggle,
  optimisticDelete,
  restoreDeletedTodo,
  setEditingTodo,
  setDeletingTodo,
  setManualOrder,
  selectCategoryFilter,
  selectSearchQuery,
} from "../store/slices/todosSlice";
import {
  showEditTodoModal,
  showDeleteTodoModal,
  showToast,
} from "../store/slices/uiSlice";
import {
  logActivityThunk,
  prependActivity,
} from "../store/slices/activitySlice";
import {
  Colors,
  getCategoryColor,
  getCategoryLightColor,
  getCategoryIconName,
  getPriorityConfig,
} from "../constants/colors";
import { formatDate, isOverdue, isDueToday } from "./DueDatePicker";
import ActivityFeed from "./ActivityFeed";

// ─── Empty state messages ─────────────────────────────────────────────────────

const EMPTY_MESSAGES = {
  general: {
    icon: "clipboard",
    title: "Nothing general yet",
    sub: "Add a task to get started.",
  },
  work: {
    icon: "briefcase",
    title: "Work queue is clear",
    sub: "Great — no work tasks pending.",
  },
  personal: {
    icon: "user",
    title: "All personal tasks done",
    sub: "Time to add something new.",
  },
  shopping: {
    icon: "shopping-bag",
    title: "Shopping list empty",
    sub: "Add items before you head out.",
  },
  urgent: {
    icon: "alert-circle",
    title: "No urgent tasks",
    sub: "Everything is under control!",
  },
  all: {
    icon: "check-circle",
    title: "All clear!",
    sub: "Add your first task above.",
  },
};

// ─── Swipe action reveals ─────────────────────────────────────────────────────

function SwipeDeleteAction({ dragX, onDelete }) {
  const opacity = dragX.interpolate({
    inputRange: [-100, -60, 0],
    outputRange: [1, 0.9, 0],
    extrapolate: "clamp",
  });
  const scale = dragX.interpolate({
    inputRange: [-100, -60],
    outputRange: [1, 0.85],
    extrapolate: "clamp",
  });
  return (
    <Animated.View style={[s.swipeReveal, s.swipeRevealDelete, { opacity }]}>
      <Animated.View
        style={{ transform: [{ scale }], alignItems: "center", gap: 4 }}
      >
        <TouchableOpacity
          style={s.swipeRevealBtn}
          onPress={onDelete}
          activeOpacity={0.8}
        >
          <Feather name="trash-2" size={22} color="#fff" />
          <Text style={s.swipeRevealText}>Delete</Text>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

function SwipeCompleteAction({ dragX, completed, onComplete }) {
  const opacity = dragX.interpolate({
    inputRange: [0, 60, 100],
    outputRange: [0, 0.9, 1],
    extrapolate: "clamp",
  });
  const scale = dragX.interpolate({
    inputRange: [60, 100],
    outputRange: [0.85, 1],
    extrapolate: "clamp",
  });
  return (
    <Animated.View style={[s.swipeReveal, s.swipeRevealComplete, { opacity }]}>
      <Animated.View
        style={{ transform: [{ scale }], alignItems: "center", gap: 4 }}
      >
        <TouchableOpacity
          style={s.swipeRevealBtn}
          onPress={onComplete}
          activeOpacity={0.8}
        >
          <Feather
            name={completed ? "rotate-ccw" : "check"}
            size={22}
            color="#fff"
          />
          <Text style={s.swipeRevealText}>{completed ? "Undo" : "Done"}</Text>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

// ─── Individual todo card ─────────────────────────────────────────────────────

function TodoItem({
  item,
  actorUid,
  actorEmail,
  isDragEnabled,
  isFirst,
  isLast,
  onMoveUp,
  onMoveDown,
}) {
  const dispatch = useDispatch();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const C = isDark ? Colors.dark : Colors.light;
  const scale = useRef(new Animated.Value(1)).current;
  const checkScale = useRef(new Animated.Value(1)).current;
  const swipeRef = useRef(null);

  const isShared = !!item.isShared;
  const perms = item.sharedPermissions || [];
  const canWrite =
    !isShared || perms.includes("write") || perms.includes("edit");
  const canEdit = !isShared || perms.includes("edit");
  const canDelete = !isShared || perms.includes("delete");
  const ownerUid = item.uid;

  const catColor = getCategoryColor(item.category);
  const catLight = isDark
    ? catColor + "20"
    : getCategoryLightColor(item.category);
  const catIconName = getCategoryIconName(item.category);
  const pCfg = getPriorityConfig(item.priority);
  const showPriority = item.priority && item.priority !== "none";

  const dueDateLabel = formatDate(item.dueDate);
  const overdue = !item.completed && isOverdue(item.dueDate);
  const dueToday = !item.completed && isDueToday(item.dueDate);
  const dueDateColor = overdue
    ? C.danger
    : dueToday
      ? C.warning
      : C.foregroundMuted;
  const dueBg = overdue
    ? C.dangerLight
    : dueToday
      ? C.warningLight
      : C.surfaceAlt;

  // Accent bar color: priority > category, grey when completed
  const accentColor = item.completed
    ? C.border
    : showPriority
      ? pCfg.color
      : catColor;

  // Card background: subtle tint for overdue/high-priority uncompleted
  const cardBg = item.completed
    ? C.completedBg
    : (overdue || item.priority === "high") && !item.completed
      ? isDark
        ? `${C.danger}12`
        : `${C.danger}08`
      : C.surface;

  const bounceCard = () => {
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.975,
        duration: 70,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 200,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const bounceCheck = () => {
    Animated.sequence([
      Animated.timing(checkScale, {
        toValue: 0.75,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.spring(checkScale, {
        toValue: 1,
        friction: 4,
        tension: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleToggle = () => {
    if (!canWrite) {
      dispatch(
        showToast({
          message: "You have read-only access to this category",
          type: "info",
        }),
      );
      return;
    }
    bounceCard();
    bounceCheck();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const action = item.completed ? "uncompleted" : "completed";
    dispatch(
      logActivityThunk({
        actorUid,
        actorEmail,
        todoId: item._id,
        todoText: item.text,
        action,
        category: item.category,
        ownerUid,
      }),
    );
    dispatch(
      prependActivity({
        id: Date.now().toString(),
        actorUid,
        actorEmail,
        todoId: item._id,
        todoText: item.text,
        action,
        category: item.category,
        ownerUid,
        createdAt: new Date().toISOString(),
      }),
    );
    dispatch(optimisticToggle(item._id));
    dispatch(toggleTodoRemote({ todo: item, uid: ownerUid }));
  };

  const handleDelete = () => {
    swipeRef.current?.close();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    dispatch(setDeletingTodo(item));
    dispatch(showDeleteTodoModal());
  };

  const handleSwipeDelete = async () => {
    swipeRef.current?.close();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    const snapshot = { ...item };
    dispatch(optimisticDelete(item._id));
    dispatch(
      logActivityThunk({
        actorUid,
        actorEmail,
        todoId: item._id,
        todoText: item.text,
        action: "deleted",
        category: item.category,
        ownerUid,
      }),
    );
    dispatch(
      prependActivity({
        id: Date.now().toString(),
        actorUid,
        actorEmail,
        todoId: item._id,
        todoText: item.text,
        action: "deleted",
        category: item.category,
        ownerUid,
        createdAt: new Date().toISOString(),
      }),
    );
    try {
      await dispatch(
        deleteTodoRemote({ id: item._id, uid: ownerUid }),
      ).unwrap();
      dispatch(showToast({ message: "Task deleted", type: "info" }));
    } catch {
      dispatch(restoreDeletedTodo(snapshot));
      dispatch(
        showToast({ message: "Delete failed — task restored", type: "error" }),
      );
    }
  };

  const handleSwipeComplete = () => {
    if (!canWrite) return;
    swipeRef.current?.close();
    bounceCheck();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    dispatch(optimisticToggle(item._id));
    dispatch(toggleTodoRemote({ todo: item, uid: ownerUid }));
  };

  const handleEdit = () => {
    dispatch(setEditingTodo(item));
    dispatch(showEditTodoModal());
  };

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Swipeable
        ref={swipeRef}
        renderRightActions={
          canDelete
            ? (_progress, dragX) => (
                <SwipeDeleteAction dragX={dragX} onDelete={handleSwipeDelete} />
              )
            : null
        }
        renderLeftActions={
          canWrite
            ? (_progress, dragX) => (
                <SwipeCompleteAction
                  dragX={dragX}
                  completed={item.completed}
                  onComplete={handleSwipeComplete}
                />
              )
            : null
        }
        overshootLeft={false}
        overshootRight={false}
        friction={2}
      >
        <View
          style={[
            s.item,
            { backgroundColor: cardBg },
            Platform.OS !== "web" && {
              shadowColor: item.completed
                ? C.shadow
                : overdue
                  ? C.danger
                  : C.shadow,
              shadowOffset: { width: 0, height: 3 },
              shadowOpacity: item.completed ? 0.4 : overdue ? 0.12 : 0.7,
              shadowRadius: 10,
              elevation: item.completed ? 1 : 3,
            },
          ]}
        >
          {/* Left accent bar */}
          <View style={[s.accent, { backgroundColor: accentColor }]} />

          {/* Checkbox */}
          <TouchableOpacity
            onPress={handleToggle}
            hitSlop={10}
            activeOpacity={0.7}
          >
            <Animated.View
              style={[
                s.checkbox,
                {
                  borderColor: item.completed ? catColor : C.border,
                  backgroundColor: item.completed ? catColor : "transparent",
                },
                { transform: [{ scale: checkScale }] },
              ]}
            >
              {item.completed && (
                <Feather name="check" size={13} color="#fff" />
              )}
            </Animated.View>
          </TouchableOpacity>

          {/* Content */}
          <TouchableOpacity
            style={s.content}
            onPress={handleToggle}
            activeOpacity={0.6}
          >
            <Text
              style={[
                s.text,
                { color: item.completed ? C.completed : C.foreground },
                item.completed && s.textStrike,
              ]}
              numberOfLines={2}
            >
              {item.text}
            </Text>

            {/* Meta badges */}
            <View style={s.metaRow}>
              <View
                style={[s.badge, s.catBadge, { backgroundColor: catLight }]}
              >
                <Feather name={catIconName} size={9} color={catColor} />
                <Text style={[s.badgeText, { color: catColor }]}>
                  {item.category || "general"}
                </Text>
              </View>

              {showPriority && (
                <View
                  style={[
                    s.badge,
                    { backgroundColor: isDark ? pCfg.bgDark : pCfg.bgLight },
                  ]}
                >
                  <View
                    style={[s.priorityDot, { backgroundColor: pCfg.color }]}
                  />
                  <Text
                    style={[
                      s.badgeText,
                      { color: pCfg.color, fontWeight: "700" },
                    ]}
                  >
                    {pCfg.label}
                  </Text>
                </View>
              )}

              {dueDateLabel && (
                <View style={[s.badge, { backgroundColor: dueBg }]}>
                  <Feather name="clock" size={9} color={dueDateColor} />
                  <Text
                    style={[
                      s.badgeText,
                      {
                        color: dueDateColor,
                        fontWeight: overdue ? "700" : "600",
                      },
                    ]}
                  >
                    {dueDateLabel}
                  </Text>
                </View>
              )}

              {isShared && (
                <View
                  style={[
                    s.badge,
                    { backgroundColor: isDark ? C.primaryLight : "#eef2ff" },
                  ]}
                >
                  <Feather name="users" size={9} color={C.primary} />
                  <Text
                    style={[s.badgeText, { color: C.primary }]}
                    numberOfLines={1}
                  >
                    {item.sharedBy?.split("@")[0] || "shared"}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>

          {/* Actions */}
          <View style={s.actions}>
            {/* Reorder — manual sort only */}
            {isDragEnabled && !isShared && (
              <View style={s.reorderCol}>
                <TouchableOpacity
                  style={[s.reorderBtn, { opacity: isFirst ? 0.25 : 0.7 }]}
                  onPress={onMoveUp}
                  disabled={isFirst}
                  hitSlop={6}
                >
                  <Feather
                    name="chevron-up"
                    size={15}
                    color={C.foregroundMuted}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.reorderBtn, { opacity: isLast ? 0.25 : 0.7 }]}
                  onPress={onMoveDown}
                  disabled={isLast}
                  hitSlop={6}
                >
                  <Feather
                    name="chevron-down"
                    size={15}
                    color={C.foregroundMuted}
                  />
                </TouchableOpacity>
              </View>
            )}

            {canEdit && (
              <TouchableOpacity
                style={s.ghostBtn}
                onPress={handleEdit}
                hitSlop={8}
              >
                <Feather name="edit-2" size={15} color={C.foregroundMuted} />
              </TouchableOpacity>
            )}

            {canDelete && (
              <TouchableOpacity
                style={s.ghostBtn}
                onPress={handleDelete}
                hitSlop={8}
              >
                <Feather name="trash-2" size={15} color={C.foregroundSubtle} />
              </TouchableOpacity>
            )}

            {isShared && !canEdit && !canDelete && (
              <View style={s.ghostBtn}>
                <Feather name="eye" size={15} color={C.foregroundSubtle} />
              </View>
            )}
          </View>
        </View>
      </Swipeable>
    </Animated.View>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

const SKELETON_WIDTHS = [
  ["65%", "35%"],
  ["80%", "45%"],
  ["55%", "55%"],
  ["72%", "30%"],
];

function SkeletonItem({ C, shimmer, widths }) {
  return (
    <Animated.View
      style={[s.skeletonItem, { backgroundColor: C.surface, opacity: shimmer }]}
    >
      <View style={[s.skeletonAccent, { backgroundColor: C.border }]} />
      <View style={[s.skeletonCircle, { backgroundColor: C.surfaceAlt }]} />
      <View style={s.skeletonContent}>
        <View
          style={[
            s.skeletonLine,
            { width: widths[0], backgroundColor: C.surfaceAlt },
          ]}
        />
        <View
          style={[
            s.skeletonLine,
            {
              width: widths[1],
              backgroundColor: C.surfaceAlt,
              marginTop: 8,
              height: 8,
            },
          ]}
        />
      </View>
    </Animated.View>
  );
}

function SkeletonList({ C }) {
  const anims = useRef(
    SKELETON_WIDTHS.map(() => new Animated.Value(0.4)),
  ).current;

  useEffect(() => {
    const loops = anims.map((a, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 120),
          Animated.timing(a, {
            toValue: 1,
            duration: 700,
            useNativeDriver: true,
          }),
          Animated.timing(a, {
            toValue: 0.4,
            duration: 700,
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, []);

  return (
    <View style={s.skeletonWrap}>
      {SKELETON_WIDTHS.map((widths, i) => (
        <SkeletonItem key={i} C={C} shimmer={anims[i]} widths={widths} />
      ))}
    </View>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({ C, icon, title, sub }) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.06,
          duration: 1400,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1400,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <View style={s.empty}>
      <Animated.View
        style={[
          s.emptyIconWrap,
          { backgroundColor: C.surfaceAlt, transform: [{ scale: pulse }] },
        ]}
      >
        <Feather name={icon} size={34} color={C.foregroundMuted} />
      </Animated.View>
      <Text style={[s.emptyTitle, { color: C.foreground }]}>{title}</Text>
      <Text style={[s.emptySub, { color: C.foregroundMuted }]}>{sub}</Text>
    </View>
  );
}

// ─── Main list ────────────────────────────────────────────────────────────────

export default function TodoList() {
  const dispatch = useDispatch();
  const { user } = useUser();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const C = isDark ? Colors.dark : Colors.light;
  const activeTab = useSelector((s) => s.ui.activeTab);
  const ownTodos = useSelector(selectFilteredTodos);
  const sharedTodos = useSelector(selectFilteredSharedTodos);
  const todos = activeTab === "shared" ? sharedTodos : ownTodos;
  const loading = useSelector((s) => s.todos.loading);
  const sortBy = useSelector(selectSortBy);
  const manualOrder = useSelector(selectManualOrder);
  const categoryFilter = useSelector(selectCategoryFilter);
  const searchQuery = useSelector(selectSearchQuery);
  const isDragEnabled = sortBy === "manual" && activeTab !== "shared";

  const saveOrder = useCallback(
    (newOrder) => {
      dispatch(setManualOrder(newOrder));
      if (user?.id) {
        AsyncStorage.setItem(
          `@todo_order_${user.id}`,
          JSON.stringify(newOrder),
        );
      }
    },
    [dispatch, user?.id],
  );

  const handleMoveUp = useCallback(
    (id) => {
      const idx = manualOrder.indexOf(id);
      if (idx <= 0) return;
      const next = [...manualOrder];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      saveOrder(next);
    },
    [manualOrder, saveOrder],
  );

  const handleMoveDown = useCallback(
    (id) => {
      const idx = manualOrder.indexOf(id);
      if (idx < 0 || idx >= manualOrder.length - 1) return;
      const next = [...manualOrder];
      [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      saveOrder(next);
    },
    [manualOrder, saveOrder],
  );

  if (loading && todos.length === 0) {
    return <SkeletonList C={C} />;
  }

  if (todos.length === 0) {
    if (searchQuery.trim()) {
      return (
        <EmptyState
          C={C}
          icon="search"
          title="No results found"
          sub={`No tasks match "${searchQuery}"`}
        />
      );
    }
    if (activeTab === "shared") {
      return (
        <EmptyState
          C={C}
          icon="users"
          title="No shared tasks"
          sub="Tasks shared with you will appear here."
        />
      );
    }
    const em = EMPTY_MESSAGES[categoryFilter] || EMPTY_MESSAGES.all;
    return <EmptyState C={C} icon={em.icon} title={em.title} sub={em.sub} />;
  }

  const ownOrderedIds = manualOrder.filter((id) =>
    todos.some((t) => t._id === id && !t.isShared),
  );
  const actorUid = user?.id || "";
  const actorEmail = user?.primaryEmailAddress?.emailAddress || "";

  return (
    <FlatList
      data={todos}
      keyExtractor={(item) => item._id}
      ListHeaderComponent={activeTab === "shared" ? <ActivityFeed /> : null}
      renderItem={({ item }) => {
        const ownIdx = ownOrderedIds.indexOf(item._id);
        return (
          <TodoItem
            item={item}
            actorUid={actorUid}
            actorEmail={actorEmail}
            isDragEnabled={isDragEnabled}
            isFirst={ownIdx === 0}
            isLast={ownIdx === ownOrderedIds.length - 1}
            onMoveUp={() => handleMoveUp(item._id)}
            onMoveDown={() => handleMoveDown(item._id)}
          />
        );
      }}
      contentContainerStyle={s.list}
      showsVerticalScrollIndicator={false}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
    />
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 48 },

  // ── Card ──
  item: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    paddingVertical: 14,
    paddingRight: 12,
    paddingLeft: 0,
    gap: 11,
    overflow: "hidden",
  },
  accent: {
    width: 4,
    alignSelf: "stretch",
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    marginLeft: 0,
  },

  // ── Checkbox ──
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
  },

  // ── Content ──
  content: { flex: 1, gap: 0 },
  text: { fontSize: 15, lineHeight: 22, fontWeight: "500", marginBottom: 6 },
  textStrike: { textDecorationLine: "line-through" },

  // ── Meta badges ──
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 100,
    gap: 4,
    alignSelf: "flex-start",
  },
  catBadge: {},
  badgeText: { fontSize: 11, fontWeight: "600", textTransform: "capitalize" },
  priorityDot: { width: 5, height: 5, borderRadius: 3 },

  // ── Action buttons (ghost style) ──
  actions: { flexDirection: "row", gap: 2, alignItems: "center" },
  ghostBtn: {
    width: 30,
    height: 30,
    justifyContent: "center",
    alignItems: "center",
  },
  reorderCol: { gap: 2 },
  reorderBtn: {
    width: 26,
    height: 26,
    justifyContent: "center",
    alignItems: "center",
  },

  // ── Swipe reveals ──
  swipeReveal: {
    justifyContent: "center",
    alignItems: "center",
    width: 90,
    borderRadius: 20,
    marginVertical: 0,
  },
  swipeRevealDelete: {
    backgroundColor: "#f43f5e",
    marginLeft: 10,
  },
  swipeRevealComplete: {
    backgroundColor: "#10b981",
    marginRight: 10,
  },
  swipeRevealBtn: {
    flex: 1,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
  },
  swipeRevealText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  // ── Skeleton ──
  skeletonWrap: { padding: 16, gap: 10 },
  skeletonItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    paddingVertical: 16,
    paddingRight: 16,
    paddingLeft: 0,
    gap: 12,
  },
  skeletonAccent: {
    width: 4,
    height: 48,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
  },
  skeletonCircle: { width: 26, height: 26, borderRadius: 13 },
  skeletonContent: { flex: 1 },
  skeletonLine: { height: 11, borderRadius: 100 },

  // ── Empty state ──
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
  },
  emptyIconWrap: {
    width: 84,
    height: 84,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 8,
    textAlign: "center",
  },
  emptySub: { fontSize: 14, textAlign: "center", lineHeight: 21 },
});
