import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Modal, KeyboardAvoidingView, Platform, Pressable,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useUser } from '@clerk/clerk-expo';
import { Feather } from '@expo/vector-icons';
import {
  editTodoRemote, clearEditingTodo,
  selectEditingTodo, selectCategories,
} from '../store/slices/todosSlice';
import { hideEditTodoModal, showToast } from '../store/slices/uiSlice';
import {
  Colors, getCategoryColor, getCategoryIconName, PRIORITY_CONFIG,
} from '../constants/colors';
import DueDatePicker from './DueDatePicker';

const MAX_CHARS = 300;

export default function EditTodoModal() {
  const [text, setText] = useState('');
  const [category, setCategory] = useState('general');
  const [priority, setPriority] = useState('none');
  const [dueDate, setDueDate] = useState(null);
  const [focused, setFocused] = useState(false);

  const dispatch = useDispatch();
  const { user } = useUser();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const isVisible = useSelector((s) => s.ui.showEditTodoModal);
  const editingTodo = useSelector(selectEditingTodo);
  const categories = useSelector(selectCategories);
  const C = isDark ? Colors.dark : Colors.light;

  useEffect(() => {
    if (editingTodo) {
      setText(editingTodo.text);
      setCategory(editingTodo.category || 'general');
      setPriority(editingTodo.priority || 'none');
      setDueDate(editingTodo.dueDate || null);
    }
  }, [editingTodo]);

  const close = () => {
    dispatch(hideEditTodoModal());
    dispatch(clearEditingTodo());
    setFocused(false);
  };

  const handleSave = () => {
    const t = text.trim();
    if (!t || !editingTodo) return;
    dispatch(editTodoRemote({ id: editingTodo._id, text: t, category, priority, dueDate, uid: editingTodo.uid || user?.id }));
    dispatch(showToast({ message: 'Todo updated!', type: 'success' }));
    close();
  };

  if (!editingTodo) return null;

  const canSave = text.trim().length > 0;
  const remaining = MAX_CHARS - text.length;
  const nearLimit = remaining <= 50;

  return (
    <Modal visible={isVisible} transparent animationType="slide" onRequestClose={close}>
      <View style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[s.sheet, { backgroundColor: C.background, borderTopColor: C.border }]}>
            <View style={[s.handle, { backgroundColor: C.border }]} />

            <View style={s.headerRow}>
              <Text style={[s.title, { color: C.foreground }]}>Edit Task</Text>
              <TouchableOpacity style={[s.closeIcon, { backgroundColor: C.surfaceAlt }]} onPress={close}>
                <Feather name="x" size={14} color={C.foregroundMuted} />
              </TouchableOpacity>
            </View>

            {/* Text input */}
            <View style={[s.inputWrap, { borderColor: focused ? C.borderFocus : C.border, backgroundColor: C.surface }]}>
              <Feather name={getCategoryIconName(category)} size={18} color={getCategoryColor(category)} style={{ marginTop: 2 }} />
              <TextInput
                style={[s.input, { color: C.foreground }]}
                placeholder="What needs to be done?"
                placeholderTextColor={C.foregroundMuted}
                value={text}
                onChangeText={(v) => setText(v.slice(0, MAX_CHARS))}
                multiline
                autoFocus
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
              />
              {nearLimit && (
                <Text style={[s.charCount, { color: remaining <= 10 ? C.danger : C.foregroundMuted }]}>
                  {remaining}
                </Text>
              )}
            </View>

            {/* Priority */}
            <Text style={[s.sectionLabel, { color: C.foregroundMuted }]}>Priority</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.priorityRow} style={{ marginBottom: 14 }}>
              {Object.entries(PRIORITY_CONFIG).map(([key, cfg]) => {
                const isActive = priority === key;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[
                      s.priorityChip,
                      {
                        backgroundColor: isActive ? cfg.color + '22' : C.surfaceAlt,
                        borderColor: isActive ? cfg.color : 'transparent',
                      },
                    ]}
                    onPress={() => setPriority(key)}
                    activeOpacity={0.75}
                  >
                    <View style={[s.priorityDot, { backgroundColor: cfg.color }]} />
                    <Text style={[s.priorityText, { color: isActive ? cfg.color : C.foregroundMuted }]}>
                      {cfg.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Due date */}
            <DueDatePicker value={dueDate} onChange={setDueDate} isDark={isDark} />

            {/* Category */}
            <Text style={[s.sectionLabel, { color: C.foregroundMuted, marginTop: 14 }]}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cats}>
              {categories.map((cat) => {
                const isActive = category === cat;
                const color = getCategoryColor(cat);
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[s.catChip, { backgroundColor: isActive ? color : C.surfaceAlt, borderColor: isActive ? color : 'transparent' }]}
                    onPress={() => setCategory(cat)}
                    activeOpacity={0.75}
                  >
                    <Feather name={getCategoryIconName(cat)} size={11} color={isActive ? '#fff' : C.foregroundMuted} />
                    <Text style={[s.catText, { color: isActive ? '#fff' : C.foregroundMuted }]}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={s.buttons}>
              <TouchableOpacity style={[s.btn, { backgroundColor: C.surfaceAlt }]} onPress={close} activeOpacity={0.75}>
                <Text style={[s.btnText, { color: C.foregroundMuted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.btn, { backgroundColor: C.primary }, !canSave && { opacity: 0.45 }]}
                onPress={handleSave} disabled={!canSave} activeOpacity={0.85}
              >
                <Text style={[s.btnText, { color: '#fff' }]}>Save Changes</Text>
              </TouchableOpacity>
            </View>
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
  inputWrap: {
    flexDirection: 'row', alignItems: 'flex-start', borderWidth: 1.5, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 18, gap: 10, minHeight: 80,
  },
  input: { flex: 1, fontSize: 15, fontWeight: '500', lineHeight: 22, textAlignVertical: 'top' },
  charCount: { fontSize: 11, fontWeight: '600', alignSelf: 'flex-end', paddingBottom: 2 },
  sectionLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  priorityRow: { gap: 8, paddingBottom: 4 },
  priorityChip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1.5, gap: 6,
  },
  priorityDot: { width: 7, height: 7, borderRadius: 4 },
  priorityText: { fontSize: 13, fontWeight: '600' },
  cats: { gap: 8, paddingBottom: 4 },
  catChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, gap: 5 },
  catText: { fontSize: 13, fontWeight: '600', textTransform: 'capitalize' },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 20 },
  btn: { flex: 1, paddingVertical: 15, borderRadius: 14, alignItems: 'center' },
  btnText: { fontSize: 15, fontWeight: '700' },
});
