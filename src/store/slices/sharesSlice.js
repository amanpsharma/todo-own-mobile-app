import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { supabase } from '../../config/supabase';

// ─── Mapper ──────────────────────────────────────────────────────────────────

const mapShare = (row) => ({
  ownerUid: row.owner_uid,
  ownerEmail: row.owner_email,
  category: row.category,
  viewerEmailLower: row.viewer_email_lower,
  permissions: row.permissions || ['read'],
  createdAt: row.created_at,
});

// ─── Thunks ──────────────────────────────────────────────────────────────────

export const fetchMyShares = createAsyncThunk('shares/fetchMy', async ({ uid } = {}) => {
  if (!uid) return [];
  const { data } = await supabase
    .from('shares')
    .select('*')
    .eq('owner_uid', uid)
    .order('created_at', { ascending: false });
  return (data || []).map(mapShare);
});

export const fetchSharedWithMe = createAsyncThunk('shares/fetchWithMe', async ({ email } = {}) => {
  if (!email) return [];
  const { data } = await supabase
    .from('shares')
    .select('*')
    .eq('viewer_email_lower', email.toLowerCase())
    .order('created_at', { ascending: false });
  return (data || []).map(mapShare);
});

export const createShare = createAsyncThunk(
  'shares/create',
  async ({ category, viewerEmail, permissions, ownerUid, ownerEmail }, { rejectWithValue }) => {
    if (!ownerUid) return rejectWithValue('User not authenticated');
    if (!category) return rejectWithValue('No category selected');

    const viewerEmailLower = viewerEmail.toLowerCase();

    if (ownerEmail && viewerEmailLower === ownerEmail.toLowerCase()) {
      return rejectWithValue("You can't share a category with yourself");
    }

    const { data, error } = await supabase
      .from('shares')
      .insert({
        owner_uid: ownerUid,
        owner_email: ownerEmail,
        category,
        viewer_email_lower: viewerEmailLower,
        permissions,
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return rejectWithValue(`"${category}" is already shared with ${viewerEmail}`);
      }
      return rejectWithValue(error.message);
    }

    return mapShare(data);
  }
);

export const revokeShare = createAsyncThunk(
  'shares/revoke',
  async ({ ownerUid, category, viewerEmail }) => {
    const viewerEmailLower = viewerEmail?.toLowerCase();
    await supabase
      .from('shares')
      .delete()
      .eq('owner_uid', ownerUid)
      .eq('category', category)
      .eq('viewer_email_lower', viewerEmailLower);
    return { ownerUid, category, viewerEmailLower };
  }
);

export const leaveShare = createAsyncThunk(
  'shares/leave',
  async ({ ownerUid, category, viewerEmail }) => {
    const viewerEmailLower = viewerEmail?.toLowerCase();
    await supabase
      .from('shares')
      .delete()
      .eq('owner_uid', ownerUid)
      .eq('category', category)
      .eq('viewer_email_lower', viewerEmailLower);
    return { ownerUid, category, viewerEmailLower };
  }
);

// ─── Slice ────────────────────────────────────────────────────────────────────

const sharesSlice = createSlice({
  name: 'shares',
  initialState: {
    myShares: [],
    sharedWithMe: [],
    loading: false,
    error: null,
  },
  reducers: {
    clearSharesError(state) {
      state.error = null;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchMyShares.pending, (s) => {
      s.loading = true;
    });
    b.addCase(fetchMyShares.fulfilled, (s, { payload }) => {
      s.myShares = payload || [];
      s.loading = false;
    });
    b.addCase(fetchMyShares.rejected, (s) => {
      s.loading = false;
    });

    b.addCase(fetchSharedWithMe.fulfilled, (s, { payload }) => {
      s.sharedWithMe = payload || [];
    });

    b.addCase(createShare.pending, (s) => {
      s.loading = true;
    });
    b.addCase(createShare.fulfilled, (s, { payload }) => {
      s.myShares = [payload, ...s.myShares];
      s.loading = false;
    });
    b.addCase(createShare.rejected, (s, { payload }) => {
      s.error = payload;
      s.loading = false;
    });

    b.addCase(revokeShare.fulfilled, (s, { payload }) => {
      s.myShares = s.myShares.filter(
        (sh) =>
          !(
            sh.ownerUid === payload.ownerUid &&
            sh.category === payload.category &&
            sh.viewerEmailLower === payload.viewerEmailLower
          )
      );
    });

    b.addCase(leaveShare.fulfilled, (s, { payload }) => {
      s.sharedWithMe = s.sharedWithMe.filter(
        (sh) => !(sh.ownerUid === payload.ownerUid && sh.category === payload.category)
      );
    });
  },
});

export const { clearSharesError } = sharesSlice.actions;

export const selectMyShares = (s) => s.shares.myShares;
export const selectSharedWithMe = (s) => s.shares.sharedWithMe;
export const selectSharesLoading = (s) => s.shares.loading;
export const selectSharesError = (s) => s.shares.error;

export default sharesSlice.reducer;
