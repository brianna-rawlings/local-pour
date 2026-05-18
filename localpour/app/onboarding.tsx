import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { colors, fonts, typography, spacing, radius, shadows } from '../constants/theme';

const USERNAME_REGEX = /^[a-z0-9_]+$/;

const FEATURES = [
  {
    icon: 'map-outline' as const,
    title: 'Explore',
    description: 'Find independent coffee shops near you',
  },
  {
    icon: 'star-outline' as const,
    title: 'Rate & Review',
    description: 'Give every sip a score from 1 to 10',
  },
  {
    icon: 'people-outline' as const,
    title: 'Follow Friends',
    description: 'See what other coffee lovers are drinking',
  },
];

export default function OnboardingScreen() {
  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setUserId(user.id);
    })();
  }, []);

  function handleContinue() {
    if (!displayName.trim()) {
      Alert.alert('Missing field', 'Please enter your display name.');
      return;
    }
    if (!username.trim()) {
      Alert.alert('Missing field', 'Please choose a username.');
      return;
    }
    if (!USERNAME_REGEX.test(username)) {
      setUsernameError('Username can only contain lowercase letters, numbers, and underscores.');
      return;
    }
    setUsernameError('');
    setStep(2);
  }

  async function handleLetsGo() {
    if (!userId) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('profiles').upsert({
        id: userId,
        username,
        display_name: displayName.trim(),
      });
      if (error) throw error;
      router.replace('/(tabs)');
    } catch (e: any) {
      Alert.alert('Error', e.message);
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {step === 1 ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Heading */}
          <Text style={styles.heading}>{'Welcome to\nDaily Drip'}</Text>
          <Text style={styles.subtext}>Let's set up your profile before you start exploring.</Text>

          {/* Display Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Display Name</Text>
            <TextInput
              style={styles.input}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your display name"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
              returnKeyType="next"
            />
          </View>

          {/* Username */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Username</Text>
            <TextInput
              style={[styles.input, usernameError ? styles.inputError : null]}
              value={username}
              onChangeText={(t) => {
                setUsername(t.toLowerCase().replace(/\s/g, ''));
                if (usernameError) setUsernameError('');
              }}
              placeholder="your_username"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
            />
            {usernameError ? (
              <Text style={styles.errorText}>{usernameError}</Text>
            ) : (
              <Text style={styles.hintText}>Lowercase letters, numbers, and underscores only</Text>
            )}
          </View>

          {/* Continue button */}
          <TouchableOpacity style={styles.primaryBtn} onPress={handleContinue}>
            <Text style={styles.primaryBtnText}>Continue</Text>
          </TouchableOpacity>

          {/* Progress dots */}
          <View style={styles.dotsRow}>
            <View style={[styles.dot, styles.dotFilled]} />
            <View style={[styles.dot, styles.dotEmpty]} />
          </View>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Heading */}
          <Text style={styles.heading}>You're all set!</Text>
          <Text style={styles.subtext}>Here's what you can do on Daily Drip.</Text>

          {/* Feature rows */}
          <View style={styles.featuresCard}>
            {FEATURES.map((feature, index) => (
              <View
                key={feature.title}
                style={[
                  styles.featureRow,
                  index < FEATURES.length - 1 && styles.featureRowBorder,
                ]}
              >
                <View style={styles.featureIconCircle}>
                  <Ionicons name={feature.icon} size={20} color={colors.accent} />
                </View>
                <View style={styles.featureText}>
                  <Text style={styles.featureTitle}>{feature.title}</Text>
                  <Text style={styles.featureDescription}>{feature.description}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Let's Go button */}
          <TouchableOpacity
            style={[styles.primaryBtn, styles.letsGoBtn, saving && styles.btnDisabled]}
            onPress={handleLetsGo}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={colors.surface} size="small" />
            ) : (
              <Text style={styles.primaryBtnText}>Let's Go</Text>
            )}
          </TouchableOpacity>

          {/* Progress dots */}
          <View style={styles.dotsRow}>
            <View style={[styles.dot, styles.dotFilled]} />
            <View style={[styles.dot, styles.dotFilled]} />
          </View>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingTop: 80,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.xxxl,
    color: colors.primary,
    lineHeight: 48,
    marginBottom: spacing.xs,
  },
  subtext: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.sm,
  },
  fieldGroup: {
    gap: spacing.xs,
  },
  label: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  input: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.text,
  },
  inputError: {
    borderColor: colors.error,
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.error,
    marginTop: 2,
  },
  hintText: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.sm,
    ...shadows.md,
  },
  letsGoBtn: {
    marginTop: spacing.xl,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.md,
    color: colors.surface,
    letterSpacing: 0.3,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  dotFilled: {
    backgroundColor: colors.accent,
  },
  dotEmpty: {
    backgroundColor: colors.border,
  },
  featuresCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
    ...shadows.sm,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  featureRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  featureIconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.accentPale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
    gap: 2,
  },
  featureTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.base,
    color: colors.text,
  },
  featureDescription: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    lineHeight: 18,
  },
});
