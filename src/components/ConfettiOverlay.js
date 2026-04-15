import { useEffect, useRef } from 'react';
import { View, Animated, Dimensions, StyleSheet } from 'react-native';
import { useSelector } from 'react-redux';

const { width: W, height: H } = Dimensions.get('window');

const COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899',
  '#f59e0b', '#10b981', '#3b82f6',
  '#f43f5e', '#06b6d4', '#84cc16',
];

const COUNT = 36;

// Pre-generate particle configs once (stable per session)
const PARTICLES = Array.from({ length: COUNT }, (_, i) => ({
  id: i,
  color: COLORS[i % COLORS.length],
  delay: Math.random() * 350,
  dx: (Math.random() - 0.5) * W * 1.1,
  dy: Math.random() * H * 0.65 + H * 0.2,
  rot: (Math.random() - 0.5) * 900,
  size: Math.random() * 8 + 5,
  isCircle: Math.random() > 0.45,
  startX: (Math.random() - 0.5) * 60, // small jitter around center
}));

function Particle({ config }) {
  const tx    = useRef(new Animated.Value(0)).current;
  const ty    = useRef(new Animated.Value(0)).current;
  const rot   = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0)).current;
  const alpha = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(config.delay),
      Animated.parallel([
        // Pop in
        Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: true }),
        Animated.timing(alpha, { toValue: 1, duration: 150, useNativeDriver: true }),
        // Fly out
        Animated.timing(tx, { toValue: config.dx, duration: 1600, useNativeDriver: true }),
        Animated.timing(ty, { toValue: config.dy, duration: 1600, useNativeDriver: true }),
        Animated.timing(rot, { toValue: config.rot, duration: 1600, useNativeDriver: true }),
        // Fade out after initial burst
        Animated.sequence([
          Animated.delay(700),
          Animated.timing(alpha, { toValue: 0, duration: 900, useNativeDriver: true }),
        ]),
      ]),
    ]).start();
  }, []);

  const rotStr = rot.interpolate({
    inputRange: [-900, 900],
    outputRange: ['-900deg', '900deg'],
  });

  return (
    <Animated.View
      style={[
        s.particle,
        {
          width: config.size,
          height: config.size,
          borderRadius: config.isCircle ? config.size / 2 : 2,
          backgroundColor: config.color,
          transform: [
            { translateX: config.startX },
            { translateX: tx },
            { translateY: ty },
            { rotate: rotStr },
            { scale },
          ],
          opacity: alpha,
        },
      ]}
    />
  );
}

export default function ConfettiOverlay() {
  const show = useSelector((s) => s.ui.showConfetti);

  if (!show) return null;

  return (
    <View style={s.overlay} pointerEvents="none">
      {PARTICLES.map((p) => (
        <Particle key={p.id} config={p} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: H * 0.25,
    zIndex: 999,
  },
  particle: {
    position: 'absolute',
  },
});
