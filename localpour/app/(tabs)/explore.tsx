import { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { CoffeeShop } from '../../types/database';
import { colors, typography, spacing, radius } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';

export default function ExploreScreen() {
  const [shops, setShops] = useState<CoffeeShop[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapLoading, setMapLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedShop, setSelectedShop] = useState<CoffeeShop | null>(null);
  const [currentRegion, setCurrentRegion] = useState<Region | null>(null);
  const mapRef = useRef<MapView>(null);
  const fetchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch shops for whatever region is currently visible on the map
  const fetchForRegion = useCallback(async (region: Region) => {
    const latDelta = region.latitudeDelta / 2;
    const lngDelta = region.longitudeDelta / 2;

    const { data } = await supabase
      .from('coffee_shops')
      .select('*')
      .eq('is_chain', false)
      .eq('status', 'approved')
      .gte('lat', region.latitude - latDelta)
      .lte('lat', region.latitude + latDelta)
      .gte('lng', region.longitude - lngDelta)
      .lte('lng', region.longitude + lngDelta)
      .order('avg_rating', { ascending: false })
      .limit(100);

    if (data) setShops(data);
  }, []);

  // Debounced region change — waits until user stops panning before fetching
  const onRegionChangeComplete = useCallback((region: Region) => {
    setCurrentRegion(region);
    setSelectedShop(null);
    if (fetchTimeout.current) clearTimeout(fetchTimeout.current);
    setMapLoading(true);
    fetchTimeout.current = setTimeout(async () => {
      await fetchForRegion(region);
      setMapLoading(false);
    }, 500);
  }, [fetchForRegion]);

  // Auto-load on open using current location
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location needed', 'Allow location access to find coffee shops near you.');
        setLoading(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude: lat, longitude: lng } = loc.coords;
      setUserLocation({ lat, lng });

      const initialRegion: Region = {
        latitude: lat,
        longitude: lng,
        latitudeDelta: 0.3,
        longitudeDelta: 0.3,
      };
      setCurrentRegion(initialRegion);
      await fetchForRegion(initialRegion);
      setLoading(false);
    })();

    return () => { if (fetchTimeout.current) clearTimeout(fetchTimeout.current); };
  }, []);

  const searchShops = useCallback(async () => {
    if (!searchQuery.trim()) return;
    setMapLoading(true);
    const { data } = await supabase
      .from('coffee_shops')
      .select('*')
      .eq('is_chain', false)
      .eq('status', 'approved')
      .or(`name.ilike.%${searchQuery}%,city.ilike.%${searchQuery}%,state.ilike.%${searchQuery}%`)
      .order('avg_rating', { ascending: false })
      .limit(100);

    if (data && data.length > 0) {
      setShops(data);
      const newRegion = {
        latitude: data[0].lat,
        longitude: data[0].lng,
        latitudeDelta: 0.3,
        longitudeDelta: 0.3,
      };
      mapRef.current?.animateToRegion(newRegion, 800);
    }
    setMapLoading(false);
  }, [searchQuery]);

  const recenterMap = () => {
    if (!userLocation) return;
    const region: Region = {
      latitude: userLocation.lat,
      longitude: userLocation.lng,
      latitudeDelta: 0.3,
      longitudeDelta: 0.3,
    };
    mapRef.current?.animateToRegion(region, 600);
  };

  const initialRegion: Region | undefined = userLocation
    ? { latitude: userLocation.lat, longitude: userLocation.lng, latitudeDelta: 0.3, longitudeDelta: 0.3 }
    : undefined;

  return (
    <View style={styles.container}>

      {/* Search bar */}
      <View style={styles.searchOverlay}>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search city or shop name..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={searchShops}
            returnKeyType="search"
          />
          <TouchableOpacity style={styles.searchBtn} onPress={searchShops}>
            <Ionicons name="search" size={18} color={colors.surface} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.addShopBtn} onPress={() => router.push('/add-shop')}>
            <Ionicons name="add" size={22} color={colors.surface} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Initial load spinner */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.loadingText}>Finding coffee near you...</Text>
        </View>
      ) : (
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={initialRegion}
          onRegionChangeComplete={onRegionChangeComplete}
          showsUserLocation
          showsMyLocationButton={false}
        >
          {shops.map((shop) => (
            <Marker
              key={shop.id}
              coordinate={{ latitude: shop.lat, longitude: shop.lng }}
              title={shop.name}
              description={shop.avg_rating != null ? `${shop.avg_rating}/10 · ${shop.city}` : shop.city}
              pinColor={selectedShop?.id === shop.id ? colors.primary : colors.accent}
              onPress={() => setSelectedShop(shop)}
            />
          ))}
        </MapView>
      )}

      {/* Pan-to-load indicator */}
      {mapLoading && (
        <View style={styles.mapLoadingBadge}>
          <ActivityIndicator size="small" color={colors.surface} />
          <Text style={styles.mapLoadingText}>Loading shops...</Text>
        </View>
      )}

      {/* Recenter button */}
      {!loading && (
        <TouchableOpacity style={styles.recenterBtn} onPress={recenterMap}>
          <Ionicons name="navigate" size={20} color={colors.primary} />
        </TouchableOpacity>
      )}

      {/* Shop count badge */}
      {!loading && !mapLoading && shops.length > 0 && (
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{shops.length} local shops in view</Text>
        </View>
      )}

      {/* Selected shop card */}
      {selectedShop && (
        <TouchableOpacity
          style={styles.shopCard}
          onPress={() => router.push(`/shop/${selectedShop.id}`)}
          activeOpacity={0.9}
        >
          <View style={styles.shopCardInner}>
            <View style={styles.shopCardInfo}>
              <Text style={styles.shopCardName}>{selectedShop.name}</Text>
              <Text style={styles.shopCardLocation}>{selectedShop.city}, {selectedShop.state}</Text>
              <Text style={styles.shopCardAddress} numberOfLines={1}>{selectedShop.address}</Text>
              <Text style={styles.shopCardReviews}>
                {selectedShop.review_count} {selectedShop.review_count === 1 ? 'review' : 'reviews'}
              </Text>
            </View>
            <View style={styles.shopCardRight}>
              <View style={styles.ratingBadge}>
                {selectedShop.avg_rating != null ? (
                  <>
                    <Text style={styles.ratingText}>{selectedShop.avg_rating.toFixed(1)}</Text>
                    <Text style={styles.ratingDenom}>/10</Text>
                  </>
                ) : (
                  <Text style={styles.noRatingText}>New</Text>
                )}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} style={{ marginTop: spacing.sm }} />
            </View>
          </View>
          <TouchableOpacity style={styles.dismissBtn} onPress={() => setSelectedShop(null)}>
            <Ionicons name="close" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </TouchableOpacity>
      )}

      {/* Empty state */}
      {!loading && !mapLoading && shops.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No local shops in this area</Text>
          <Text style={styles.emptyText}>Pan to another area or search a city!</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md },
  loadingText: { color: colors.textSecondary, fontSize: typography.fontSizes.base },
  map: { flex: 1 },

  searchOverlay: {
    position: 'absolute',
    top: 60,
    left: spacing.md,
    right: spacing.md,
    zIndex: 10,
  },
  searchRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.fontSizes.base,
    color: colors.text,
  },
  searchBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addShopBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  mapLoadingBadge: {
    position: 'absolute',
    top: 120,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  mapLoadingText: { color: colors.surface, fontSize: typography.fontSizes.xs, fontWeight: typography.fontWeights.medium },

  recenterBtn: {
    position: 'absolute',
    bottom: 220,
    right: spacing.md,
    backgroundColor: colors.surface,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },

  countBadge: {
    position: 'absolute',
    bottom: 220,
    left: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  countText: { color: colors.surface, fontSize: typography.fontSizes.xs, fontWeight: typography.fontWeights.semibold },

  shopCard: {
    position: 'absolute',
    bottom: spacing.xl,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  shopCardInner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  shopCardInfo: { flex: 1, marginRight: spacing.md },
  shopCardName: { fontSize: typography.fontSizes.md, fontWeight: typography.fontWeights.bold, color: colors.primary },
  shopCardLocation: { fontSize: typography.fontSizes.sm, color: colors.textSecondary, marginTop: 2 },
  shopCardAddress: { fontSize: typography.fontSizes.xs, color: colors.textMuted, marginTop: 2 },
  shopCardReviews: { fontSize: typography.fontSizes.xs, color: colors.accent, marginTop: spacing.xs, fontWeight: typography.fontWeights.medium },
  shopCardRight: { alignItems: 'center' },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: colors.accent,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  ratingText: { fontSize: typography.fontSizes.md, fontWeight: typography.fontWeights.bold, color: colors.surface },
  ratingDenom: { fontSize: typography.fontSizes.xs, color: colors.surface, opacity: 0.8 },
  noRatingText: { fontSize: typography.fontSizes.xs, fontWeight: typography.fontWeights.bold, color: colors.surface },
  dismissBtn: { position: 'absolute', top: spacing.sm, right: spacing.sm, padding: 4 },

  emptyCard: {
    position: 'absolute',
    bottom: spacing.xl,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  emptyTitle: { fontSize: typography.fontSizes.md, fontWeight: typography.fontWeights.semibold, color: colors.primary },
  emptyText: { fontSize: typography.fontSizes.sm, color: colors.textSecondary, marginTop: spacing.xs },
});
