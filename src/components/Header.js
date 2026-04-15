import { useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useClerk } from "@clerk/clerk-expo";
import { Feather } from "@expo/vector-icons";
import { toggleDarkModeThunk, showShareModal } from "../store/slices/uiSlice";
import { Colors } from "../constants/colors";

export default function Header({ user, onSearchPress, searchActive }) {
  const [menuVisible, setMenuVisible] = useState(false);
  const dispatch = useDispatch();
  const { signOut } = useClerk();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const C = isDark ? Colors.dark : Colors.light;

  const displayName =
    user?.fullName || user?.primaryEmailAddress?.emailAddress || "?";
  const firstName = user?.firstName || displayName.split(" ")[0] || "?";
  const email = user?.primaryEmailAddress?.emailAddress || "";
  const photoURL = user?.imageUrl;
  const initial = displayName[0]?.toUpperCase() || "?";

  const handleSignOut = async () => {
    setMenuVisible(false);
    await signOut();
  };

  return (
    <>
      <View
        style={[
          s.header,
          { backgroundColor: C.surface, borderBottomColor: C.border },
        ]}
      >
        {/* Brand */}
        <View style={s.brand}>
          <View style={[s.logoBox, { backgroundColor: C.primary }]}>
            <Feather name="check" size={18} color="#fff" />
          </View>
          <View>
            <Text style={[s.appName, { color: C.foreground }]}>ClearPath</Text>
            <Text style={[s.greeting, { color: C.foregroundMuted }]}>
              Hey, {firstName}
            </Text>
          </View>
        </View>

        {/* Right actions */}
        <View style={s.right}>
          <TouchableOpacity
            style={[
              s.iconBtn,
              { backgroundColor: searchActive ? C.primaryLight : C.surfaceAlt },
            ]}
            onPress={onSearchPress}
            activeOpacity={0.75}
          >
            <Feather
              name="search"
              size={16}
              color={searchActive ? C.primary : C.foregroundMuted}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.iconBtn, { backgroundColor: C.surfaceAlt }]}
            onPress={() => dispatch(showShareModal())}
            activeOpacity={0.75}
          >
            <Feather name="share-2" size={16} color={C.foregroundMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.iconBtn, { backgroundColor: C.surfaceAlt }]}
            onPress={() => dispatch(toggleDarkModeThunk())}
            activeOpacity={0.75}
          >
            <Feather
              name={isDark ? "sun" : "moon"}
              size={16}
              color={C.foregroundMuted}
            />
          </TouchableOpacity>

          {/* Avatar — tap to open menu */}
          <TouchableOpacity
            style={s.avatarWrap}
            onPress={() => setMenuVisible(true)}
            activeOpacity={0.85}
          >
            {photoURL ? (
              <Image source={{ uri: photoURL }} style={s.avatar} />
            ) : (
              <View style={[s.avatarFallback, { backgroundColor: C.primary }]}>
                <Text style={s.avatarLetter}>{initial}</Text>
              </View>
            )}
            <View style={[s.onlineDot, { borderColor: C.surface }]} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Profile dropdown */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <Pressable style={s.backdrop} onPress={() => setMenuVisible(false)}>
          <View
            style={[
              s.menu,
              { backgroundColor: C.surface, borderColor: C.border },
            ]}
          >
            {/* User info */}
            <View style={s.menuUser}>
              {photoURL ? (
                <Image source={{ uri: photoURL }} style={s.menuAvatar} />
              ) : (
                <View
                  style={[s.menuAvatarFallback, { backgroundColor: C.primary }]}
                >
                  <Text style={s.menuAvatarLetter}>{initial}</Text>
                </View>
              )}
              <View style={s.menuUserInfo}>
                <Text
                  style={[s.menuName, { color: C.foreground }]}
                  numberOfLines={1}
                >
                  {displayName}
                </Text>
                {email ? (
                  <Text
                    style={[s.menuEmail, { color: C.foregroundMuted }]}
                    numberOfLines={1}
                  >
                    {email}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={[s.menuDivider, { backgroundColor: C.border }]} />

            {/* Sign out */}
            <TouchableOpacity
              style={[s.menuItem, { backgroundColor: C.dangerLight }]}
              onPress={handleSignOut}
              activeOpacity={0.8}
            >
              <Feather name="log-out" size={16} color={C.danger} />
              <Text style={[s.menuItemText, { color: C.danger }]}>
                Sign Out
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  appName: { fontSize: 17, fontWeight: "800", letterSpacing: -0.4 },
  greeting: { fontSize: 12, fontWeight: "500", marginTop: 1 },

  right: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },

  avatarWrap: { position: "relative" },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  avatarFallback: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarLetter: { color: "#fff", fontSize: 14, fontWeight: "700" },
  onlineDot: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#10b981",
    borderWidth: 2,
  },

  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.25)",
    justifyContent: "flex-start",
    alignItems: "flex-end",
    paddingTop: 60,
    paddingRight: 12,
  },
  menu: {
    width: 240,
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  menuUser: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 10,
  },
  menuAvatar: { width: 42, height: 42, borderRadius: 21 },
  menuAvatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
  },
  menuAvatarLetter: { color: "#fff", fontSize: 16, fontWeight: "700" },
  menuUserInfo: { flex: 1 },
  menuName: { fontSize: 14, fontWeight: "700" },
  menuEmail: { fontSize: 12, marginTop: 2 },
  menuDivider: { height: 1 },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 10,
  },
  menuItemText: { fontSize: 14, fontWeight: "700" },
});
