import {
  createSlice,
  createAsyncThunk,
  createSelector,
} from "@reduxjs/toolkit";
import { supabase } from "../../config/supabase";

const DEFAULT_CATEGORIES = [
  "general",
  "work",
  "personal",
  "shopping",
  "urgent",
];

// ─── Mapper ──────────────────────────────────────────────────────────────────

const mapTodo = (row) => ({
  _id: row.id,
  uid: row.uid,
  text: row.text,
  category: row.category || "general",
  priority: row.priority || "none",
  completed: row.completed || false,
  dueDate: row.due_date || null,
  createdAt: row.created_at,
});

// ─── Thunks ──────────────────────────────────────────────────────────────────

export const fetchTodos = createAsyncThunk("todos/fetchAll", async (uid) => {
  if (!uid) return [];
  const { data, error } = await supabase
    .from("todos")
    .select("*")
    .eq("uid", uid)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []).map(mapTodo);
});

export const fetchSharedTodos = createAsyncThunk(
  "todos/fetchShared",
  async (email) => {
    if (!email) return [];
    const { data: shares } = await supabase
      .from("shares")
      .select("*")
      .eq("viewer_email_lower", email.toLowerCase());
    if (!shares || shares.length === 0) return [];

    const results = await Promise.all(
      shares.map(async (share) => {
        const { data: todos } = await supabase
          .from("todos")
          .select("*")
          .eq("uid", share.owner_uid)
          .eq("category", share.category)
          .order("created_at", { ascending: false });
        return (todos || []).map((t) => ({
          ...mapTodo(t),
          isShared: true,
          sharedBy: share.owner_email,
          sharedCategory: share.category,
          sharedPermissions: share.permissions || ["read"],
        }));
      })
    );
    return results.flat();
  }
);

export const addTodoRemote = createAsyncThunk(
  "todos/add",
  async ({ text, category, priority = "none", dueDate = null, uid }) => {
    const { data, error } = await supabase
      .from("todos")
      .insert({ uid, text, category, priority, completed: false, due_date: dueDate || null })
      .select()
      .single();
    if (error) throw error;
    return mapTodo(data);
  }
);

export const toggleTodoRemote = createAsyncThunk(
  "todos/toggle",
  async ({ todo, uid }) => {
    const { data, error } = await supabase
      .from("todos")
      .update({ completed: !todo.completed })
      .eq("id", todo._id)
      .eq("uid", uid)
      .select()
      .single();
    if (error) throw error;
    return mapTodo(data);
  }
);

export const editTodoRemote = createAsyncThunk(
  "todos/edit",
  async ({ id, text, category, priority, dueDate, uid }) => {
    const { data, error } = await supabase
      .from("todos")
      .update({ text, category, priority: priority ?? "none", due_date: dueDate ?? null })
      .eq("id", id)
      .eq("uid", uid)
      .select()
      .single();
    if (error) throw error;
    return mapTodo(data);
  }
);

export const deleteTodoRemote = createAsyncThunk(
  "todos/delete",
  async ({ id, uid }) => {
    const { error } = await supabase
      .from("todos")
      .delete()
      .eq("id", id)
      .eq("uid", uid);
    if (error) throw error;
    return id;
  }
);

export const clearCompletedRemote = createAsyncThunk(
  "todos/clearCompleted",
  async (uid) => {
    const { error } = await supabase
      .from("todos")
      .delete()
      .eq("uid", uid)
      .eq("completed", true);
    if (error) throw error;
    return true;
  }
);

export const loadCategoriesThunk = createAsyncThunk(
  "todos/loadCategories",
  async (uid) => {
    if (!uid) return DEFAULT_CATEGORIES;
    const { data } = await supabase
      .from("categories")
      .select("name")
      .eq("uid", uid);
    const custom = (data || [])
      .map((r) => r.name)
      .filter((n) => !DEFAULT_CATEGORIES.includes(n));
    return [...DEFAULT_CATEGORIES, ...custom];
  }
);

