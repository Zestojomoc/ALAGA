import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

interface BikeAvatarProps {
  photoUri?: string | null;
  size: number;
  active?: boolean;
  borderWidth?: number;
  iconColor?: string;
  backgroundColor?: string;
}

export function BikeAvatar({
  photoUri,
  size,
  active = false,
  borderWidth = 2,
  iconColor,
  backgroundColor,
}: BikeAvatarProps) {
  const { colors } = useTheme();
  const radius = size / 2;
  const resolvedBorderColor = active ? colors.primary : colors.border;
  const resolvedBg = backgroundColor ?? colors.background;
  const resolvedIconColor =
    iconColor ?? (active ? colors.primary : colors.textSecondary);

  return (
    <View
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth,
          borderColor: resolvedBorderColor,
          backgroundColor: resolvedBg,
        },
      ]}
    >
      {photoUri ? (
        <Image
          source={{ uri: photoUri }}
          style={{
            width: size - borderWidth * 2,
            height: size - borderWidth * 2,
            borderRadius: (size - borderWidth * 2) / 2,
          }}
          resizeMode="cover"
        />
      ) : (
        <MaterialCommunityIcons
          name="motorbike"
          size={Math.round(size * 0.48)}
          color={resolvedIconColor}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
