import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Platform, Modal, Pressable,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import { Colors } from '../constants/colors';

function formatDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);

  if (d.getTime() === today.getTime()) return 'Today';
  if (d.getTime() === tomorrow.getTime()) return 'Tomorrow';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() !== today.getFullYear() ? 'numeric' : undefined });
}

function toDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr + 'T00:00:00');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return d < today;
}

function isDueToday(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr + 'T00:00:00');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return d.getTime() === today.getTime();
}

export { formatDate, isOverdue, isDueToday };

export default function DueDatePicker({ value, onChange, isDark }) {
  const C = isDark ? Colors.dark : Colors.light;
  const [showPicker, setShowPicker] = useState(false);
  const [pickerDate, setPickerDate] = useState(value ? new Date(value + 'T00:00:00') : new Date());

  const today = new Date();
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  const nextWeek = new Date(today); nextWeek.setDate(today.getDate() + 7);

  const setQuick = (date) => {
    onChange(toDateString(date));
  };

  const handlePickerChange = (event, selectedDate) => {
    if (Platform.OS === 'android') setShowPicker(false);
    if (event.type === 'dismissed') return;
    if (selectedDate) {
      setPickerDate(selectedDate);
      if (Platform.OS === 'android') onChange(toDateString(selectedDate));
    }
  };

  const confirmIOS = () => {
    onChange(toDateString(pickerDate));
    setShowPicker(false);
  };

  const label = formatDate(value);
  const overdue = value && isOverdue(value);
  const dueToday = value && isDueToday(value);
  const dateColor = overdue ? C.danger : dueToday ? C.warning : C.primary;

  return (
    <View>
      <Text style={[s.sectionLabel, { color: C.foregroundMuted }]}>Due date</Text>

      <View style={s.quickRow}>
        {/* Quick chips */}
        {[
          { label: 'Today',     date: today },
          { label: 'Tomorrow',  date: tomorrow },
          { label: '+7 days',   date: nextWeek },
        ].map((q) => {
          const isActive = value === toDateString(q.date);
          return (
            <TouchableOpacity
              key={q.label}
              style={[s.chip, { borderColor: isActive ? C.primary : C.border, backgroundColor: isActive ? C.primaryLight : C.surface }]}
              onPress={() => isActive ? onChange(null) : setQuick(q.date)}
              activeOpacity={0.75}
            >
              <Text style={[s.chipText, { color: isActive ? C.primary : C.foregroundMuted }]}>{q.label}</Text>
            </TouchableOpacity>
          );
        })}

        {/* Custom date button */}
        <TouchableOpacity
          style={[s.chip, { borderColor: C.border, backgroundColor: C.surface }]}
          onPress={() => setShowPicker(true)}
          activeOpacity={0.75}
        >
          <Feather name="calendar" size={12} color={C.foregroundMuted} />
          <Text style={[s.chipText, { color: C.foregroundMuted }]}>Custom</Text>
        </TouchableOpacity>
      </View>

      {/* Selected date badge */}
      {value && (
        <View style={[s.selectedRow, { backgroundColor: dateColor + '18', borderColor: dateColor + '40' }]}>
          <Feather name={overdue ? 'alert-circle' : 'calendar'} size={13} color={dateColor} />
          <Text style={[s.selectedText, { color: dateColor }]}>
            {overdue ? `Overdue · ${label}` : dueToday ? `Due today · ${label}` : `Due ${label}`}
          </Text>
          <TouchableOpacity onPress={() => onChange(null)} hitSlop={8}>
            <Feather name="x" size={14} color={dateColor} />
          </TouchableOpacity>
        </View>
      )}

      {/* Date picker — Android: inline, iOS: in modal */}
      {showPicker && Platform.OS === 'android' && (
        <DateTimePicker
          value={pickerDate}
          mode="date"
          display="default"
          minimumDate={new Date()}
          onChange={handlePickerChange}
        />
      )}

      {showPicker && Platform.OS === 'ios' && (
        <Modal transparent animationType="fade" onRequestClose={() => setShowPicker(false)}>
          <Pressable style={s.modalOverlay} onPress={() => setShowPicker(false)}>
            <Pressable style={[s.pickerCard, { backgroundColor: C.surface, borderColor: C.border }]} onPress={() => {}}>
              <Text style={[s.pickerTitle, { color: C.foreground }]}>Pick a date</Text>
              <DateTimePicker
                value={pickerDate}
                mode="date"
                display="spinner"
                minimumDate={new Date()}
                onChange={handlePickerChange}
                style={{ width: '100%' }}
                textColor={C.foreground}
              />
              <View style={s.pickerButtons}>
                <TouchableOpacity
                  style={[s.pickerBtn, { backgroundColor: C.surfaceAlt }]}
                  onPress={() => setShowPicker(false)}
                >
                  <Text style={[s.pickerBtnText, { color: C.foregroundMuted }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.pickerBtn, { backgroundColor: C.primary }]}
                  onPress={confirmIOS}
                >
                  <Text style={[s.pickerBtnText, { color: '#fff' }]}>Confirm</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  sectionLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 10 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 11, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1.5,
  },
  chipText: { fontSize: 12, fontWeight: '600' },
  selectedRow: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 10, borderWidth: 1, marginBottom: 4,
  },
  selectedText: { flex: 1, fontSize: 13, fontWeight: '600' },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center', alignItems: 'center', padding: 24,
  },
  pickerCard: {
    width: '100%', borderRadius: 20, borderWidth: 1,
    padding: 20, alignItems: 'center',
  },
  pickerTitle: { fontSize: 17, fontWeight: '700', marginBottom: 8 },
  pickerButtons: { flexDirection: 'row', gap: 12, marginTop: 12, width: '100%' },
  pickerBtn: { flex: 1, paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  pickerBtnText: { fontSize: 15, fontWeight: '700' },
});