export const addCategoryLocal = createAsyncThunk(
  "todos/addCategory",
  async ({ name, uid }, { getState }) => {
    const cats = getState().todos.categories;
    if (!cats.includes(name)) {
      await supabase.from("categories").insert({ uid, name });
    }
    return [...new Set([...cats, name])];
  }
);

export const deleteCategoryRemote = createAsyncThunk(
  "todos/deleteCategory",
  async ({ category, uid }, { getState }) => {
    await Promise.all([
      supabase.from("todos").delete().eq("uid", uid).eq("category", category),
      supabase.from("categories").delete().eq("uid", uid).eq("name", category),
    ]);
    const cats = getState().todos.categories.filter((c) => c !== category);
    return { category, cats };
  }
);

// ─── Slice ────────────────────────────────────────────────────────────────────

const initialState = {
  items: [],
  sharedItems: [],
  loading: false,
  error: null,
  filter: "all",
  categoryFilter: "all",
  searchQuery: "",
  sortBy: "newest", // 'newest' | 'oldest' | 'priority' | 'dueDate' | 'alpha' | 'manual'
  manualOrder: [],  // array of _id strings for manual drag order
  editingTodo: null,
  deletingTodo: null,
  categories: DEFAULT_CATEGORIES,
};

// Merge incoming items with existing manualOrder: new items not in manualOrder
// get prepended so they appear at top in manual mode too.
function mergeManualOrder(manualOrder, newItems) {
  const existingIds = new Set(manualOrder);
  const newIds = newItems
    .filter((i) => !i.isShared && !existingIds.has(i._id))
    .map((i) => i._id);
  // new items go to the front (they were just added or are newly fetched)
  return [...newIds, ...manualOrder.filter((id) => newItems.some((i) => i._id === id))];
}

