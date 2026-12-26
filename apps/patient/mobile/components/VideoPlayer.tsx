import React from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { extractYouTubeVideoId } from '@livfit/lib';
import { Play } from 'lucide-react-native';

interface VideoPlayerProps {
  url: string;
  title?: string;
}

/**
 * YouTube Unlisted-only player (zero expo-av dependency).
 * Renders an embed iframe on web and opens the YouTube link on native.
 */
export default function VideoPlayer({ url, title = 'Workout video' }: VideoPlayerProps) {
  const youtubeId = extractYouTubeVideoId(url);

  if (Platform.OS === 'web' && youtubeId) {
    return (
      <View style={styles.container}>
        <iframe
          src={`https://www.youtube.com/embed/${youtubeId}`}
          title={title}
          style={{ width: '100%', height: '100%', border: 'none' }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </View>
    );
  }

  return (
    <Pressable
      style={styles.container}
      onPress={() => {
        if (url) Linking.openURL(url);
      }}
    >
      <View style={styles.playButton}>
        <Play color="white" size={32} fill="white" />
      </View>
      <Text style={styles.label}>Open on YouTube</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#0F172A',
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  playButton: {
    backgroundColor: 'rgba(37, 99, 235, 0.9)',
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
