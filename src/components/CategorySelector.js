import React from 'react';
import { ScrollView, TouchableOpacity, Text, View, StyleSheet } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { Feather } from '@expo/vector-icons';
import { setCategoryFilter, selectCategories, selectCategoryFilter, selectStats } from '../store/slices/todosSlice';
import { showCategoryModal } from '../store/slices/uiSlice';
import { Colors, getCategoryColor, getCategoryIconName } from '../constants/colors';

export default function CategorySelector() {
  const dispatch = useDispatch();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const categories = useSelector(selectCategories);
  const selected = useSelector(selectCategoryFilter);
  const { total, active } = useSelector(selectStats);
  const C = isDark ? Colors.dark : Colors.light;
  const done = total - active;

  return (
    <View style={s.wrapper}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {/* All chip */}
        <TouchableOpacity
          style={[s.chip, selected === 'all'
            ? { backgroundColor: C.primary, borderColor: C.primary }
            : { backgroundColor: C.surfaceAlt, borderColor: 'transparent' }]}
          onPress={() => dispatch(setCategoryFilter('all'))}
          activeOpacity={0.75}
        >
          <Feather name="grid" size={12} color={selected === 'all' ? '#fff' : C.foregroundMuted} />
          <Text style={[s.chipText, { color: selected === 'all' ? '#fff' : C.foregroundMuted },
            selected === 'all' && { fontWeight: '700' }]}>All</Text>
          <View style={[s.countBadge, { backgroundColor: selected === 'all' ? 'rgba(255,255,255,0.25)' : C.border }]}>
            <Text style={[s.countText, { color: selected === 'all' ? '#fff' : C.foregroundMuted }]}>{total}</Text>
          </View>
        </TouchableOpacity>

        {/* Category chips */}
        {categories.map((cat) => {
          const isActive = selected === cat;
          const color = getCategoryColor(cat);
          const iconName = getCategoryIconName(cat);
          return (
            <TouchableOpacity
              key={cat}
              style={[s.chip, isActive
                ? { backgroundColor: color, borderColor: color }
                : { backgroundColor: C.surfaceAlt, borderColor: 'transparent' }]}
              onPress={() => dispatch(setCategoryFilter(cat))}
              activeOpacity={0.75}
            >
              <Feather name={iconName} size={12} color={isActive ? '#fff' : C.foregroundMuted} />
              <Text style={[s.chipText, { color: isActive ? '#fff' : C.foregroundMuted },
                isActive && { fontWeight: '700' }]}>{cat}</Text>
            </TouchableOpacity>
          );
        })}

        {/* Add category */}
        <TouchableOpacity
          style={[s.chip, s.addChip, { borderColor: C.border }]}
          onPress={() => dispatch(showCategoryModal())}
          activeOpacity={0.75}
        >
          <Feather name="plus" size={12} color={C.foregroundMuted} />
          <Text style={[s.chipText, { color: C.foregroundMuted }]}>New</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Progress bar */}
      {total > 0 && (
        <View style={s.progressRow}>
          <View style={[s.progressBg, { backgroundColor: C.surfaceAlt }]}>
            <View style={[s.progressFill, {
              backgroundColor: C.success,
              width: `${Math.round((done / total) * 100)}%`,
            }]} />
          </View>
          <Text style={[s.progressText, { color: C.foregroundMuted }]}>
            {done}/{total} done
          </Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: { paddingBottom: 2 },
  row: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1.5, gap: 5,
  },
  addChip: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  chipText: { fontSize: 13, fontWeight: '500', textTransform: 'capitalize' },
  countBadge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, minWidth: 20, alignItems: 'center' },
  countText: { fontSize: 10, fontWeight: '700' },
  progressRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 6, gap: 10 },
  progressBg: { flex: 1, height: 4, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 4 },
  progressText: { fontSize: 11, fontWeight: '600', minWidth: 55, textAlign: 'right' },
});
