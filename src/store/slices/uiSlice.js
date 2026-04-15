import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import AsyncStorage from "@react-native-async-storage/async-storage";

const DARK_MODE_KEY = "@todo_dark_mode";

// ─── Thunks ───────────────────────────────────────────────────────────────────

export const loadDarkModeThunk = createAsyncThunk(
  "ui/loadDarkMode",
  async () => {
    const val = await AsyncStorage.getItem(DARK_MODE_KEY);
    return val === "true";
  },
);

export const toggleDarkModeThunk = createAsyncThunk(
  "ui/toggleDarkMode",
  async (_, { getState }) => {
    const next = !getState().ui.isDarkMode;
    await AsyncStorage.setItem(DARK_MODE_KEY, String(next));
    return next;
  },
);

// ─── Slice ────────────────────────────────────────────────────────────────────

const initialState = {
  isDarkMode: false,
  activeTab: "mine", // 'mine' | 'shared'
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
  },
});

export const {
  setDarkMode,
  setActiveTab,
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
