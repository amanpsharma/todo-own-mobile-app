import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { useSelector } from 'react-redux';
import { Feather } from '@expo/vector-icons';
import { selectAllTodos } from '../store/slices/todosSlice';
import { Colors } from '../constants/colors';
import { isOverdue, isDueToday } from './DueDatePicker';

// ─── Motivational quotes (one per day) ───────────────────────────────────────
const QUOTES = [
  "Small steps every day lead to big results.",
  "Progress, not perfection.",
  "Done is better than perfect.",
  "Every task you finish is a win.",
  "Clear your list, clear your mind.",
  "Today's effort is tomorrow's success.",
  "Focused minds get things done.",
  "One task at a time, always.",
  "Consistency beats intensity.",
  "Your future self will thank you.",
  "The secret is simply getting started.",
  "Tick it off, level up.",
  "Make it happen — right now.",
  "You've got this.",
  "Each task done is momentum.",
];

function getDayQuote() {
  const start = new Date(new Date().getFullYear(), 0, 0);
  const day = Math.floor((Date.now() - start) / 86400000);
  return QUOTES[day % QUOTES.length];
}

function getGreeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

// ─── Circular progress ring (pure RN, no SVG) ─────────────────────────────────
// Uses the "clip two halves + rotate" technique.

const RING = 62;
const STROKE = 6;
const INNER = RING - STROKE * 2;

function ProgressRing({ progress, color, C }) {
  const animPct = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animPct, {
      toValue: Math.max(0, Math.min(1, progress)),
      duration: 950,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress]);

  // Right half: -180deg (0%) → 0deg (50%+)
  const rightRot = animPct.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['-180deg', '0deg', '0deg'],
  });
  // Left half: stays at -180deg until 50%, then -180→0 for 50-100%
  const leftRot = animPct.interpolate({
    inputRange: [0, 0.4999, 0.5, 1],
    outputRange: ['-180deg', '-180deg', '-180deg', '0deg'],
  });

  // Display percentage text via listener
  const [displayPct, setDisplayPct] = useState(0);
  useEffect(() => {
    const id = animPct.addListener(({ value }) => setDisplayPct(Math.round(value * 100)));
    return () => animPct.removeListener(id);
  }, []);

  const showLeft = progress > 0.5;

  return (
    <View style={{ width: RING, height: RING }}>
      {/* Track */}
      <View style={[s.ringTrack, { borderColor: C.border }]} />

      {/* Right half */}
      <View style={s.ringHalfRight}>
        <Animated.View style={[
          s.ringArc,
          { borderColor: progress > 0 ? color : 'transparent' },
          { transform: [{ rotate: rightRot }] },
        ]} />
      </View>

      {/* Left half */}
      <View style={s.ringHalfLeft}>
        <Animated.View style={[
          s.ringArc,
          { left: 0, borderColor: showLeft ? color : 'transparent' },
          { transform: [{ rotate: leftRot }] },
        ]} />
      </View>

      {/* Inner hole with % text */}
      <View style={[s.ringInner, { backgroundColor: C.surface }]}>
        {progress >= 1 ? (
          <Feather name="check" size={18} color={color} />
        ) : (
          <Text style={[s.ringPct, { color }]}>{displayPct}%</Text>
        )}
      </View>
    </View>
  );
}

// ─── Stat pill ────────────────────────────────────────────────────────────────

function StatPill({ icon, label, color, bg }) {
  return (
    <View style={[s.statPill, { backgroundColor: bg }]}>
      <Feather name={icon} size={11} color={color} />
      <Text style={[s.statText, { color }]}>{label}</Text>
    </View>
  );
}

// ─── Main card ────────────────────────────────────────────────────────────────

export default function DailySummaryCard() {
  const isDark = useSelector((s) => s.ui.isDarkMode);
  const C      = isDark ? Colors.dark : Colors.light;
  const todos  = useSelector(selectAllTodos);

  const total     = todos.length;
  const completed = todos.filter((t) => t.completed).length;
  const active    = total - completed;
  const overdue   = todos.filter((t) => !t.completed && isOverdue(t.dueDate)).length;
  const dueToday  = todos.filter((t) => !t.completed && isDueToday(t.dueDate)).length;
  const progress  = total > 0 ? completed / total : 0;
  const allDone   = total > 0 && active === 0;

  const ringColor = allDone ? C.success : progress >= 0.66 ? C.primary : progress >= 0.33 ? C.warning : C.danger;
  const quote     = getDayQuote();
  const greeting  = getGreeting();

  if (total === 0) return null;

  return (
    <View style={[s.card, {
      backgroundColor: C.surface,
      shadowColor: C.shadow,
    }]}>
      {/* Left: ring */}
      <ProgressRing progress={progress} color={ringColor} C={C} />

      {/* Right: info */}
      <View style={s.info}>
        {allDone ? (
          <>
            <Text style={[s.headline, { color: C.success }]}>All done! 🎉</Text>
            <Text style={[s.sub, { color: C.foregroundMuted }]}>
              Amazing — {completed} task{completed !== 1 ? 's' : ''} completed today.
            </Text>
          </>
        ) : (
          <>
            <Text style={[s.headline, { color: C.foreground }]}>{greeting}</Text>
            <Text style={[s.sub, { color: C.foregroundMuted }]}>
              {completed} of {total} task{total !== 1 ? 's' : ''} done
            </Text>
            <View style={s.pillRow}>
              {overdue > 0 && (
                <StatPill icon="alert-circle" label={`${overdue} overdue`} color={C.danger} bg={C.dangerLight} />
              )}
              {dueToday > 0 && (
                <StatPill icon="clock" label={`${dueToday} today`} color={C.warning} bg={C.warningLight} />
              )}
              {overdue === 0 && dueToday === 0 && active > 0 && (
                <StatPill icon="list" label={`${active} remaining`} color={C.foregroundMuted} bg={C.surfaceAlt} />
              )}
            </View>
          </>
        )}

        {/* Quote */}
        <Text style={[s.quote, { color: C.foregroundSubtle }]} numberOfLines={2}>
          "{quote}"
        </Text>
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 4,
    marginTop: 10,
    borderRadius: 20,
    padding: 16,
    gap: 16,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.7,
    shadowRadius: 10,
    elevation: 3,
  },

  // Ring
  ringTrack: {
    position: 'absolute',
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: STROKE,
  },
  ringHalfRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: RING / 2,
    height: RING,
    overflow: 'hidden',
  },
  ringHalfLeft: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: RING / 2,
    height: RING,
    overflow: 'hidden',
  },
  ringArc: {
    position: 'absolute',
    left: -(RING / 2),
    top: 0,
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: STROKE,
  },
  ringInner: {
    position: 'absolute',
    top: STROKE,
    left: STROKE,
    width: INNER,
    height: INNER,
    borderRadius: INNER / 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ringPct: { fontSize: 13, fontWeight: '800' },

  // Info
  info: { flex: 1, gap: 3 },
  headline: { fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
  sub: { fontSize: 12, fontWeight: '500' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 4 },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 100,
  },
  statText: { fontSize: 11, fontWeight: '700' },
  quote: { fontSize: 11, fontStyle: 'italic', lineHeight: 16, marginTop: 5 },
});
