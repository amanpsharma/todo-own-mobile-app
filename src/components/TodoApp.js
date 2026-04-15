import { useEffect, useState, useRef, useCallback } from "react";
import {
  View, StyleSheet, StatusBar, Platform,
  ActivityIndicator, Text, TextInput, TouchableOpacity, Animated, AppState,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth, useUser } from "@clerk/clerk-expo";
import { Feather } from "@expo/vector-icons";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { fetchTodos, fetchSharedTodos, loadCategoriesThunk, setSearchQuery, selectSearchQuery, setManualOrder, selectAllTodos, selectSharedItems, selectFilteredTodos } from "../store/slices/todosSlice";
import { fetchSharedWithMe } from "../store/slices/sharesSlice";
import { loadDarkModeThunk, loadStreakThunk, setActiveTab, triggerConfetti, hideConfetti } from "../store/slices/uiSlice";
import { Colors } from "../constants/colors";

import LoginScreen from "./LoginScreen";
import Header from "./Header";
import CategorySelector from "./CategorySelector";
import AddTodoForm from "./AddTodoForm";
import FiltersBar from "./FiltersBar";
import TodoList from "./TodoList";
import EditTodoModal from "./EditTodoModal";
import DeleteTodoModal from "./DeleteTodoModal";
import CategoryModal from "./CategoryModal";
import ShareModal from "./ShareModal";
import Toast from "./Toast";
import DailySummaryCard from "./DailySummaryCard";
import ConfettiOverlay from "./ConfettiOverlay";

