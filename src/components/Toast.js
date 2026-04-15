import React, { useEffect, useRef } from 'react';
import { Animated, View, Text, StyleSheet, Platform } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { Feather } from '@expo/vector-icons';
import { hideToast } from '../store/slices/uiSlice';

const TYPE_CONFIG = {
  success: { bg: '#ecfdf5', border: '#10b981', iconName: 'check',          iconBg: '#10b981' },
  error:   { bg: '#fef2f2', border: '#ef4444', iconName: 'x',              iconBg: '#ef4444' },
  warning: { bg: '#fffbeb', border: '#f59e0b', iconName: 'alert-triangle',  iconBg: '#f59e0b' },
  info:    { bg: '#eff6ff', border: '#6366f1', iconName: 'info',            iconBg: '#6366f1' },
};

const DARK_TYPE_CONFIG = {
  success: { bg: '#052e16', border: '#10b981', iconName: 'check',          iconBg: '#10b981' },
  error:   { bg: '#2d0a0a', border: '#ef4444', iconName: 'x',              iconBg: '#ef4444' },
  warning: { bg: '#2d1f04', border: '#f59e0b', iconName: 'alert-triangle',  iconBg: '#f59e0b' },
  info:    { bg: '#1e1b4b', border: '#6366f1', iconName: 'info',            iconBg: '#6366f1' },
};

export default function Toast() {
  const dispatch = useDispatch();
  const { visible, message, type, duration } = useSelector((s) => s.ui.toast);
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;
  const scale = useRef(new Animated.Value(0.95)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(translateY, { toValue: 0, friction: 7, tension: 80, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 7, tension: 80, useNativeDriver: true }),
      ]).start();

      const timer = setTimeout(() => {
        Animated.parallel([
          Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
          Animated.timing(translateY, { toValue: 16, duration: 180, useNativeDriver: true }),
          Animated.timing(scale, { toValue: 0.95, duration: 180, useNativeDriver: true }),
        ]).start(() => dispatch(hideToast()));
      }, duration || 3000);

      return () => clearTimeout(timer);
    }
  }, [visible, duration, dispatch, opacity, translateY, scale]);

  if (!visible) return null;

  const configs = isDark ? DARK_TYPE_CONFIG : TYPE_CONFIG;
  const cfg = configs[type] || configs.info;
  const textColor = isDark ? '#f1f5f9' : '#1e293b';

  return (
    <Animated.View
      style={[
        s.toast,
        {
          opacity,
          transform: [{ translateY }, { scale }],
          backgroundColor: cfg.bg,
          borderColor: cfg.border,
        },
        Platform.OS === 'ios' ? s.iosPosition : s.androidPosition,
      ]}
    >
      <View style={[s.iconWrap, { backgroundColor: cfg.iconBg }]}>
        <Feather name={cfg.iconName} size={13} color="#fff" />
      </View>
      <Text style={[s.message, { color: textColor }]} numberOfLines={2}>{message}</Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    gap: 12,
    zIndex: 9999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  iosPosition: { bottom: 44 },
  androidPosition: { bottom: 28 },
  iconWrap: {
    width: 28, height: 28, borderRadius: 14,
    justifyContent: 'center', alignItems: 'center',
  },
  message: { flex: 1, fontSize: 14, fontWeight: '500', lineHeight: 20 },
});
