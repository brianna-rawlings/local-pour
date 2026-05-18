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
import { colors, fonts, typography, spacing, radius, shadows } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';

const WARM_MAP_STYLE = [{"elementType":"geometry","stylers":[{"color":"#f5f0e8"}]},{"elementType":"labels.text.fill","stylers":[{"color":"#523735"}]},{"elementType":"labels.text.stroke","stylers":[{"color":"#f5f1e6"}]},{"featureType":"administrative","elementType":"geometry.stroke","stylers":[{"color":"#c9b2a6"}]},{"featureType":"administrative.land_parcel","elementType":"geometry.stroke","stylers":[{"color":"#dcd2be"}]},{"featureType":"administrative.land_parcel","elementType":"labels.text.fill","stylers":[{"color":"#ae9e90"}]},{"featureType":"landscape.natural","elementType":"geometry","stylers":[{"color":"#dfd2ae"}]},{"featureType":"poi","elementType":"geometry","stylers":[{"color":"#dfd2ae"}]},{"featureType":"poi","elementType":"labels.text.fill","stylers":[{"color":"#93817c"}]},{"featureType":"poi.park","elementType":"geometry.fill","stylers":[{"color":"#a5b076"}]},{"featureType":"poi.park","elementType":"labels.text.fill","stylers":[{"color":"#447530"}]},{"featureType":"road","elementType":"geometry","stylers":[{"color":"#f5f1e6"}]},{"featureType":"road.arterial","elementType":"geometry","stylers":[{"color":"#fdfbe4"}]},{"featureType":"road.highway","elementType":"geometry","stylers":[{"color":"#f8c967"}]},{"featureType":"road.highway","elementType":"geometry.stroke","stylers":[{"color":"#e9bc62"}]},{"featureType":"road.highway.controlled_access","elementType":"geometry","stylers":[{"color":"#e98d58"}]},{"featureType":"road.highway.controlled_access","elementType":"geometry.stroke","stylers":[{"color":"#db8555"}]},{"featureType":"road.local","elementType":"labels.text.fill","stylers":[{"color":"#806b63"}]},{"featureType":"transit.line","elementType":"geometry","stylers":[{"color":"#dfd2ae"}]},{"featureType":"transit.line","elementType":"labels.text.fill","stylers":[{"color":"#8f7d77"}]},{"featureType":"transit.line","elementType":"labels.text.stroke","stylers":[{"color":"#ebe3cd"}]},{"featureType":"transit.station","elementType":"geometry","stylers":[{"color":"#dfd2ae"}]},{"featureType":"water","elementType":"geometry.fill","stylers":[{"color":"#b9d3c2"}]},{"featureType":"water","elementType":"labels.text.fill","stylers":[{"color":"#92998d"}]}];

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

      {/* Floating search bar */}
      <View style={styles.searchOverlay}>
        <View style={styles.searchRow}>
          <View style={styles.searchPill}>
            <Ionicons name="search" size={16} color={colors.textMuted} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search city or shop name..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={searchShops}
              returnKeyType="search"
            />
          </View>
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
          customMapStyle={WARM_MAP_STYLE}
        >
          {shops.map((shop) => (
            <Marker
              key={shop.id}
              coordinate={{ latitude: shop.lat, longitude: shop.lng }}
              onPress={() => setSelectedShop(shop)}
            >
              <View style={[
                styles.markerPin,
                selectedShop?.id === shop.id && styles.markerPinSelected,
              ]}>
                <Text style={styles.markerText}>
                  {shop.avg_rating != null ? shop.avg_rating.toFixed(1) : '—'}
                </Text>
              </View>
            </Marker>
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
        <View style={styles.shopCard}>
          <TouchableOpacity style={styles.dismissBtn} onPress={() => setSelectedShop(null)}>
            <Ionicons name="close" size={16} color={colors.textMuted} />
          </TouchableOpacity>
          <View style={styles.shopCardInner}>
            <View style={styles.shopCardInfo}>
              <Text style={styles.shopCardName}>{selectedShop.name}</Text>
              <Text style={styles.shopCardLocation}>
                {selectedShop.city}, {selectedShop.state}
              </Text>
              <Text style={styles.shopCardAddress} numberOfLines={1}>
                {selectedShop.address}
              </Text>
              <Text style={styles.shopCardReviews}>
                {selectedShop.review_count}{' '}
                {selectedShop.review_count === 1 ? 'review' : 'reviews'}
              </Text>
            </View>
            <View style={styles.shopCardRight}>
              <View style={styles.ratingBadge}>
                {selectedShop.avg_rating != null ? (
                  <>
                    <Text style={styles.ratingText}>
                      {selectedShop.avg_rating.toFixed(1)}
                    </Text>
                    <Text style={styles.ratingDenom}>/10</Text>
                  </>
                ) : (
                  <Text style={styles.noRatingText}>New</Text>
                )}
              </View>
            </View>
          </View>
          <View style={styles.shopCardActions}>
            <TouchableOpacity
              style={styles.shopCardReviewBtn}
              onPress={(e) => {
                e.stopPropagation?.();
                router.push({ pathname: '/(tabs)/review', params: { shopId: selectedShop.id } });
              }}
            >
              <Ionicons name="pencil-outline" size={15} color={colors.surface} />
              <Text style={styles.shopCardReviewBtnText}>Review</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.shopCardViewBtn}
              onPress={() => router.push(`/shop/${selectedShop.id}`)}
            >
              <Text style={styles.shopCardViewBtnText}>View Shop</Text>
              <Ionicons name="chevron-forward" size={15} color={colors.accent} />
            </TouchableOpacity>
          </View>
        </View>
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
  loadingText: {
    fontFamily: fonts.body,
    color: colors.textSecondary,
    fontSize: typography.fontSizes.base,
  },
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
    alignItems: 'center',
  },
  searchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    ...shadows.md,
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
  addShopBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },

  markerPin: {
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 2,
    borderColor: colors.surface,
    ...shadows.sm,
  },
  markerPinSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.accentLight,
    transform: [{ scale: 1.15 }],
  },
  markerText: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.xs,
    color: colors.surface,
  },

  mapLoadingBadge: {
    position: 'absolute',
    top: 122,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    ...shadows.sm,
  },
  mapLoadingText: {
    fontFamily: fonts.body,
    color: colors.surface,
    fontSize: typography.fontSizes.xs,
  },

  recenterBtn: {
    position: 'absolute',
    bottom: 230,
    right: spacing.md,
    backgroundColor: colors.surface,
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },

  countBadge: {
    position: 'absolute',
    bottom: 230,
    left: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    ...shadows.sm,
  },
  countText: {
    fontFamily: fonts.body,
    color: colors.surface,
    fontSize: typography.fontSizes.xs,
  },

  shopCard: {
    position: 'absolute',
    bottom: spacing.xl,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    ...shadows.lg,
  },
  shopCardInner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  shopCardInfo: { flex: 1, marginRight: spacing.md },
  shopCardName: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.lg,
    color: colors.primary,
  },
  shopCardLocation: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  shopCardAddress: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  shopCardReviews: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.xs,
    color: colors.accent,
    marginTop: spacing.xs,
  },
  shopCardRight: { alignItems: 'center' },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  ratingText: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.md,
    color: colors.surface,
  },
  ratingDenom: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.surface,
    opacity: 0.85,
  },
  noRatingText: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.xs,
    color: colors.surface,
  },
  dismissBtn: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    padding: 6,
    zIndex: 1,
  },
  shopCardActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  shopCardReviewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
  },
  shopCardReviewBtnText: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.sm,
    color: colors.surface,
  },
  shopCardViewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.accentPale,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.accentLight,
  },
  shopCardViewBtnText: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.sm,
    color: colors.accent,
  },

  emptyCard: {
    position: 'absolute',
    bottom: spacing.xl,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: 'center',
    ...shadows.md,
  },
  emptyTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.md,
    color: colors.primary,
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
});
