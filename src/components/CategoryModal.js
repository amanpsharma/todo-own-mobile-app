import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Alert,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useUser } from '@clerk/clerk-expo';
import { Feather } from '@expo/vector-icons';
import {
  addCategoryLocal,
  deleteCategoryRemote,
  selectCategories,
  selectAllTodos,
} from '../store/slices/todosSlice';
import { hideCategoryModal, showToast } from '../store/slices/uiSlice';
import { Colors, getCategoryColor, getCategoryIconName } from '../constants/colors';

export default function CategoryModal() {
  const [name, setName] = useState('');
  const [focused, setFocused] = useState(false);
  const dispatch = useDispatch();
  const { user } = useUser();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const isVisible = useSelector((s) => s.ui.showCategoryModal);
  const categories = useSelector(selectCategories);
  const allTodos = useSelector(selectAllTodos);
  const C = isDark ? Colors.dark : Colors.light;

  const DEFAULT = ['general', 'work', 'personal', 'shopping', 'urgent'];

  const close = () => {
    dispatch(hideCategoryModal());
    setName('');
    setFocused(false);
  };

  const handleAdd = () => {
    const n = name.trim().toLowerCase().replace(/[^a-z0-9\s-]/g, '');
    if (!n) return;
    if (categories.includes(n)) {
      dispatch(showToast({ message: 'Category already exists', type: 'error' }));
      return;
    }
    dispatch(addCategoryLocal({ name: n, uid: user?.id }));
    dispatch(showToast({ message: `"${n}" added`, type: 'success' }));
    setName('');
  };

  const handleDelete = (cat) => {
    if (DEFAULT.includes(cat)) {
      dispatch(showToast({ message: "Can't delete default category", type: 'error' }));
      return;
    }
    const count = allTodos.filter((t) => t.category === cat).length;
    const todoNote = count > 0
      ? `\n\n${count} task${count > 1 ? 's' : ''} in this category will also be deleted.`
      : '';
    Alert.alert(
      `Delete "${cat}"?`,
      `This category will be permanently removed.${todoNote}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            dispatch(deleteCategoryRemote({ category: cat, uid: user?.id }));
            dispatch(showToast({ message: `"${cat}" deleted`, type: 'info' }));
          },
        },
      ]
    );
  };

  return (
    <Modal visible={isVisible} transparent animationType="slide" onRequestClose={close}>
      <View style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[s.sheet, { backgroundColor: C.background, borderTopColor: C.border }]}>
            <View style={[s.handle, { backgroundColor: C.border }]} />

            <View style={s.headerRow}>
              <Text style={[s.title, { color: C.foreground }]}>Categories</Text>
              <TouchableOpacity style={[s.closeIcon, { backgroundColor: C.surfaceAlt }]} onPress={close}>
                <Feather name="x" size={14} color={C.foregroundMuted} />
              </TouchableOpacity>
            </View>

            {/* Add new row */}
            <View style={[s.addRow, { borderColor: focused ? C.borderFocus : C.border, backgroundColor: C.surface }]}>
              <Feather name="plus" size={18} color={C.foregroundMuted} />
              <TextInput
                style={[s.addInput, { color: C.foreground, flex: 1 }]}
                placeholder="New category name…"
                placeholderTextColor={C.foregroundMuted}
                value={name}
                onChangeText={setName}
                onSubmitEditing={handleAdd}
                returnKeyType="done"
                autoCapitalize="none"
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
              />
              <TouchableOpacity
                style={[s.addBtn, { backgroundColor: name.trim() ? C.primary : C.surfaceAlt }]}
                onPress={handleAdd}
                disabled={!name.trim()}
                activeOpacity={0.85}
              >
                <Text style={[s.addBtnText, { color: name.trim() ? '#fff' : C.foregroundMuted }]}>Add</Text>
              </TouchableOpacity>
            </View>

            <Text style={[s.sectionLabel, { color: C.foregroundMuted }]}>All categories</Text>

            <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
              {categories.map((cat) => {
                const color = getCategoryColor(cat);
                const iconName = getCategoryIconName(cat);
                const isDefault = DEFAULT.includes(cat);
                return (
                  <View key={cat} style={[s.catRow, { borderBottomColor: C.border }]}>
                    <View style={[s.catIconWrap, { backgroundColor: color + '22' }]}>
                      <Feather name={iconName} size={14} color={color} />
                    </View>
                    <Text style={[s.catName, { color: C.foreground }]}>{cat}</Text>
                    {isDefault ? (
                      <View style={[s.defaultBadge, { backgroundColor: C.surfaceAlt }]}>
                        <Text style={[s.defaultText, { color: C.foregroundMuted }]}>default</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={[s.deleteBtn, { backgroundColor: C.dangerLight }]}
                        onPress={() => handleDelete(cat)}
                        activeOpacity={0.75}
                      >
                        <Feather name="trash-2" size={13} color={C.danger} />
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </ScrollView>

            <TouchableOpacity style={[s.doneBtn, { backgroundColor: C.primary }]} onPress={close} activeOpacity={0.85}>
              <Text style={s.doneBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 44, borderTopWidth: 1 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 18 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  closeIcon: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  addRow: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 14,
    paddingHorizontal: 12, paddingVertical: 8, marginBottom: 20, gap: 8,
  },
  addInput: { fontSize: 14, fontWeight: '500', paddingVertical: 6 },
  addBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  addBtnText: { fontWeight: '700', fontSize: 13 },
  sectionLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 },
  catRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, gap: 10 },
  catIconWrap: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  catName: { flex: 1, fontSize: 15, fontWeight: '500', textTransform: 'capitalize' },
  deleteBtn: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  defaultBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  defaultText: { fontSize: 11, fontWeight: '500' },
  doneBtn: { marginTop: 20, paddingVertical: 15, borderRadius: 14, alignItems: 'center' },
  doneBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
