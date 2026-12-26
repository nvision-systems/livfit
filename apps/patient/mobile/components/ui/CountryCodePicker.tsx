import React, { useState } from 'react';
import { COUNTRY_CODE_OPTIONS } from '@livfit/lib';
import { ChevronDown } from 'lucide-react-native';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

interface CountryCodePickerProps {
  value: string;
  onChange: (code: string) => void;
}

export function CountryCodePicker({ value, onChange }: CountryCodePickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={styles.trigger}>
        <Text style={styles.triggerText}>{value}</Text>
        <ChevronDown size={14} color="#64748B" />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.header}>
              <Text style={styles.headerTitle}>Select country code</Text>
            </View>
            <FlatList
              data={COUNTRY_CODE_OPTIONS}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => {
                const selected = item.code === value;
                return (
                  <Pressable
                    onPress={() => {
                      onChange(item.code);
                      setOpen(false);
                    }}
                    style={[styles.row, selected && styles.rowSelected]}
                  >
                    <Text style={styles.rowLabel}>{item.label}</Text>
                    {selected && <Text style={styles.rowTag}>Selected</Text>}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  triggerText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    paddingHorizontal: 24,
  },
  sheet: {
    maxHeight: '70%',
    width: '100%',
    maxWidth: 320,
    overflow: 'hidden',
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowSelected: {
    backgroundColor: '#E6EEE9',
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#0F172A',
  },
  rowTag: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0B4F33',
  },
});
