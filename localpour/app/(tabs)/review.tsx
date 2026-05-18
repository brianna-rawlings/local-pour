import { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { CoffeeShop } from '../../types/database';
import { isChain } from '../../constants/chains';
import { colors, fonts, typography, spacing, radius, shadows } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';

export default function ReviewScreen() {
  const { shopId } = useLocalSearchParams<{ shopId?: string }>();
  const [step, setStep] = useState<'search' | 'review'>('search');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CoffeeShop[]>([]);
  const [selectedShop, setSelectedShop] = useState<CoffeeShop | null>(null);
  const [rating, setRating] = useState(7);
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!shopId) return;
    supabase.from('coffee_shops').select('*').eq('id', shopId).single()
      .then(({ data }) => { if (data) { setSelectedShop(data); setStep('review'); } });
  }, [shopId]);

  const searchShops = useCallback(async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    const { data } = await supabase
      .from('coffee_shops')
      .select('*')
      .ilike('name', `%${searchQuery}%`)
      .eq('is_chain', false)
      .limit(20);
    setSearchResults(data ?? []);
    setLoading(false);
  }, [searchQuery]);

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  };

  const submitReview = async () => {
    if (!selectedShop) return;
    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not signed in');

      let photoUrl: string | null = null;
      if (photo) {
        const fileName = `${user.id}/${Date.now()}.jpg`;
        const response = await fetch(photo);
        const blob = await response.blob();
        const { error: uploadError } = await supabase.storage
          .from('review-photos')
          .upload(fileName, blob, { contentType: 'image/jpeg' });
        if (!uploadError) {
          const { data } = supabase.storage.from('review-photos').getPublicUrl(fileName);
          photoUrl = data.publicUrl;
        }
      }

      const { error } = await supabase.from('reviews').insert({
        user_id: user.id,
        shop_id: selectedShop.id,
        rating,
        body: body.trim() || null,
        photo_url: photoUrl,
      });

      if (error) throw error;

      Alert.alert(
        'Review posted!',
        `Your ${rating}/10 sip score for ${selectedShop.name} is live.`,
        [{
          text: 'OK',
          onPress: () => {
            setStep('search');
            setSelectedShop(null);
            setBody('');
            setPhoto(null);
            setRating(7);
            router.push('/');
          },
        }]
      );
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'search') {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Leave a Review</Text>
          <Text style={styles.subtitle}>Find the shop you visited.</Text>
        </View>
        <View style={styles.searchSection}>
          <View style={styles.searchPill}>
            <Ionicons name="search" size={16} color={colors.textMuted} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search coffee shop name..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={searchShops}
              returnKeyType="search"
            />
            <TouchableOpacity onPress={searchShops} disabled={loading} style={styles.searchSubmitBtn}>
              {loading
                ? <ActivityIndicator size="small" color={colors.surface} />
                : <Ionicons name="arrow-forward" size={16} color={colors.surface} />
              }
            </TouchableOpacity>
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.results}>
          {searchResults.map((shop) => (
            <TouchableOpacity
              key={shop.id}
              style={styles.resultCard}
              onPress={() => { setSelectedShop(shop); setStep('review'); }}
            >
              <View style={styles.resultInfo}>
                <Text style={styles.resultName}>{shop.name}</Text>
                <Text style={styles.resultLocation}>{shop.city}, {shop.state}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
          {searchResults.length === 0 && searchQuery.length > 0 && !loading && (
            <View style={styles.noResultsBox}>
              <Text style={styles.noResults}>No results found.</Text>
              <TouchableOpacity onPress={() => router.push('/add-shop')}>
                <Text style={styles.addShopLink}>+ Add this shop to Daily Drip</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setStep('search')} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={colors.primary} />
            <Text style={styles.backText}>Change shop</Text>
          </TouchableOpacity>
          <Text style={styles.title}>{selectedShop?.name}</Text>
          <Text style={styles.subtitle}>{selectedShop?.city}, {selectedShop?.state}</Text>
        </View>

        <View style={styles.reviewForm}>
          {/* Rating */}
          <Text style={styles.sectionLabel}>One Sip Score</Text>
          <View style={styles.ratingDisplayRow}>
            <Text style={styles.ratingNumber}>{rating}</Text>
            <Text style={styles.ratingSlash}>/10</Text>
          </View>
          <View style={styles.ratingPills}>
            {[1,2,3,4,5,6,7,8,9,10].map((n) => (
              <TouchableOpacity
                key={n}
                style={[
                  styles.ratingPill,
                  rating === n && styles.ratingPillActive,
                ]}
                onPress={() => setRating(n)}
                activeOpacity={0.75}
              >
                <Text style={[
                  styles.ratingPillText,
                  rating === n && styles.ratingPillTextActive,
                ]}>
                  {n}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Review text */}
          <Text style={styles.sectionLabel}>What did you think?</Text>
          <TextInput
            style={styles.bodyInput}
            placeholder="Describe the vibe, the coffee, the experience..."
            placeholderTextColor={colors.textMuted}
            value={body}
            onChangeText={setBody}
            multiline
            numberOfLines={4}
          />

          {/* Photo */}
          <Text style={styles.sectionLabel}>Add a Photo (optional)</Text>
          <TouchableOpacity style={styles.photoBtn} onPress={pickPhoto}>
            {photo ? (
              <Image source={{ uri: photo }} style={styles.photoPreview} />
            ) : (
              <View style={styles.photoPlaceholder}>
                <Ionicons name="camera-outline" size={32} color={colors.textMuted} />
                <Text style={styles.photoPlaceholderText}>Tap to add a photo</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.submitBtn}
            onPress={submitReview}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color={colors.surface} />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={20} color={colors.surface} />
                <Text style={styles.submitText}>Post Review</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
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
    paddingBottom: spacing.lg,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.xs,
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
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  backText: {
    fontFamily: fonts.body,
    color: colors.primary,
    fontSize: typography.fontSizes.base,
  },
  searchSection: {
    padding: spacing.md,
    paddingBottom: spacing.sm,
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
  results: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadows.sm,
  },
  resultInfo: { flex: 1 },
  resultName: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.md,
    color: colors.primary,
  },
  resultLocation: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  noResultsBox: {
    alignItems: 'center',
    marginTop: spacing.xl,
    gap: spacing.sm,
  },
  noResults: {
    fontFamily: fonts.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  addShopLink: {
    fontFamily: fonts.bodySemibold,
    color: colors.accent,
    fontSize: typography.fontSizes.base,
  },
  reviewForm: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  sectionLabel: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: spacing.xs,
  },
  ratingDisplayRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  ratingNumber: {
    fontFamily: fonts.heading,
    fontSize: 64,
    color: colors.accent,
    lineHeight: 72,
  },
  ratingSlash: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xl,
    color: colors.textMuted,
  },
  ratingPills: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  ratingPill: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  ratingPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
    transform: [{ scale: 1.15 }],
    ...shadows.sm,
  },
  ratingPillText: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
  },
  ratingPillTextActive: {
    fontFamily: fonts.bodySemibold,
    color: colors.surface,
  },
  bodyInput: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    fontSize: typography.fontSizes.base,
    fontFamily: fonts.body,
    color: colors.text,
    minHeight: 110,
    textAlignVertical: 'top',
    ...shadows.sm,
  },
  photoBtn: {
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  photoPreview: {
    width: '100%',
    height: 200,
    borderRadius: radius.lg,
  },
  photoPlaceholder: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
    height: 130,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  photoPlaceholderText: {
    fontFamily: fonts.body,
    color: colors.textMuted,
    fontSize: typography.fontSizes.sm,
  },
  submitBtn: {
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
  submitText: {
    fontFamily: fonts.bodySemibold,
    color: colors.surface,
    fontSize: typography.fontSizes.md,
    letterSpacing: 0.2,
  },
});
