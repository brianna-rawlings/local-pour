import { useState, useCallback } from 'react';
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
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { CoffeeShop } from '../../types/database';
import { isChain } from '../../constants/chains';
import { colors, typography, spacing, radius } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';

export default function ReviewScreen() {
  const [step, setStep] = useState<'search' | 'review'>('search');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CoffeeShop[]>([]);
  const [selectedShop, setSelectedShop] = useState<CoffeeShop | null>(null);
  const [rating, setRating] = useState(7);
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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

      Alert.alert('Review posted!', `Your ${rating}/10 sip score for ${selectedShop.name} is live.`, [
        { text: 'OK', onPress: () => { setStep('search'); setSelectedShop(null); setBody(''); setPhoto(null); setRating(7); router.push('/'); } },
      ]);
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
          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search coffee shop name..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={searchShops}
              returnKeyType="search"
            />
            <TouchableOpacity style={styles.searchBtn} onPress={searchShops} disabled={loading}>
              {loading ? <ActivityIndicator size="small" color={colors.surface} /> : <Ionicons name="search" size={18} color={colors.surface} />}
            </TouchableOpacity>
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.results}>
          {searchResults.map((shop) => (
            <TouchableOpacity key={shop.id} style={styles.resultCard} onPress={() => { setSelectedShop(shop); setStep('review'); }}>
              <Text style={styles.resultName}>{shop.name}</Text>
              <Text style={styles.resultLocation}>{shop.city}, {shop.state}</Text>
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
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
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
          {/* Rating slider */}
          <Text style={styles.sectionLabel}>One Sip Score</Text>
          <View style={styles.ratingDisplay}>
            <Text style={styles.ratingNumber}>{rating}</Text>
            <Text style={styles.ratingSlash}>/10</Text>
          </View>
          <View style={styles.ratingButtons}>
            {[1,2,3,4,5,6,7,8,9,10].map((n) => (
              <TouchableOpacity
                key={n}
                style={[styles.ratingDot, rating === n && styles.ratingDotActive]}
                onPress={() => setRating(n)}
              >
                <Text style={[styles.ratingDotText, rating === n && styles.ratingDotTextActive]}>{n}</Text>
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
                <Ionicons name="camera-outline" size={28} color={colors.textMuted} />
                <Text style={styles.photoPlaceholderText}>Tap to add photo</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.submitBtn} onPress={submitReview} disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color={colors.surface} />
            ) : (
              <Text style={styles.submitText}>Post Review</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: 60,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.xs,
  },
  title: { fontSize: typography.fontSizes.xl, fontWeight: typography.fontWeights.bold, color: colors.primary },
  subtitle: { fontSize: typography.fontSizes.sm, color: colors.textSecondary },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm },
  backText: { color: colors.primary, fontSize: typography.fontSizes.base },
  searchSection: { padding: spacing.md },
  searchRow: { flexDirection: 'row', gap: spacing.sm },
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
  searchBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  results: { paddingHorizontal: spacing.md, gap: spacing.sm },
  resultCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resultName: { fontSize: typography.fontSizes.md, fontWeight: typography.fontWeights.semibold, color: colors.primary },
  resultLocation: { fontSize: typography.fontSizes.sm, color: colors.textSecondary, marginTop: 2 },
  noResultsBox: { alignItems: 'center', marginTop: spacing.xl, gap: spacing.sm },
  noResults: { color: colors.textMuted, textAlign: 'center' },
  addShopLink: { color: colors.accent, fontSize: typography.fontSizes.base, fontWeight: typography.fontWeights.semibold },
  reviewForm: { padding: spacing.md, gap: spacing.md },
  sectionLabel: { fontSize: typography.fontSizes.sm, fontWeight: typography.fontWeights.semibold, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.8 },
  ratingDisplay: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  ratingNumber: { fontSize: 56, fontWeight: typography.fontWeights.bold, color: colors.accent, lineHeight: 64 },
  ratingSlash: { fontSize: typography.fontSizes.xl, color: colors.textMuted },
  ratingButtons: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  ratingDot: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  ratingDotActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  ratingDotText: { fontSize: typography.fontSizes.sm, color: colors.textSecondary, fontWeight: typography.fontWeights.medium },
  ratingDotTextActive: { color: colors.surface, fontWeight: typography.fontWeights.bold },
  bodyInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: typography.fontSizes.base,
    color: colors.text,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  photoBtn: { borderRadius: radius.md, overflow: 'hidden' },
  photoPreview: { width: '100%', height: 200, borderRadius: radius.md },
  photoPlaceholder: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  photoPlaceholderText: { color: colors.textMuted, fontSize: typography.fontSizes.sm },
  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  submitText: { color: colors.surface, fontSize: typography.fontSizes.md, fontWeight: typography.fontWeights.semibold },
});
