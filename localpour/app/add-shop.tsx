import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { colors, fonts, typography, spacing, radius, shadows } from '../constants/theme';
import { Ionicons } from '@expo/vector-icons';

const GOOGLE_KEY = process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY;

interface PlaceResult {
  place_id: string;
  name: string;
  formatted_address: string;
  geometry: { location: { lat: number; lng: number } };
  types: string[];
}

interface PlaceDetails {
  place_id: string;
  name: string;
  formatted_address: string;
  formatted_phone_number?: string;
  website?: string;
  geometry: { location: { lat: number; lng: number } };
  address_components: { long_name: string; types: string[] }[];
}

function extractComponent(components: { long_name: string; types: string[] }[], type: string): string {
  return components?.find(c => c.types.includes(type))?.long_name ?? '';
}

export default function AddShopScreen() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<PlaceDetails | null>(null);
  const [searching, setSearching] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [adding, setAdding] = useState(false);

  const searchPlaces = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setResults([]);
    setSelectedPlace(null);

    try {
      const params = new URLSearchParams({
        query: `${query} coffee`,
        type: 'cafe',
        key: GOOGLE_KEY!,
      });
      const res = await fetch(`https://maps.googleapis.com/maps/api/place/textsearch/json?${params}`);
      const data = await res.json();
      if (data.results) setResults(data.results.slice(0, 10));
    } catch (e) {
      Alert.alert('Error', 'Could not search Google Places. Check your connection.');
    }
    setSearching(false);
  };

  const selectPlace = async (place: PlaceResult) => {
    setLoadingDetails(true);
    setSelectedPlace(null);

    try {
      const params = new URLSearchParams({
        place_id: place.place_id,
        fields: 'name,formatted_address,formatted_phone_number,website,geometry,address_components',
        key: GOOGLE_KEY!,
      });
      const res = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?${params}`);
      const data = await res.json();
      if (data.result) setSelectedPlace(data.result);
    } catch {
      Alert.alert('Error', 'Could not load shop details.');
    }
    setLoadingDetails(false);
  };

  const addShop = async () => {
    if (!selectedPlace) return;
    setAdding(true);

    try {
      const components = selectedPlace.address_components ?? [];
      const city = extractComponent(components, 'locality') ||
                   extractComponent(components, 'sublocality');
      const state = extractComponent(components, 'administrative_area_level_1');

      // Check if already exists
      const { data: existing } = await supabase
        .from('coffee_shops')
        .select('id, name')
        .eq('google_place_id', selectedPlace.place_id)
        .single();

      if (existing) {
        Alert.alert('Already added', `${existing.name} is already in Daily Drip!`);
        setAdding(false);
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('coffee_shops').insert({
        name: selectedPlace.name,
        address: selectedPlace.formatted_address,
        city,
        state,
        lat: selectedPlace.geometry.location.lat,
        lng: selectedPlace.geometry.location.lng,
        google_place_id: selectedPlace.place_id,
        phone: selectedPlace.formatted_phone_number ?? null,
        website: selectedPlace.website ?? null,
        is_chain: false,
        status: 'pending',
        submitted_by: user?.id ?? null,
      });

      if (error) throw error;

      Alert.alert(
        'Shop submitted!',
        `${selectedPlace.name} has been submitted for review. It'll appear on the map once approved!`,
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
    setAdding(false);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>Add a Shop</Text>
        <Text style={styles.subtitle}>
          Search for an independent coffee shop to add to Daily Drip.
        </Text>
      </View>

      {/* Search */}
      <View style={styles.searchSection}>
        <View style={styles.searchPill}>
          <Ionicons name="search" size={16} color={colors.textMuted} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="e.g. Brickhouse Coffee Indianapolis"
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={searchPlaces}
            returnKeyType="search"
            autoFocus
          />
          <TouchableOpacity
            style={styles.searchSubmitBtn}
            onPress={searchPlaces}
            disabled={searching}
          >
            {searching
              ? <ActivityIndicator size="small" color={colors.surface} />
              : <Ionicons name="arrow-forward" size={16} color={colors.surface} />
            }
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Search results */}
        {results.length > 0 && !selectedPlace && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Search Results</Text>
            {results.map((place) => (
              <TouchableOpacity
                key={place.place_id}
                style={styles.resultCard}
                onPress={() => selectPlace(place)}
              >
                <View style={styles.resultInfo}>
                  <Text style={styles.resultName}>{place.name}</Text>
                  <Text style={styles.resultAddress} numberOfLines={2}>
                    {place.formatted_address}
                  </Text>
                </View>
                {loadingDetails
                  ? <ActivityIndicator size="small" color={colors.accent} />
                  : <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                }
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Loading details */}
        {loadingDetails && (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.accent} />
            <Text style={styles.loadingText}>Loading shop details...</Text>
          </View>
        )}

        {/* Selected shop preview */}
        {selectedPlace && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Confirm Shop</Text>
            <View style={styles.previewCard}>
              {/* Shop name large */}
              <Text style={styles.previewName}>{selectedPlace.name}</Text>

              {/* Details */}
              <View style={styles.detailsGroup}>
                <View style={styles.detailRow}>
                  <View style={styles.detailIconWrap}>
                    <Ionicons name="location-outline" size={16} color={colors.accent} />
                  </View>
                  <Text style={styles.detailText}>{selectedPlace.formatted_address}</Text>
                </View>
                {selectedPlace.formatted_phone_number && (
                  <View style={styles.detailRow}>
                    <View style={styles.detailIconWrap}>
                      <Ionicons name="call-outline" size={16} color={colors.accent} />
                    </View>
                    <Text style={styles.detailText}>{selectedPlace.formatted_phone_number}</Text>
                  </View>
                )}
                {selectedPlace.website && (
                  <View style={styles.detailRow}>
                    <View style={styles.detailIconWrap}>
                      <Ionicons name="globe-outline" size={16} color={colors.accent} />
                    </View>
                    <Text style={styles.detailText} numberOfLines={1}>{selectedPlace.website}</Text>
                  </View>
                )}
              </View>

              <TouchableOpacity style={styles.addBtn} onPress={addShop} disabled={adding}>
                {adding ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <>
                    <Ionicons name="cafe-outline" size={20} color={colors.surface} />
                    <Text style={styles.addBtnText}>Add to Daily Drip</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.cancelBtn} onPress={() => setSelectedPlace(null)}>
                <Text style={styles.cancelText}>Choose a different shop</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Empty state */}
        {results.length === 0 && !searching && !selectedPlace && query.length === 0 && (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="cafe-outline" size={36} color={colors.accent} />
            </View>
            <Text style={styles.emptyTitle}>Search for a shop</Text>
            <Text style={styles.emptyText}>
              Type the name and city of the coffee shop you want to add. Be specific for best results!
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: 60,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.xs,
  },
  backBtn: {
    marginBottom: spacing.xs,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.xxl,
    color: colors.primary,
    letterSpacing: 0.3,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
  },
  searchSection: {
    padding: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    ...shadows.sm,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.fontSizes.base,
    fontFamily: fonts.body,
    color: colors.text,
    padding: 0,
  },
  searchSubmitBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  section: { gap: spacing.sm },
  sectionLabel: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadows.sm,
  },
  resultInfo: { flex: 1 },
  resultName: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.base,
    color: colors.primary,
  },
  resultAddress: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  centered: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  loadingText: {
    fontFamily: fonts.body,
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm,
  },
  previewCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.md,
  },
  previewName: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.xl,
    color: colors.primary,
    lineHeight: 30,
    letterSpacing: 0.2,
  },
  detailsGroup: {
    gap: spacing.sm,
    backgroundColor: colors.surfaceWarm,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  detailIconWrap: {
    width: 24,
    alignItems: 'center',
    marginTop: 1,
  },
  detailText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
    ...shadows.md,
  },
  addBtnText: {
    fontFamily: fonts.bodySemibold,
    color: colors.surface,
    fontSize: typography.fontSizes.md,
    letterSpacing: 0.2,
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  cancelText: {
    fontFamily: fonts.body,
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm,
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.md,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.accentPale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.lg,
    color: colors.primary,
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
  },
});
