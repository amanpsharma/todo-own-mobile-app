import React, { useState, useRef } from "react";
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  ScrollView,
  StyleSheet,
  Keyboard,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useUser } from "@clerk/clerk-expo";
import { Feather } from "@expo/vector-icons";
import {
  addTodoRemote,
  selectCategories,
  selectCategoryFilter,
} from "../store/slices/todosSlice";
import { showToast } from "../store/slices/uiSlice";
import {
  Colors,
  getCategoryColor,
  getCategoryIconName,
  PRIORITY_CONFIG,
} from "../constants/colors";
import DueDatePicker from "./DueDatePicker";

const MAX_CHARS = 300;

export default function AddTodoForm() {
  const [text, setText] = useState("");
  const [category, setCategory] = useState("general");
  const [priority, setPriority] = useState("none");
  const [dueDate, setDueDate] = useState(null);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);

  const dispatch = useDispatch();
  const { user } = useUser();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const categories = useSelector(selectCategories);
  const activeCategory = useSelector(selectCategoryFilter);
  const C = isDark ? Colors.dark : Colors.light;

  React.useEffect(() => {
    if (activeCategory && activeCategory !== "all") setCategory(activeCategory);
  }, [activeCategory]);

  const handleAdd = async () => {
    const t = text.trim();
    if (!t) {
      dispatch(showToast({ message: "Please enter something", type: "error" }));
      return;
    }
    Keyboard.dismiss();
    try {
      await dispatch(addTodoRemote({ text: t, category, priority, dueDate, uid: user?.id })).unwrap();
      setText("");
      setPriority("none");
      setDueDate(null);
      dispatch(showToast({ message: "Todo added!", type: "success" }));
    } catch (err) {
      dispatch(showToast({ message: err?.message || "Failed to add todo", type: "error" }));
    }
  };

  const canAdd = text.trim().length > 0;
  const remaining = MAX_CHARS - text.length;
  const nearLimit = remaining <= 50;

  return (
    <View
      style={[
        s.card,
        { backgroundColor: C.surface, borderColor: focused ? C.borderFocus : C.border },
      ]}
    >
      {/* Input row */}
      <View style={s.inputRow}>
        <Feather name={getCategoryIconName(category)} size={18} color={getCategoryColor(category)} />
        <TextInput
          ref={inputRef}
          style={[s.input, { color: C.foreground }]}
          placeholder="Add a new task..."
          placeholderTextColor={C.foregroundSubtle || C.foregroundMuted}
          value={text}
          onChangeText={(v) => setText(v.slice(0, MAX_CHARS))}
          onSubmitEditing={handleAdd}
          returnKeyType="done"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {nearLimit && (
          <Text style={[s.charCount, { color: remaining <= 10 ? C.danger : C.foregroundMuted }]}>
            {remaining}
          </Text>
        )}
        <TouchableOpacity
          style={[s.addBtn, { backgroundColor: canAdd ? C.primary : C.surfaceAlt }]}
          onPress={handleAdd}
          disabled={!canAdd}
          activeOpacity={0.85}
        >
          <Feather name="plus" size={20} color={canAdd ? "#fff" : C.foregroundMuted} />
        </TouchableOpacity>
      </View>

      {/* Priority row */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.row}
        style={s.rowScroll}
      >
        <Text style={[s.rowLabel, { color: C.foregroundMuted }]}>Priority:</Text>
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
      <View style={s.dueDateWrap}>
        <DueDatePicker value={dueDate} onChange={setDueDate} isDark={isDark} />
      </View>

      {/* Category chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.cats}
        style={s.catsScroll}
      >
        {categories.map((cat) => {
          const active = category === cat;
          const color = getCategoryColor(cat);
          return (
            <TouchableOpacity
              key={cat}
              style={[
                s.catChip,
                {
                  backgroundColor: active ? color : C.surfaceAlt,
                  borderColor: active ? color : "transparent",
                },
              ]}
              onPress={() => setCategory(cat)}
              activeOpacity={0.75}
            >
              <Feather name={getCategoryIconName(cat)} size={11} color={active ? "#fff" : C.foregroundMuted} />
              <Text style={[s.catText, { color: active ? "#fff" : C.foregroundMuted }]}>{cat}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1.5,
    paddingTop: 12,
    paddingBottom: 8,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 10,
  },
  input: { flex: 1, fontSize: 15, paddingVertical: 10, fontWeight: "500" },
  charCount: { fontSize: 11, fontWeight: '600', minWidth: 24, textAlign: 'right' },
  addBtn: { width: 36, height: 36, borderRadius: 11, justifyContent: "center", alignItems: "center" },
  rowScroll: { marginTop: 6 },
  row: { paddingHorizontal: 12, paddingBottom: 2, gap: 6, alignItems: 'center' },
  rowLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  priorityChip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 20, borderWidth: 1.5, gap: 5,
  },
  priorityDot: { width: 7, height: 7, borderRadius: 4 },
  priorityText: { fontSize: 12, fontWeight: '600' },
  dueDateWrap: { paddingHorizontal: 12, paddingTop: 6 },
  catsScroll: { marginTop: 6 },
  cats: { paddingHorizontal: 12, paddingBottom: 4, gap: 6 },
  catChip: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 20, borderWidth: 1.5, gap: 4,
  },
  catText: { fontSize: 12, fontWeight: "600", textTransform: "capitalize" },
});
