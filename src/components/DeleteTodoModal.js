import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useUser } from "@clerk/clerk-expo";
import { Feather } from "@expo/vector-icons";
import {
  deleteTodoRemote,
  selectDeletingTodo,
  clearDeletingTodo,
} from "../store/slices/todosSlice";
import { hideDeleteTodoModal, showToast } from "../store/slices/uiSlice";
import { Colors } from "../constants/colors";

export default function DeleteTodoModal() {
  const dispatch = useDispatch();
  const { user } = useUser();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const isVisible = useSelector((s) => s.ui.showDeleteTodoModal);
  const deletingTodo = useSelector(selectDeletingTodo);
  const C = isDark ? Colors.dark : Colors.light;

  const close = () => {
    dispatch(hideDeleteTodoModal());
    dispatch(clearDeletingTodo());
  };

  const handleConfirm = () => {
    if (!deletingTodo) return;
    dispatch(deleteTodoRemote({ id: deletingTodo._id, uid: deletingTodo.uid || user?.id }));
    dispatch(showToast({ message: "Todo deleted", type: "info" }));
    close();
  };

  if (!deletingTodo) return null;

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <View style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        <View
          style={[
            s.card,
            { backgroundColor: C.background, borderColor: C.border },
          ]}
        >
          <View style={[s.iconWrap, { backgroundColor: C.dangerLight }]}>
            <Feather name="trash-2" size={18} color={C.danger} />
          </View>
          <Text style={[s.title, { color: C.foreground }]}>Delete task?</Text>
          <Text style={[s.subtitle, { color: C.foregroundMuted }]}>
            This cannot be undone. "{deletingTodo.text}" will be removed.
          </Text>

          <View style={s.buttons}>
            <TouchableOpacity
              style={[s.btn, { backgroundColor: C.surfaceAlt }]}
              onPress={close}
              activeOpacity={0.8}
            >
              <Text style={[s.btnText, { color: C.foregroundMuted }]}>
                Cancel
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.btn, { backgroundColor: C.danger }]}
              onPress={handleConfirm}
              activeOpacity={0.85}
            >
              <Text style={[s.btnText, { color: "#fff" }]}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  title: { fontSize: 18, fontWeight: "800", marginBottom: 6 },
  subtitle: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  buttons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 18,
    width: "100%",
  },
  btn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  btnText: { fontSize: 14, fontWeight: "700" },
});