export default function TodoApp() {
  const dispatch = useDispatch();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const activeTab = useSelector((s) => s.ui.activeTab);
  const searchQuery = useSelector(selectSearchQuery);
  const ownCount = useSelector(selectAllTodos).length;
  const sharedCount = useSelector(selectSharedItems).length;
  const filteredTodos = useSelector(selectFilteredTodos);
  const C = isDark ? Colors.dark : Colors.light;

  // Confetti: fire when all visible own tasks become completed
  const prevAllDoneRef = useRef(false);
  const confettiTimerRef = useRef(null);

  const [searchVisible, setSearchVisible] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const searchAnim = useRef(new Animated.Value(0)).current;

  // ── Fetch helpers ──────────────────────────────────────────────────────────
  // fetchContent: own todos + shared todo items  (runs every 8 s on poll)
  const fetchContent = useCallback(() => {
    if (!isSignedIn || !user?.id) return;
    const email = user.primaryEmailAddress?.emailAddress;
    dispatch(fetchTodos(user.id));
    if (email) dispatch(fetchSharedTodos(email));
  }, [isSignedIn, user?.id, dispatch]);

  // fetchAll: fetchContent + share-relationship metadata (runs on foreground + initial load)
  const fetchAll = useCallback(() => {
    if (!isSignedIn || !user?.id) return;
    const email = user.primaryEmailAddress?.emailAddress;
    fetchContent();
    if (email) dispatch(fetchSharedWithMe({ email }));
  }, [isSignedIn, user?.id, fetchContent, dispatch]);

  // ── Load persisted preferences ────────────────────────────────────────────
  useEffect(() => {
    dispatch(loadDarkModeThunk());
    dispatch(loadStreakThunk());
  }, []);

  // ── Confetti trigger ──────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== 'mine') return;
    const allDone = filteredTodos.length >= 2 && filteredTodos.every((t) => t.completed);
    if (allDone && !prevAllDoneRef.current) {
      dispatch(triggerConfetti());
      if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = setTimeout(() => dispatch(hideConfetti()), 3000);
    }
    prevAllDoneRef.current = allDone;
    return () => { if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current); };
  }, [filteredTodos, activeTab, dispatch]);

  // ── Initial load ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (isSignedIn && user?.id) {
      dispatch(loadCategoriesThunk(user.id));
      fetchAll();
      // Restore manual drag order for this user
      AsyncStorage.getItem(`@todo_order_${user.id}`).then((raw) => {
        if (raw) {
          try { dispatch(setManualOrder(JSON.parse(raw))); } catch (_) {}
        }
      });
    }
  }, [isSignedIn, user?.id]); // eslint-disable-line

  // ── Poll every 8 s — only todo content, not share metadata ───────────────
  useEffect(() => {
    if (!isSignedIn || !user?.id) return;
    const id = setInterval(() => {
      if (AppState.currentState === 'active') fetchContent();
    }, 8000);
    return () => clearInterval(id);
  }, [fetchContent]);

  // ── Refetch immediately when app comes back to foreground ─────────────────
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') fetchAll();
    });
    return () => sub.remove();
  }, [fetchAll]);

  // Offline detection
  useEffect(() => {
    let unsub;
    try {
      const NetInfo = require("@react-native-community/netinfo").default;
      unsub = NetInfo.addEventListener((state) => {
        setIsOnline(state.isConnected !== false);
      });
    } catch (_) {}
    return () => unsub?.();
  }, []);

  const toggleSearch = () => {
    const toValue = searchVisible ? 0 : 1;
    if (!searchVisible) setSearchVisible(true);
    Animated.spring(searchAnim, { toValue, useNativeDriver: false, friction: 8 }).start(() => {
      if (toValue === 0) {
        setSearchVisible(false);
        dispatch(setSearchQuery(""));
      }
    });
  };

  if (!isLoaded) {
    return (
      <View style={[s.splash, { backgroundColor: C.background }]}>
        <View style={[s.splashLogo, { backgroundColor: C.primary }]}>
          <Feather name="check" size={36} color="#fff" />
        </View>
        <Text style={[s.splashName, { color: C.foreground }]}>TodoApp</Text>
        <ActivityIndicator style={{ marginTop: 32 }} color={C.primary} />
      </View>
    );
  }

  if (!isSignedIn) return <LoginScreen />;

  const Container = Platform.OS === "web" ? View : SafeAreaView;
  const searchHeight = searchAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 54] });

  return (
    <Container style={[s.container, { backgroundColor: C.background }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={C.background} />

      {/* Offline banner */}
      {!isOnline && (
        <View style={[s.offlineBanner, { backgroundColor: C.warning }]}>
          <Feather name="wifi-off" size={14} color="#fff" />
          <Text style={s.offlineText}>No internet connection</Text>
        </View>
      )}

      <Header user={user} onSearchPress={toggleSearch} searchActive={searchVisible} />

      {/* Animated search bar */}
      <Animated.View style={[s.searchWrap, { height: searchHeight, backgroundColor: C.surface, borderBottomColor: C.border }]}>
        {searchVisible && (
          <View style={[s.searchInner, { backgroundColor: C.surfaceAlt, borderColor: C.border }]}>
            <Feather name="search" size={15} color={C.foregroundMuted} />
            <TextInput
              style={[s.searchInput, { color: C.foreground }]}
              placeholder="Search tasks..."
              placeholderTextColor={C.foregroundMuted}
              value={searchQuery}
              onChangeText={(v) => dispatch(setSearchQuery(v))}
              autoFocus
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => dispatch(setSearchQuery(""))} hitSlop={8}>
                <Feather name="x-circle" size={15} color={C.foregroundMuted} />
              </TouchableOpacity>
            )}
          </View>
        )}
      </Animated.View>

      <CategorySelector />

      {/* My Tasks / Shared tab switcher */}
      <View style={[s.tabRow, { borderBottomColor: C.border }]}>
        {[
          { key: 'mine',   label: 'My Tasks', count: ownCount },
          { key: 'shared', label: 'Shared',   count: sharedCount },
        ].map(({ key, label, count }) => {
          const active = activeTab === key;
          return (
            <TouchableOpacity
              key={key}
              style={[s.tab, active && [s.tabActive, { borderBottomColor: C.primary }]]}
              onPress={() => dispatch(setActiveTab(key))}
              activeOpacity={0.7}
            >
              <Text style={[s.tabText, { color: active ? C.primary : C.foregroundMuted },
                active && { fontWeight: '700' }]}>
                {label}
              </Text>
              {count > 0 && (
                <View style={[s.tabBadge, { backgroundColor: active ? C.primary : C.border }]}>
                  <Text style={[s.tabBadgeText, { color: active ? '#fff' : C.foregroundMuted }]}>
                    {count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {activeTab === 'mine' && <DailySummaryCard />}
      {activeTab === 'mine' && <AddTodoForm />}
      <FiltersBar />
      <View style={s.listWrapper}>
        <TodoList />
      </View>
      <EditTodoModal />
      <DeleteTodoModal />
      <CategoryModal />
      <ShareModal />
      <Toast />
      <ConfettiOverlay />
    </Container>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  listWrapper: { flex: 1 },
  splash: { flex: 1, justifyContent: "center", alignItems: "center" },
  splashLogo: { width: 72, height: 72, borderRadius: 22, justifyContent: "center", alignItems: "center", marginBottom: 14 },
  splashName: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  offlineBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 6, gap: 6,
  },
  offlineText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  searchWrap: { overflow: 'hidden', borderBottomWidth: 1 },
  searchInner: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: 16, marginVertical: 8,
    borderRadius: 12, borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 8, gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, fontWeight: '500' },

  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingHorizontal: 16,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    marginRight: 24,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    gap: 6,
  },
  tabActive: {},
  tabText: { fontSize: 14, fontWeight: '500' },
  tabBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    minWidth: 20,
    alignItems: 'center',
  },
  tabBadgeText: { fontSize: 10, fontWeight: '700' },
});
