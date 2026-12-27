import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useGarage } from '../../context/GarageContext';
import { RADIUS, SPACING } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { formatKm } from '../../utils/formatters';
import { BikeAvatar } from '../BikeAvatar';
import { BottomSheetModal } from '../BottomSheetModal';
import { SecondaryButton } from '../FormPrimitives';

export function BikeSwitcherSheet() {
  const { colors } = useTheme();
  const router = useRouter();
  const {
    bikes,
    activeBike,
    isBikeSwitcherOpen,
    closeBikeSwitcher,
    switchBike,
  } = useGarage();

  const handleSelect = async (bikeId: number) => {
    Haptics.selectionAsync().catch(() => {});
    await switchBike(bikeId);
  };

  const handleManageBikes = () => {
    closeBikeSwitcher();
    router.push('/(tabs)/bikes');
  };

  return (
    <BottomSheetModal
      visible={isBikeSwitcherOpen}
      onClose={closeBikeSwitcher}
      title="Switch Motorcycle"
      subtitle={`${bikes.length} ${bikes.length === 1 ? 'bike' : 'bikes'} in your garage`}
    >
      <View style={styles.list}>
        {bikes.map((bike) => {
          const isSelected = activeBike?.id === bike.id;
          return (
            <Pressable
              key={bike.id}
              onPress={() => handleSelect(bike.id)}
              style={({ pressed }) => [
                styles.bikeRow,
                {
                  backgroundColor: isSelected
                    ? colors.primarySoft
                    : colors.inputBackground,
                  borderColor: isSelected ? colors.primary : colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <BikeAvatar
                photoUri={bike.photo_uri}
                size={44}
                active={isSelected}
                borderWidth={2}
                backgroundColor={isSelected ? colors.primary : colors.surface}
                iconColor={isSelected ? colors.onPrimary : colors.primary}
              />

              <View style={styles.bikeInfo}>
                <View style={styles.nameRow}>
                  <Text
                    style={[styles.bikeName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {bike.name}
                  </Text>
                  <View
                    style={[
                      styles.typePill,
                      { backgroundColor: colors.surface },
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeText,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {bike.type === 'scooter' ? 'Scooter' : 'Manual'}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[styles.bikeMeta, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {formatKm(bike.odometer_km)}
                  {bike.make_model ? ` · ${bike.make_model}` : ''}
                </Text>
              </View>

              {isSelected ? (
                <Ionicons
                  name="checkmark-circle"
                  size={24}
                  color={colors.primary}
                />
              ) : (
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textTertiary}
                />
              )}
            </Pressable>
          );
        })}

        {bikes.length === 0 ? (
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            No motorcycles yet. Add your first bike in the Bikes tab.
          </Text>
        ) : null}
      </View>

      <SecondaryButton
        label="Manage Garage & Add Bike"
        onPress={handleManageBikes}
        style={{ marginTop: SPACING.md }}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: SPACING.sm,
  },
  bikeRow: {
    minHeight: 68,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    paddingHorizontal: SPACING.md + 2,
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bikeInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  bikeName: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  typePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  typeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  bikeMeta: {
    fontSize: 13,
    marginTop: 3,
  },
  empty: {
    textAlign: 'center',
    fontSize: 14,
    paddingVertical: SPACING.lg,
  },
});