const todosSlice = createSlice({
  name: "todos",
  initialState,
  reducers: {
    setFilter(state, { payload }) {
      state.filter = payload;
    },
    setCategoryFilter(state, { payload }) {
      state.categoryFilter = payload;
    },
    setSearchQuery(state, { payload }) {
      state.searchQuery = payload;
    },
    setSortBy(state, { payload }) {
      state.sortBy = payload;
    },
    setManualOrder(state, { payload }) {
      state.manualOrder = payload;
    },
    setEditingTodo(state, { payload }) {
      state.editingTodo = payload;
    },
    clearEditingTodo(state) {
      state.editingTodo = null;
    },
    setDeletingTodo(state, { payload }) {
      state.deletingTodo = payload;
    },
    clearDeletingTodo(state) {
      state.deletingTodo = null;
    },
    optimisticToggle(state, { payload: id }) {
      const own = state.items.find((i) => i._id === id);
      if (own) { own.completed = !own.completed; return; }
      const shared = state.sharedItems.find((i) => i._id === id);
      if (shared) shared.completed = !shared.completed;
    },
    optimisticDelete(state, { payload: id }) {
      state.items = state.items.filter((i) => i._id !== id);
      state.sharedItems = state.sharedItems.filter((i) => i._id !== id);
      state.manualOrder = state.manualOrder.filter((oid) => oid !== id);
    },
    restoreDeletedTodo(state, { payload: todo }) {
      // Put the item back if it was removed by a failed optimistic delete
      if (!todo) return;
      const list = todo.isShared ? 'sharedItems' : 'items';
      if (!state[list].find((i) => i._id === todo._id)) {
        state[list].unshift(todo);
        state[list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      }
      if (!todo.isShared && !state.manualOrder.includes(todo._id)) {
        state.manualOrder.unshift(todo._id);
      }
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchTodos.pending, (s) => {
      s.loading = true;
      s.error = null;
    });
    b.addCase(fetchTodos.fulfilled, (s, { payload }) => {
      s.items = payload || [];
      s.manualOrder = mergeManualOrder(s.manualOrder, s.items);
      s.loading = false;
    });
    b.addCase(fetchTodos.rejected, (s, { error }) => {
      s.loading = false;
      s.error = error.message;
    });

    b.addCase(fetchSharedTodos.fulfilled, (s, { payload }) => {
      s.sharedItems = payload || [];
    });

    b.addCase(addTodoRemote.fulfilled, (s, { payload }) => {
      if (payload) {
        s.items.unshift(payload);
        s.manualOrder = [payload._id, ...s.manualOrder];
      }
    });
    b.addCase(addTodoRemote.rejected, (s, { error }) => {
      s.error = error.message;
    });

    b.addCase(toggleTodoRemote.fulfilled, (s, { payload }) => {
      if (!payload) return;
      const ownIdx = s.items.findIndex((i) => i._id === payload._id);
      if (ownIdx !== -1) { s.items[ownIdx] = payload; return; }
      const sharedIdx = s.sharedItems.findIndex((i) => i._id === payload._id);
      if (sharedIdx !== -1) {
        s.sharedItems[sharedIdx] = {
          ...s.sharedItems[sharedIdx],
          completed: payload.completed,
        };
      }
    });

    b.addCase(editTodoRemote.fulfilled, (s, { payload }) => {
      if (!payload) return;
      const ownIdx = s.items.findIndex((i) => i._id === payload._id);
      if (ownIdx !== -1) { s.items[ownIdx] = payload; s.editingTodo = null; return; }
      const sharedIdx = s.sharedItems.findIndex((i) => i._id === payload._id);
      if (sharedIdx !== -1) {
        s.sharedItems[sharedIdx] = { ...s.sharedItems[sharedIdx], ...payload };
        s.editingTodo = null;
      }
    });

    b.addCase(deleteTodoRemote.fulfilled, (s, { payload }) => {
      s.items = s.items.filter((i) => i._id !== payload);
      s.sharedItems = s.sharedItems.filter((i) => i._id !== payload);
      s.manualOrder = s.manualOrder.filter((id) => id !== payload);
      if (s.deletingTodo?._id === payload) s.deletingTodo = null;
    });

    b.addCase(clearCompletedRemote.fulfilled, (s) => {
      const completedIds = new Set(s.items.filter((i) => i.completed).map((i) => i._id));
      s.items = s.items.filter((i) => !i.completed);
      s.manualOrder = s.manualOrder.filter((id) => !completedIds.has(id));
    });

    b.addCase(loadCategoriesThunk.fulfilled, (s, { payload }) => {
      s.categories = payload;
    });

    b.addCase(addCategoryLocal.fulfilled, (s, { payload }) => {
      s.categories = payload;
    });

    b.addCase(deleteCategoryRemote.fulfilled, (s, { payload }) => {
      s.categories = payload.cats;
      const deletedIds = new Set(s.items.filter((i) => i.category === payload.category).map((i) => i._id));
      s.items = s.items.filter((i) => i.category !== payload.category);
      s.manualOrder = s.manualOrder.filter((id) => !deletedIds.has(id));
      if (s.categoryFilter === payload.category) s.categoryFilter = "all";
    });
  },
});

export const {
  setFilter,
  setCategoryFilter,
  setSearchQuery,
  setSortBy,
  setManualOrder,
  setEditingTodo,
  clearEditingTodo,
  setDeletingTodo,
  clearDeletingTodo,
  optimisticToggle,
  optimisticDelete,
  restoreDeletedTodo,
} = todosSlice.actions;

// ─── Selectors ────────────────────────────────────────────────────────────────

export const selectAllTodos      = (s) => s.todos.items;
export const selectSharedItems   = (s) => s.todos.sharedItems;
export const selectFilter        = (s) => s.todos.filter;
export const selectCategoryFilter = (s) => s.todos.categoryFilter;
export const selectSearchQuery   = (s) => s.todos.searchQuery;
export const selectSortBy        = (s) => s.todos.sortBy;
export const selectManualOrder   = (s) => s.todos.manualOrder;
export const selectStoredCategories = (s) => s.todos.categories;
export const selectEditingTodo   = (s) => s.todos.editingTodo;
export const selectDeletingTodo  = (s) => s.todos.deletingTodo;
export const selectTodosLoading  = (s) => s.todos.loading;
export const selectTodosError    = (s) => s.todos.error;

export const selectCategories = createSelector(
  [selectAllTodos, selectStoredCategories],
  (items, stored) => {
    const fromTodos = [...new Set(items.map((t) => t.category).filter(Boolean))];
    return [...new Set([...DEFAULT_CATEGORIES, ...fromTodos, ...stored])];
  }
);

const PRIORITY_RANK = { high: 0, medium: 1, low: 2, none: 3 };

export const selectFilteredTodos = createSelector(
  [selectAllTodos, selectFilter, selectCategoryFilter, selectSearchQuery, selectSortBy, selectManualOrder],
  (items, filter, categoryFilter, searchQuery, sortBy, manualOrder) => {
    let list =
      categoryFilter === "all"
        ? items
        : items.filter((t) => t.category === categoryFilter);
    if (filter === "active") list = list.filter((t) => !t.completed);
    else if (filter === "completed") list = list.filter((t) => t.completed);
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((t) => t.text.toLowerCase().includes(q));
    }

    if (sortBy === "manual") {
      const orderMap = new Map(manualOrder.map((id, i) => [id, i]));
      return [...list].sort((a, b) => {
        const ai = orderMap.has(a._id) ? orderMap.get(a._id) : Infinity;
        const bi = orderMap.has(b._id) ? orderMap.get(b._id) : Infinity;
        if (ai !== bi) return ai - bi;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
    }
    if (sortBy === "oldest") {
      return [...list].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    }
    if (sortBy === "priority") {
      return [...list].sort((a, b) => {
        const pa = PRIORITY_RANK[a.priority] ?? 3;
        const pb = PRIORITY_RANK[b.priority] ?? 3;
        if (pa !== pb) return pa - pb;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
    }
    if (sortBy === "dueDate") {
      return [...list].sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return new Date(b.createdAt) - new Date(a.createdAt);
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
      });
    }
    if (sortBy === "alpha") {
      return [...list].sort((a, b) => a.text.localeCompare(b.text));
    }
    // default: newest
    return [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
);

export const selectFilteredSharedTodos = createSelector(
  [selectSharedItems, selectFilter, selectCategoryFilter, selectSearchQuery, selectSortBy],
  (sharedItems, filter, categoryFilter, searchQuery, sortBy) => {
    let list =
      categoryFilter === 'all'
        ? sharedItems
        : sharedItems.filter((t) => t.category === categoryFilter);
    if (filter === 'active') list = list.filter((t) => !t.completed);
    else if (filter === 'completed') list = list.filter((t) => t.completed);
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((t) => t.text.toLowerCase().includes(q));
    }
    if (sortBy === 'oldest') {
      return [...list].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    }
    if (sortBy === 'priority') {
      return [...list].sort((a, b) => {
        const pa = PRIORITY_RANK[a.priority] ?? 3;
        const pb = PRIORITY_RANK[b.priority] ?? 3;
        if (pa !== pb) return pa - pb;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
    }
    if (sortBy === 'dueDate') {
      return [...list].sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return new Date(b.createdAt) - new Date(a.createdAt);
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
      });
    }
    if (sortBy === 'alpha') {
      return [...list].sort((a, b) => a.text.localeCompare(b.text));
    }
    return [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
);

export const selectStats = createSelector(
  [selectAllTodos, selectSharedItems],
  (items, sharedItems) => {
    const all = [...items, ...sharedItems];
    return {
      total: all.length,
      active: all.filter((t) => !t.completed).length,
      completed: all.filter((t) => t.completed).length,
    };
  }
);

export const selectOwnStats = createSelector(
  [selectAllTodos],
  (items) => ({
    total: items.length,
    active: items.filter((t) => !t.completed).length,
    completed: items.filter((t) => t.completed).length,
  })
);

export const selectSharedStats = createSelector(
  [selectSharedItems],
  (items) => ({
    total: items.length,
    active: items.filter((t) => !t.completed).length,
    completed: items.filter((t) => t.completed).length,
  })
);

export default todosSlice.reducer;
