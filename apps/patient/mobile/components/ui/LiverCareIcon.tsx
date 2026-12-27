import React from 'react';
import { Image, StyleSheet, Text, View, type TextStyle } from 'react-native';

export interface LiverCareIconProps {
  size?: number;
  color?: string;
  showWordmark?: boolean;
  wordmark?: string;
  wordmarkStyle?: TextStyle;
}

/**
 * Official LIVfit brand icon emblem (with optional Audiowide wordmark lockup).
 */
export function LiverCareIcon({
  size = 48,
  showWordmark = false,
  wordmark = 'LIVFIT',
  wordmarkStyle,
}: LiverCareIconProps) {
  const icon = (
    <Image
      source={require('../../assets/icon.png')}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.24),
      }}
      resizeMode="cover"
      accessibilityLabel={wordmark}
    />
  );

  if (!showWordmark) return icon;

  return (
    <View style={styles.lockup}>
      {icon}
      <Text
        style={[
          styles.wordmark,
          { fontSize: Math.max(14, Math.round(size * 0.4)) },
          wordmarkStyle,
        ]}
      >
        {wordmark}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wordmark: {
    fontFamily: 'Audiowide_400Regular',
    letterSpacing: 1.4,
    color: '#0F172A',
  },
});
