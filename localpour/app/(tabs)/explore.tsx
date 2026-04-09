import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { CoffeeShop } from '../../types/database';
import { isChain } from '../../constants/chains';
import { colors, typography, spacing, radius } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';

export default function ExploreScreen() {
  const [shops, setShops] = useState<CoffeeShop[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [locationLoading, setLocationLoading] = useState(false);

  const fetchNearby = useCallback(async (lat: number, lng: number) => {
    setLoading(true);
    // Fetch shops within ~10 miles using a simple bounding box
    const delta = 0.15;
    const { data, error } = await supabase
      .from('coffee_shops')
      .select('*')
      .eq('is_chain', false)
      .gte('lat', lat - delta)
      .lte('lat', lat + delta)
      .gte('lng', lng - delta)
      .lte('lng', lng + delta)
      .order('avg_rating', { ascending: false })
      .limit(50);

    if (!error && data) setShops(data);
    setLoading(false);
  }, []);

  const findNearMe = useCallback(async () => {
    setLocationLoading(true);
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Location needed', 'Allow location access to find coffee shops near you.');
      setLocationLoading(false);
      return;
    }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    await fetchNearby(loc.coords.latitude, loc.coords.longitude);
    setLocationLoading(false);
  }, [fetchNearby]);

  const searchShops = useCallback(async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('coffee_shops')
      .select('*')
      .eq('is_chain', false)
      .or(`name.ilike.%${searchQuery}%,city.ilike.%${searchQuery}%,state.ilike.%${searchQuery}%`)
      .order('avg_rating', { ascending: false })
      .limit(50);

    if (!error && data) setShops(data);
    setLoading(false);
  }, [searchQuery]);

  useEffect(() => { findNearMe(); }, []);

  const renderShop = ({ item }: { item: CoffeeShop }) => (
    <TouchableOpacity style={styles.shopCard} onPress={() => router.push(`/shop/${item.id}`)}>
      <View style={styles.shopInfo}>
        <Text style={styles.shopName}>{item.name}</Text>
        <Text style={styles.shopLocation}>{item.city}, {item.state}</Text>
        <Text style={styles.shopAddress} numberOfLines={1}>{item.address}</Text>
      </View>
      <View style={styles.shopMeta}>
        {item.avg_rating != null && (
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingText}>{item.avg_rating.toFixed(1)}</Text>
          </View>
        )}
        <Text style={styles.reviewCount}>{item.review_count} {item.review_count === 1 ? 'review' : 'reviews'}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Explore</Text>
        <Text style={styles.subtitle}>Local, independent coffee shops only.</Text>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name or city..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={searchShops}
            returnKeyType="search"
          />
          <TouchableOpacity style={styles.locationBtn} onPress={findNearMe} disabled={locationLoading}>
            {locationLoading ? (
              <ActivityIndicator size="small" color={colors.surface} />
            ) : (
              <Ionicons name="navigate" size={18} color={colors.surface} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      ) : (
        <FlatList
          data={shops}
          keyExtractor={(item) => item.id}
          renderItem={renderShop}
          contentContainerStyle={shops.length === 0 ? styles.emptyContainer : styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No shops found</Text>
              <Text style={styles.emptyText}>Try searching a different city, or be the first to add a shop!</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: 60,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.xs,
  },
  title: { fontSize: typography.fontSizes.xl, fontWeight: typography.fontWeights.bold, color: colors.primary },
  subtitle: { fontSize: typography.fontSizes.sm, color: colors.textSecondary },
  searchRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  searchInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.fontSizes.base,
    color: colors.text,
  },
  locationBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  list: { paddingVertical: spacing.sm },
  emptyContainer: { flex: 1 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl, marginTop: 60 },
  emptyTitle: { fontSize: typography.fontSizes.lg, fontWeight: typography.fontWeights.semibold, color: colors.primary, marginBottom: spacing.sm },
  emptyText: { fontSize: typography.fontSizes.base, color: colors.textSecondary, textAlign: 'center', lineHeight: 22 },
  shopCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  shopInfo: { flex: 1, marginRight: spacing.md },
  shopName: { fontSize: typography.fontSizes.md, fontWeight: typography.fontWeights.semibold, color: colors.primary, marginBottom: 2 },
  shopLocation: { fontSize: typography.fontSizes.sm, color: colors.textSecondary, marginBottom: 2 },
  shopAddress: { fontSize: typography.fontSizes.xs, color: colors.textMuted },
  shopMeta: { alignItems: 'flex-end', gap: spacing.xs },
  ratingBadge: {
    backgroundColor: colors.accent,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  ratingText: { color: colors.surface, fontWeight: typography.fontWeights.bold, fontSize: typography.fontSizes.sm },
  reviewCount: { fontSize: typography.fontSizes.xs, color: colors.textMuted },
});
