import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Modal, Pressable } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useUser } from '@clerk/clerk-expo';
import { Feather } from '@expo/vector-icons';
import {
  setFilter,
  setSortBy,
  clearCompletedRemote,
  selectFilter,
  selectSortBy,
  selectOwnStats,
  selectSharedStats,
} from '../store/slices/todosSlice';
import { showToast } from '../store/slices/uiSlice';
import { Colors } from '../constants/colors';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'completed', label: 'Done' },
];

const SORT_OPTIONS = [
  { key: 'newest',   label: 'Newest first',   icon: 'arrow-down' },
  { key: 'oldest',   label: 'Oldest first',   icon: 'arrow-up' },
  { key: 'priority', label: 'By priority',    icon: 'alert-circle' },
  { key: 'dueDate',  label: 'By due date',    icon: 'calendar' },
  { key: 'alpha',    label: 'Alphabetical',   icon: 'type' },
  { key: 'manual',   label: 'Manual order',   icon: 'menu' },
];

export default function FiltersBar() {
  const dispatch = useDispatch();
  const { user } = useUser();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const activeTab = useSelector((s) => s.ui.activeTab);
  const current = useSelector(selectFilter);
  const sortBy = useSelector(selectSortBy);
  const ownStats = useSelector(selectOwnStats);
  const sharedStats = useSelector(selectSharedStats);
  const { total, active, completed } = activeTab === 'shared' ? sharedStats : ownStats;
  const C = isDark ? Colors.dark : Colors.light;
  const [sortMenuVisible, setSortMenuVisible] = useState(false);

  const getCount = (key) =>
    key === 'all' ? total : key === 'active' ? active : completed;

  const handleClear = () => {
    if (completed === 0) {
      dispatch(showToast({ message: 'No completed todos', type: 'info' }));
      return;
    }
    Alert.alert(
      'Clear completed?',
      `This will permanently delete ${completed} completed task${completed > 1 ? 's' : ''}. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Delete ${completed}`,
          style: 'destructive',
          onPress: () => {
            dispatch(clearCompletedRemote(user?.id));
            dispatch(showToast({ message: `Cleared ${completed} task${completed > 1 ? 's' : ''}`, type: 'success' }));
          },
        },
      ]
    );
  };

  const currentSort = SORT_OPTIONS.find((o) => o.key === sortBy) || SORT_OPTIONS[0];

  return (
    <>
      <View style={[s.wrapper, { borderBottomColor: C.border }]}>
        {/* Filter pills */}
        <View style={[s.pillGroup, { backgroundColor: C.surfaceAlt }]}>
          {FILTERS.map(({ key, label }) => {
            const isActive = current === key;
            const count = getCount(key);
            return (
              <TouchableOpacity
                key={key}
                style={[s.pill, isActive && { backgroundColor: C.surface }]}
                onPress={() => dispatch(setFilter(key))}
                activeOpacity={0.7}
              >
                <Text style={[s.pillText, { color: isActive ? C.foreground : C.foregroundMuted },
                  isActive && { fontWeight: '700' }]}>
                  {label}
                </Text>
                {count > 0 && (
                  <View style={[s.badge, { backgroundColor: isActive ? C.primary : C.border }]}>
                    <Text style={[s.badgeText, { color: isActive ? '#fff' : C.foregroundMuted }]}>
                      {count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Sort button */}
        <TouchableOpacity
          style={[s.sortBtn, { backgroundColor: C.surfaceAlt, borderColor: C.border }]}
          onPress={() => setSortMenuVisible(true)}
          activeOpacity={0.75}
        >
          <Feather name={currentSort.icon} size={13} color={C.primary} />
        </TouchableOpacity>

        {/* Clear completed — own tasks only */}
        {activeTab !== 'shared' && completed > 0 && (
          <TouchableOpacity
            style={[s.clearBtn, { backgroundColor: C.dangerLight }]}
            onPress={handleClear}
            activeOpacity={0.8}
          >
            <Text style={[s.clearText, { color: C.danger }]}>Clear {completed}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Sort menu */}
      <Modal visible={sortMenuVisible} transparent animationType="fade" onRequestClose={() => setSortMenuVisible(false)}>
        <Pressable style={s.menuOverlay} onPress={() => setSortMenuVisible(false)}>
          <Pressable style={[s.menuCard, { backgroundColor: C.surface, borderColor: C.border }]} onPress={() => {}}>
            <Text style={[s.menuTitle, { color: C.foreground }]}>Sort tasks</Text>
            {SORT_OPTIONS.map((opt) => {
              const isActive = sortBy === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[s.menuItem, isActive && { backgroundColor: C.primaryLight }]}
                  onPress={() => { dispatch(setSortBy(opt.key)); setSortMenuVisible(false); }}
                  activeOpacity={0.75}
                >
                  <View style={[s.menuIcon, { backgroundColor: isActive ? C.primary : C.surfaceAlt }]}>
                    <Feather name={opt.icon} size={13} color={isActive ? '#fff' : C.foregroundMuted} />
                  </View>
                  <Text style={[s.menuItemText, { color: isActive ? C.primary : C.foreground }]}>{opt.label}</Text>
                  {isActive && <Feather name="check" size={14} color={C.primary} />}
                </TouchableOpacity>
              );
            })}
            {sortBy === 'manual' && (
              <Text style={[s.menuHint, { color: C.foregroundMuted }]}>
                Use the ↑ ↓ buttons on each task to reorder
              </Text>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  pillGroup: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    flex: 1,
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 9,
    gap: 5,
  },
  pillText: { fontSize: 13, fontWeight: '500' },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    minWidth: 20,
    alignItems: 'center',
  },
  badgeText: { fontSize: 10, fontWeight: '700' },
  sortBtn: {
    width: 36, height: 36, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1,
  },
  clearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  clearText: { fontSize: 13, fontWeight: '600' },

  menuOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center', alignItems: 'center', padding: 24,
  },
  menuCard: {
    width: '100%', maxWidth: 320, borderRadius: 20, borderWidth: 1,
    padding: 16, gap: 4,
  },
  menuTitle: { fontSize: 16, fontWeight: '800', marginBottom: 8, paddingHorizontal: 4 },
  menuItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10, paddingHorizontal: 10, borderRadius: 12,
  },
  menuIcon: { width: 28, height: 28, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  menuItemText: { flex: 1, fontSize: 14, fontWeight: '600' },
  menuHint: { fontSize: 12, textAlign: 'center', marginTop: 8, paddingHorizontal: 4, lineHeight: 17 },
});
