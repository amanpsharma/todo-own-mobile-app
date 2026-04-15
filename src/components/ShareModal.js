import { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Share,
} from 'react-native';
import * as Linking from 'expo-linking';
import { useDispatch, useSelector } from 'react-redux';
import { useUser } from '@clerk/clerk-expo';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../config/supabase';
import { hideShareModal, showToast } from '../store/slices/uiSlice';
import {
  createShare,
  fetchMyShares,
  fetchSharedWithMe,
  revokeShare,
  leaveShare,
  selectMyShares,
  selectSharedWithMe,
  selectSharesLoading,
} from '../store/slices/sharesSlice';
import { selectCategoryFilter } from '../store/slices/todosSlice';
import { Colors, getCategoryColor, getCategoryIconName } from '../constants/colors';

const PERMISSIONS = [
  { key: 'read',   label: 'Read',   iconName: 'eye' },
  { key: 'write',  label: 'Write',  iconName: 'edit-2' },
  { key: 'edit',   label: 'Edit',   iconName: 'edit' },
  { key: 'delete', label: 'Delete', iconName: 'trash-2' },
];

export default function ShareModal() {
  const [tab, setTab] = useState('share');
  const [email, setEmail] = useState('');
  const [perms, setPerms] = useState(['read']);
  const [emailFocused, setEmailFocused] = useState(false);
  const [shareLink, setShareLink] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);

  const dispatch = useDispatch();
  const { user } = useUser();
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const isVisible = useSelector((s) => s.ui.showShareModal);
  const categoryFilter = useSelector(selectCategoryFilter);
  const myShares = useSelector(selectMyShares);
  const sharedWithMe = useSelector(selectSharedWithMe);
  const loading = useSelector(selectSharesLoading);
  const C = isDark ? Colors.dark : Colors.light;

  const category = categoryFilter !== 'all' ? categoryFilter : null;

  useEffect(() => {
    if (isVisible && user) {
      dispatch(fetchMyShares({ uid: user.id }));
      dispatch(fetchSharedWithMe({ email: user.primaryEmailAddress?.emailAddress }));
    }
  }, [isVisible, user, dispatch]);

  const close = () => {
    dispatch(hideShareModal());
    setEmail('');
    setPerms(['read']);
    setTab('share');
    setEmailFocused(false);
    setShareLink('');
  };

  const handleGetLink = async () => {
    if (!category) return;
    setLinkLoading(true);
    try {
      const { data, error } = await supabase
        .from('share_links')
        .upsert(
          { owner_uid: user?.id, owner_email: user?.primaryEmailAddress?.emailAddress, category },
          { onConflict: 'owner_uid,category' }
        )
        .select()
        .single();
      if (error) throw error;
      setShareLink(Linking.createURL(`/shared/${data.token}`));
    } catch {
      dispatch(showToast({ message: 'Failed to generate link', type: 'error' }));
    } finally {
      setLinkLoading(false);
    }
  };

  const handleShareNative = async () => {
    try {
      await Share.share({
        message: `View my "${category}" tasks: ${shareLink}`,
        url: shareLink,
      });
    } catch (_) {}
  };

  const togglePerm = (p) => {
    if (p === 'read') return;
    setPerms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    );
  };

  const handleShare = async () => {
    if (!email.trim() || !category) {
      dispatch(showToast({ message: category ? 'Enter an email' : 'Select a category first', type: 'error' }));
      return;
    }
    try {
      await dispatch(createShare({
        category,
        viewerEmail: email.trim(),
        permissions: perms,
        ownerUid: user?.id,
        ownerEmail: user?.primaryEmailAddress?.emailAddress,
      })).unwrap();
      dispatch(showToast({ message: `Shared "${category}" with ${email.trim()}`, type: 'success' }));
      setEmail('');
    } catch (err) {
      dispatch(showToast({ message: err || 'Share failed', type: 'error' }));
    }
  };

  const handleRevoke = (share) => {
    dispatch(revokeShare({ ownerUid: user?.id, category: share.category, viewerEmail: share.viewerEmailLower }));
    dispatch(showToast({ message: 'Share revoked', type: 'info' }));
  };

  const handleLeave = (share) => {
    dispatch(leaveShare({ ownerUid: share.ownerUid, category: share.category, viewerEmail: user?.primaryEmailAddress?.emailAddress }));
    dispatch(showToast({ message: 'Left shared category', type: 'info' }));
  };

  return (
    <Modal visible={isVisible} transparent animationType="slide" onRequestClose={close}>
      <View style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[s.sheet, { backgroundColor: C.background, borderTopColor: C.border }]}>
            <View style={[s.handle, { backgroundColor: C.border }]} />

            <View style={s.headerRow}>
              <View>
                <Text style={[s.title, { color: C.foreground }]}>Sharing</Text>
                <Text style={[s.subtitle, { color: C.foregroundMuted }]}>Collaborate with your team</Text>
              </View>
              <TouchableOpacity style={[s.closeIcon, { backgroundColor: C.surfaceAlt }]} onPress={close}>
                <Feather name="x" size={14} color={C.foregroundMuted} />
              </TouchableOpacity>
            </View>

            {/* Tabs */}
            <View style={[s.tabs, { backgroundColor: C.surfaceAlt }]}>
              {[
                { key: 'share',  label: 'Share',          iconName: 'share-2' },
                { key: 'shared', label: 'Shared with Me', iconName: 'inbox' },
              ].map((t) => (
                <TouchableOpacity
                  key={t.key}
                  style={[s.tab, tab === t.key && { backgroundColor: C.primary }]}
                  onPress={() => setTab(t.key)}
                  activeOpacity={0.75}
                >
                  <Feather name={t.iconName} size={13} color={tab === t.key ? '#fff' : C.foregroundMuted} />
                  <Text style={[s.tabText, { color: tab === t.key ? '#fff' : C.foregroundMuted }]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 }}>
              {tab === 'share' ? (
                <View>
                  {category ? (
                    <View style={[s.catBanner, { backgroundColor: getCategoryColor(category) + '18', borderColor: getCategoryColor(category) + '40' }]}>
                      <Feather name={getCategoryIconName(category)} size={20} color={getCategoryColor(category)} />
                      <View>
                        <Text style={[s.catBannerLabel, { color: C.foregroundMuted }]}>Sharing category</Text>
                        <Text style={[s.catBannerValue, { color: getCategoryColor(category) }]}>{category}</Text>
                      </View>
                    </View>
                  ) : (
                    <View style={[s.catBanner, { backgroundColor: C.surfaceAlt, borderColor: C.border }]}>
                      <Feather name="info" size={18} color={C.foregroundMuted} />
                      <Text style={[s.catBannerLabel, { color: C.foregroundMuted, flex: 1 }]}>
                        Select a category filter on the main screen first
                      </Text>
                    </View>
                  )}

                  <Text style={[s.sectionLabel, { color: C.foregroundMuted }]}>Share with</Text>
                  <View style={[s.inputWrap, { borderColor: emailFocused ? C.borderFocus : C.border, backgroundColor: C.surface }]}>
                    <Feather name="mail" size={15} color={C.foregroundMuted} />
                    <TextInput
                      style={[s.input, { color: C.foreground }]}
                      placeholder="colleague@example.com"
                      placeholderTextColor={C.foregroundMuted}
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      onFocus={() => setEmailFocused(true)}
                      onBlur={() => setEmailFocused(false)}
                    />
                  </View>

                  <Text style={[s.sectionLabel, { color: C.foregroundMuted }]}>Permissions</Text>
                  <View style={s.permsGrid}>
                    {PERMISSIONS.map((p) => {
                      const active = perms.includes(p.key);
                      const isRead = p.key === 'read';
                      return (
                        <TouchableOpacity
                          key={p.key}
                          style={[s.permChip, { borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primaryLight : C.surface }]}
                          onPress={() => togglePerm(p.key)}
                          disabled={isRead}
                          activeOpacity={0.75}
                        >
                          <Feather name={p.iconName} size={13} color={active ? C.primary : C.foregroundMuted} />
                          <Text style={[s.permText, { color: active ? C.primary : C.foregroundMuted }]}>{p.label}</Text>
                          {isRead && (
                            <View style={[s.requiredBadge, { backgroundColor: C.surfaceAlt }]}>
                              <Text style={[s.requiredText, { color: C.foregroundMuted }]}>required</Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TouchableOpacity
                    style={[s.shareBtn, { backgroundColor: C.primary }, (!category || !email.trim()) && { opacity: 0.45 }]}
                    onPress={handleShare}
                    disabled={!category || !email.trim() || loading}
                    activeOpacity={0.85}
                  >
                    {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.shareBtnText}>Share Category</Text>}
                  </TouchableOpacity>

                  {/* ── Share link ── */}
                  <View style={[s.linkSection, { borderColor: C.border }]}>
                    <View style={s.linkHeader}>
                      <Feather name="link" size={13} color={C.primary} />
                      <Text style={[s.sectionLabel, { color: C.foregroundMuted, marginBottom: 0 }]}>Read-only link</Text>
                    </View>
                    {shareLink ? (
                      <View style={s.linkBox}>
                        <Text
                          style={[s.linkText, { color: C.foreground, backgroundColor: C.surfaceAlt, borderColor: C.border }]}
                          numberOfLines={1}
                          selectable
                        >
                          {shareLink}
                        </Text>
                        <TouchableOpacity
                          style={[s.shareNativeBtn, { backgroundColor: C.primary }]}
                          onPress={handleShareNative}
                          activeOpacity={0.85}
                        >
                          <Feather name="share" size={14} color="#fff" />
                          <Text style={s.shareNativeBtnText}>Share via…</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setShareLink('')} activeOpacity={0.7}>
                          <Text style={[s.resetLink, { color: C.foregroundMuted }]}>Reset</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={[s.getLinkBtn, { borderColor: C.border, backgroundColor: C.surfaceAlt }, !category && { opacity: 0.4 }]}
                        onPress={handleGetLink}
                        disabled={!category || linkLoading}
                        activeOpacity={0.8}
                      >
                        {linkLoading
                          ? <ActivityIndicator size="small" color={C.primary} />
                          : <Feather name="link-2" size={14} color={C.primary} />}
                        <Text style={[s.getLinkText, { color: C.primary }]}>
                          {linkLoading ? 'Generating…' : 'Generate read-only link'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {myShares.length > 0 && (
                    <>
                      <Text style={[s.sectionLabel, { color: C.foregroundMuted, marginTop: 4 }]}>
                        Active shares ({myShares.length})
                      </Text>
                      {myShares.map((sh, i) => (
                        <View key={i} style={[s.shareRow, { borderColor: C.border, backgroundColor: C.surface }]}>
                          <View style={[s.shareAvatar, { backgroundColor: C.primaryLight }]}>
                            <Text style={[s.shareAvatarText, { color: C.primary }]}>
                              {sh.viewerEmailLower?.[0]?.toUpperCase() || '?'}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[s.shareEmail, { color: C.foreground }]}>{sh.viewerEmailLower}</Text>
                            <Text style={[s.shareCat, { color: C.foregroundMuted }]}>{sh.category}</Text>
                          </View>
                          <TouchableOpacity
                            style={[s.revokeBtn, { backgroundColor: C.dangerLight }]}
                            onPress={() => handleRevoke(sh)}
                            activeOpacity={0.75}
                          >
                            <Text style={[s.revokeText, { color: C.danger }]}>Revoke</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </>
                  )}
                </View>
              ) : (
                <View>
                  {sharedWithMe.length === 0 ? (
                    <View style={s.emptyState}>
                      <View style={[s.emptyIconWrap, { backgroundColor: C.surfaceAlt }]}>
                        <Feather name="inbox" size={32} color={C.foregroundMuted} />
                      </View>
                      <Text style={[s.emptyTitle, { color: C.foreground }]}>Nothing shared yet</Text>
                      <Text style={[s.emptyText, { color: C.foregroundMuted }]}>
                        When someone shares a category with you, it will appear here.
                      </Text>
                    </View>
                  ) : (
                    sharedWithMe.map((group, i) => (
                      <View key={i} style={[s.shareRow, { borderColor: C.border, backgroundColor: C.surface }]}>
                        <View style={[s.shareAvatar, { backgroundColor: C.surfaceAlt }]}>
                          <Text style={[s.shareAvatarText, { color: C.foregroundMuted }]}>
                            {group.ownerEmail?.[0]?.toUpperCase() || '?'}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[s.shareEmail, { color: C.foreground }]}>{group.ownerEmail}</Text>
                          <Text style={[s.shareCat, { color: C.foregroundMuted }]}>{group.category}</Text>
                          <Text style={[s.sharePerms, { color: C.primary }]}>{group.permissions?.join(' · ')}</Text>
                        </View>
                        <TouchableOpacity
                          style={[s.revokeBtn, { backgroundColor: C.dangerLight }]}
                          onPress={() => handleLeave(group)}
                          activeOpacity={0.75}
                        >
                          <Text style={[s.revokeText, { color: C.danger }]}>Leave</Text>
                        </TouchableOpacity>
                      </View>
                    ))
                  )}
                </View>
              )}
            </ScrollView>

            <TouchableOpacity style={[s.closeBtn, { borderColor: C.border }]} onPress={close} activeOpacity={0.75}>
              <Text style={[s.closeBtnText, { color: C.foreground }]}>Close</Text>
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
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 },
  title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  closeIcon: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  tabs: { flexDirection: 'row', borderRadius: 12, padding: 3, marginBottom: 18 },
  tab: { flex: 1, flexDirection: 'row', paddingVertical: 9, borderRadius: 9, alignItems: 'center', justifyContent: 'center', gap: 5 },
  tabText: { fontSize: 13, fontWeight: '600' },
  catBanner: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 12, marginBottom: 16, borderWidth: 1, gap: 10 },
  catBannerLabel: { fontSize: 11, fontWeight: '600' },
  catBannerValue: { fontSize: 16, fontWeight: '800', textTransform: 'capitalize', marginTop: 1 },
  sectionLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 18, gap: 8 },
  input: { flex: 1, fontSize: 14, fontWeight: '500' },
  permsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  permChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5 },
  permText: { fontSize: 13, fontWeight: '600' },
  requiredBadge: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, marginLeft: 2 },
  requiredText: { fontSize: 9, fontWeight: '600' },
  shareBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginBottom: 16 },
  shareBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  shareRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 8, gap: 10 },
  shareAvatar: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  shareAvatarText: { fontSize: 14, fontWeight: '700' },
  shareEmail: { fontSize: 14, fontWeight: '600' },
  shareCat: { fontSize: 12, marginTop: 2, textTransform: 'capitalize' },
  sharePerms: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  revokeBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  revokeText: { fontSize: 12, fontWeight: '700' },
  emptyState: { alignItems: 'center', padding: 32 },
  emptyIconWrap: { width: 72, height: 72, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  emptyTitle: { fontSize: 17, fontWeight: '700', marginBottom: 6 },
  emptyText: { fontSize: 13, textAlign: 'center', lineHeight: 20 },
  closeBtn: { marginTop: 16, paddingVertical: 14, borderRadius: 14, alignItems: 'center', borderWidth: 1.5 },
  closeBtnText: { fontSize: 15, fontWeight: '600' },

  linkSection: { borderTopWidth: 1, paddingTop: 16, marginTop: 4, marginBottom: 16, gap: 10 },
  linkHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  linkBox: { gap: 8 },
  linkText: { fontSize: 12, fontWeight: '500', padding: 10, borderRadius: 10, borderWidth: 1, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  getLinkBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 11, borderRadius: 12, borderWidth: 1.5 },
  getLinkText: { fontSize: 14, fontWeight: '600' },
  shareNativeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 12, borderRadius: 12 },
  shareNativeBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  resetLink: { fontSize: 12, fontWeight: '500', textAlign: 'center' },
});
