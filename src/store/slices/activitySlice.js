import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { supabase } from '../../config/supabase';

// ─── Mapper ───────────────────────────────────────────────────────────────────

const mapActivity = (row) => ({
  id:         row.id,
  actorUid:   row.actor_uid,
  actorEmail: row.actor_email,
  todoId:     row.todo_id,
  todoText:   row.todo_text,
  action:     row.action,
  category:   row.category,
  ownerUid:   row.owner_uid,
  createdAt:  row.created_at,
});

// ─── Thunks ───────────────────────────────────────────────────────────────────

// Fire-and-forget — never rejects so it never blocks the main action
export const logActivityThunk = createAsyncThunk(
  'activity/log',
  async ({ actorUid, actorEmail, todoId, todoText, action, category, ownerUid }) => {
    try {
      await supabase.from('activity_log').insert({
        actor_uid:   actorUid,
        actor_email: actorEmail,
        todo_id:     todoId,
        todo_text:   todoText,
        action,
        category,
        owner_uid:   ownerUid,
      });
    } catch (_) { /* silent */ }
    return null;
  }
);

// Fetch last 30 activity items for a set of owner UIDs
export const fetchActivityThunk = createAsyncThunk(
  'activity/fetch',
  async ({ ownerUids }) => {
    if (!ownerUids?.length) return [];
    const { data } = await supabase
      .from('activity_log')
      .select('*')
      .in('owner_uid', ownerUids)
      .order('created_at', { ascending: false })
      .limit(30);
    return (data || []).map(mapActivity);
  }
);

// ─── Slice ────────────────────────────────────────────────────────────────────

const activitySlice = createSlice({
  name: 'activity',
  initialState: { items: [], loading: false },
  reducers: {
    // Optimistically prepend a new activity entry (so it appears immediately)
    prependActivity(state, { payload }) {
      state.items = [payload, ...state.items].slice(0, 30);
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchActivityThunk.pending,   (s)          => { s.loading = true; });
    b.addCase(fetchActivityThunk.fulfilled, (s, { payload }) => {
      const fetched = payload || [];
      // Keep any optimistic items (numeric string ids from Date.now()) that
      // are not yet in the server response, then append server results.
      const fetchedIds = new Set(fetched.map((i) => i.id));
      const optimistic = s.items.filter(
        (i) => !fetchedIds.has(i.id) && /^\d+$/.test(String(i.id))
      );
      s.items   = [...optimistic, ...fetched].slice(0, 30);
      s.loading = false;
    });
    b.addCase(fetchActivityThunk.rejected,  (s)          => { s.loading = false; });
  },
});

export const { prependActivity } = activitySlice.actions;

export const selectActivityItems   = (s) => s.activity.items;
export const selectActivityLoading = (s) => s.activity.loading;

export default activitySlice.reducer;
