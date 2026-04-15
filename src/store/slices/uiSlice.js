import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import AsyncStorage from "@react-native-async-storage/async-storage";

const DARK_MODE_KEY = "@todo_dark_mode";
const STREAK_KEY    = "@todo_streak";

// ─── Thunks ───────────────────────────────────────────────────────────────────

export const loadDarkModeThunk = createAsyncThunk("ui/loadDarkMode", async () => {
  const val = await AsyncStorage.getItem(DARK_MODE_KEY);
  return val === "true";
});

export const toggleDarkModeThunk = createAsyncThunk("ui/toggleDarkMode", async (_, { getState }) => {
  const next = !getState().ui.isDarkMode;
  await AsyncStorage.setItem(DARK_MODE_KEY, String(next));
  return next;
});

export const loadStreakThunk = createAsyncThunk("ui/loadStreak", async () => {
  const raw = await AsyncStorage.getItem(STREAK_KEY);
  if (!raw) return { count: 0, lastDate: null };
  return JSON.parse(raw);
});

export const updateStreakThunk = createAsyncThunk("ui/updateStreak", async (_, { getState }) => {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const { streak } = getState().ui;
  if (streak.lastDate === today) return streak; // already counted today

  let newCount = 1;
  if (streak.lastDate) {
    const diffDays = Math.round(
      (new Date(today) - new Date(streak.lastDate)) / (1000 * 60 * 60 * 24)
    );
    newCount = diffDays === 1 ? streak.count + 1 : 1;
  }

  const next = { count: newCount, lastDate: today };
  await AsyncStorage.setItem(STREAK_KEY, JSON.stringify(next));
  return next;
});

// ─── Slice ────────────────────────────────────────────────────────────────────

const initialState = {
  isDarkMode: false,
  activeTab: 'mine', // 'mine' | 'shared'
  streak: { count: 0, lastDate: null },
  showConfetti: false,
  showEditTodoModal: false,
  showDeleteTodoModal: false,
  showCategoryModal: false,
  showShareModal: false,
  toast: {
    visible: false,
    message: "",
    type: "success",
    duration: 3000,
  },
  loading: false,
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setDarkMode: (state, action) => {
      state.isDarkMode = action.payload;
    },
    setActiveTab: (state, action) => {
      state.activeTab = action.payload;
    },
    triggerConfetti: (state) => {
      state.showConfetti = true;
    },
    hideConfetti: (state) => {
      state.showConfetti = false;
    },
    showEditTodoModal: (state) => {
      state.showEditTodoModal = true;
    },
    hideEditTodoModal: (state) => {
      state.showEditTodoModal = false;
    },
    showDeleteTodoModal: (state) => {
      state.showDeleteTodoModal = true;
    },
    hideDeleteTodoModal: (state) => {
      state.showDeleteTodoModal = false;
    },
    showCategoryModal: (state) => {
      state.showCategoryModal = true;
    },
    hideCategoryModal: (state) => {
      state.showCategoryModal = false;
    },
    showShareModal: (state) => {
      state.showShareModal = true;
    },
    hideShareModal: (state) => {
      state.showShareModal = false;
    },
    showToast: (state, action) => {
      state.toast = {
        ...state.toast,
        visible: true,
        message: action.payload.message,
        type: action.payload.type || "success",
        duration: action.payload.duration || 3000,
      };
    },
    hideToast: (state) => {
      state.toast.visible = false;
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
  },
  extraReducers: (b) => {
    b.addCase(loadDarkModeThunk.fulfilled, (s, { payload }) => {
      s.isDarkMode = payload;
    });
    b.addCase(toggleDarkModeThunk.fulfilled, (s, { payload }) => {
      s.isDarkMode = payload;
    });
    b.addCase(loadStreakThunk.fulfilled, (s, { payload }) => {
      s.streak = payload;
    });
    b.addCase(updateStreakThunk.fulfilled, (s, { payload }) => {
      s.streak = payload;
    });
  },
});

export const {
  setDarkMode,
  setActiveTab,
  triggerConfetti,
  hideConfetti,
  showEditTodoModal,
  hideEditTodoModal,
  showDeleteTodoModal,
  hideDeleteTodoModal,
  showCategoryModal,
  hideCategoryModal,
  showShareModal,
  hideShareModal,
  showToast,
  hideToast,
  setLoading,
} = uiSlice.actions;

export default uiSlice.reducer;
