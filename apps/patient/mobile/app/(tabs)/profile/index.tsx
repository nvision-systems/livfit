import { useEffect, useState } from 'react';
import {
  BLOOD_GROUP_OPTIONS,
  calculateAge,
  calculateBmi,
  calculateMeldNa,
  DEFAULT_COUNTRY_CODE,
  GENDER_OPTIONS,
  isSupabaseConfigured,
  isValidPhone,
  LOCALE_OPTIONS,
  meldRepo,
  normalizePhone,
  ROLE_LABELS,
  ROLE_MESSAGE_COLORS,
  splitPhone,
  supabase,
  t,
} from '@livfit/lib';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  HeartPulse,
  LifeBuoy,
  LogOut,
  Mail,
  MessageSquare,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react-native';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { CountryCodePicker } from '../../../components/ui/CountryCodePicker';
import { DateInput } from '../../../components/ui/DateInput';
import { Badge, Button, Input } from '../../../components/ui/primitives';
import { NEUTRALS, ROLE_PALETTES } from '../../../constants/palette';
import { getDevBypassRole } from '../../../lib/devAuth';
import { useMobileLocale } from '../../../lib/locale';

export default function ProfileTabScreen() {
  const router = useRouter();
  const [locale, setLocale] = useMobileLocale();
  const bypassRole = getDevBypassRole();
  const usePreview = !isSupabaseConfigured || bypassRole !== null;
  const isDonorPreview = bypassRole === 'donor';

  const [fullName, setFullName] = useState(
    usePreview ? (isDonorPreview ? 'Meena Sundaram' : 'Arun Kumar') : 'Patient'
  );
  const [email, setEmail] = useState(
    usePreview ? (isDonorPreview ? 'meena@example.com' : 'arun@example.com') : ''
  );
  const [role, setRole] = useState<'recipient' | 'donor'>(bypassRole ?? 'recipient');
  const [surgeryDate, setSurgeryDate] = useState(
    usePreview ? (isDonorPreview ? '2026-12-03' : '2026-11-12') : ''
  );
  const [gender, setGender] = useState(
    usePreview ? (isDonorPreview ? 'female' : 'male') : ''
  );
  const [dateOfBirth, setDateOfBirth] = useState(
    usePreview ? (isDonorPreview ? '1994-09-22' : '1988-05-14') : ''
  );
  const [bloodGroup, setBloodGroup] = useState(
    usePreview ? (isDonorPreview ? 'A+' : 'O+') : ''
  );
  const [heightCm, setHeightCm] = useState(
    usePreview ? (isDonorPreview ? '160' : '172') : ''
  );
  const [weightKg, setWeightKg] = useState(
    usePreview ? (isDonorPreview ? '58' : '68') : ''
  );
  const [phoneCode, setPhoneCode] = useState(DEFAULT_COUNTRY_CODE);
  const [phone, setPhone] = useState(
    usePreview ? (isDonorPreview ? '9840123456' : '9876543210') : ''
  );
  const [emergencyCode, setEmergencyCode] = useState(DEFAULT_COUNTRY_CODE);
  const [emergencyContact, setEmergencyContact] = useState(
    usePreview ? (isDonorPreview ? '9840099988' : '9876500000') : ''
  );
  const [contactSaved, setContactSaved] = useState(false);
  const [inr, setInr] = useState('1.4');
  const [bilirubin, setBilirubin] = useState('1.8');
  const [creatinine, setCreatinine] = useState('1.1');
  const [sodium, setSodium] = useState('135');
  const [meldScore, setMeldScore] = useState<number | null>(
    usePreview ? (isDonorPreview ? null : 14) : null
  );
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [openSection, setOpenSection] = useState<'account' | 'meld' | 'prefs' | 'support' | null>('account');

  const toggleSection = (key: 'account' | 'meld' | 'prefs' | 'support') => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  const heroGradient: readonly [string, string, string] =
    role === 'donor'
      ? ['#5B21B6', '#8B5CF6', '#F8FAFC']
      : ['#0B4F33', '#1E7A52', '#F8FAFC'];

  const palette = ROLE_PALETTES[role];
  const roleColors = ROLE_MESSAGE_COLORS[role];
  const age = calculateAge(dateOfBirth);
  const bmi = calculateBmi(parseFloat(heightCm), parseFloat(weightKg));

  useEffect(() => {
    if (usePreview) return;
    let active = true;
    (async () => {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user || !active) return;
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, email, role, gender, date_of_birth, blood_group, height_cm, weight_kg, surgery_date, phone, emergency_contact, latest_meld_score, email_alerts_enabled, in_app_alerts_enabled')
          .eq('id', me.user.id)
          .maybeSingle();
        if (!active || !profile) return;
        setFullName((profile.full_name as string) || me.user.email || 'Patient');
        setEmail((profile.email as string) || me.user.email || '');
        setRole(profile.role === 'donor' ? 'donor' : 'recipient');
        setGender((profile.gender as string) ?? '');
        setDateOfBirth((profile.date_of_birth as string) ?? '');
        setBloodGroup((profile.blood_group as string) ?? '');
        setHeightCm(profile.height_cm != null ? String(profile.height_cm) : '');
        setWeightKg(profile.weight_kg != null ? String(profile.weight_kg) : '');
        setSurgeryDate((profile.surgery_date as string) ?? '');
        const parsedPhone = splitPhone(profile.phone as string | null);
        const parsedEmergency = splitPhone(profile.emergency_contact as string | null);
        setPhoneCode(parsedPhone.countryCode);
        setPhone(parsedPhone.number);
        setEmergencyCode(parsedEmergency.countryCode);
        setEmergencyContact(parsedEmergency.number);
        setMeldScore((profile.latest_meld_score as number) ?? null);
        setEmailAlerts(Boolean(profile.email_alerts_enabled ?? true));
        setAlertsEnabled(Boolean(profile.in_app_alerts_enabled ?? true));
      } catch (err) {
        console.error('Failed to load mobile profile:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveContacts = async () => {
    const normalizedPhone = phone.trim() ? normalizePhone(phone, phoneCode) : '';
    const normalizedEmergency = emergencyContact.trim()
      ? normalizePhone(emergencyContact, emergencyCode)
      : '';
    if (
      (normalizedPhone && !isValidPhone(normalizedPhone)) ||
      (normalizedEmergency && !isValidPhone(normalizedEmergency))
    ) {
      Alert.alert('Invalid number', 'Please enter valid contact numbers (7–15 digits).');
      return;
    }
    if (!isSupabaseConfigured) {
      setContactSaved(true);
      setTimeout(() => setContactSaved(false), 2000);
      return;
    }
    try {
      const { data: me } = await supabase.auth.getUser();
      if (!me.user) return;
      const hNum = parseFloat(heightCm);
      const wNum = parseFloat(weightKg);
      await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          gender: gender || null,
          date_of_birth: dateOfBirth.trim() || null,
          blood_group: bloodGroup || null,
          height_cm: Number.isFinite(hNum) && hNum > 0 ? hNum : null,
          weight_kg: Number.isFinite(wNum) && wNum > 0 ? wNum : null,
          surgery_date: surgeryDate.trim() || null,
          phone: normalizedPhone || null,
          emergency_contact: normalizedEmergency || null,
        })
        .eq('id', me.user.id);
      setContactSaved(true);
      setTimeout(() => setContactSaved(false), 2000);
    } catch (err) {
      console.error('Failed to update profile:', err);
    }
  };

  const handleToggleAlert = async (field: 'email_alerts_enabled' | 'in_app_alerts_enabled', val: boolean) => {
    if (field === 'email_alerts_enabled') setEmailAlerts(val);
    else setAlertsEnabled(val);
    if (!isSupabaseConfigured) return;
    try {
      const { data: me } = await supabase.auth.getUser();
      if (me.user) {
        await supabase.from('profiles').update({ [field]: val }).eq('id', me.user.id);
      }
    } catch (err) {
      console.error('Failed to update alert pref:', err);
    }
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    router.replace('/(auth)/login');
  };

  const handleCalculate = async () => {
    const nInr = parseFloat(inr);
    const nBili = parseFloat(bilirubin);
    const nCreat = parseFloat(creatinine);
    const nNa = parseFloat(sodium);
    if (
      !Number.isFinite(nInr) ||
      !Number.isFinite(nBili) ||
      !Number.isFinite(nCreat) ||
      !Number.isFinite(nNa)
    ) {
      return;
    }
    const score = calculateMeldNa(nInr, nBili, nCreat, nNa);
    setMeldScore(score);
    if (isSupabaseConfigured) {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (me.user) {
          const rec = await meldRepo.record({
            user_id: me.user.id,
            inr: nInr,
            bilirubin: nBili,
            creatinine: nCreat,
            sodium: nNa,
          });
          setMeldScore(rec.meld_score);
        }
      } catch (err) {
        console.error('Failed to save mobile MELD-Na:', err);
      }
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: heroGradient[0] }]} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Curved Role-Colored Gradient Hero Header */}
        <LinearGradient
          colors={heroGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={[styles.heroGlowRing, { pointerEvents: 'none' }]} />
          <View style={styles.heroRow}>
            <View style={styles.avatarRing}>
              <Text style={[styles.avatarText, { color: palette.primary }]}>
                {(fullName || 'P').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.heroInfo}>
              <Text style={styles.heroName} numberOfLines={1}>{fullName}</Text>
              {email ? <Text style={styles.heroEmail} numberOfLines={1}>{email}</Text> : null}
              <View style={styles.rolePill}>
                <Text style={styles.rolePillText}>{ROLE_LABELS[role] ?? role}</Text>
              </View>
            </View>
          </View>

          {/* Compact Vitals Glance Strip */}
          <View style={styles.glanceStrip}>
            <View style={styles.glanceItem}>
              <Text style={styles.glanceLabel}>Age</Text>
              <Text style={styles.glanceValue}>{age != null ? `${age} y` : '—'}</Text>
            </View>
            <View style={styles.glanceDivider} />
            <View style={styles.glanceItem}>
              <Text style={styles.glanceLabel}>Blood</Text>
              <Text style={styles.glanceValue}>{bloodGroup || '—'}</Text>
            </View>
            <View style={styles.glanceDivider} />
            <View style={styles.glanceItem}>
              <Text style={styles.glanceLabel}>BMI</Text>
              <Text style={styles.glanceValue}>{bmi != null ? String(bmi) : '—'}</Text>
            </View>
            <View style={styles.glanceDivider} />
            <View style={styles.glanceItem}>
              <Text style={styles.glanceLabel}>MELD-Na</Text>
              <Text style={styles.glanceValue}>{meldScore != null ? String(meldScore) : '—'}</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          {/* Account & Vitals Collapsible Card */}
          <View style={styles.card}>
            <Pressable
              onPress={() => toggleSection('account')}
              style={styles.cardHeader}
            >
              <View style={styles.cardHeaderLeft}>
                <View style={[styles.iconChip, { backgroundColor: palette.secondary }]}>
                  <User size={16} color={palette.primary} />
                </View>
                <View>
                  <Text style={styles.cardTitle}>{t('profile.account', locale)}</Text>
                  <Text style={styles.cardSubtitle}>Personal, clinical, and emergency contact</Text>
                </View>
              </View>
              <View style={styles.headerRight}>
                {contactSaved && <Badge variant="secondary" label="Saved" />}
                {openSection === 'account' ? (
                  <ChevronUp size={18} color="#64748B" />
                ) : (
                  <ChevronDown size={18} color="#64748B" />
                )}
              </View>
            </Pressable>

            {openSection === 'account' && (
              <>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Full name</Text>
              <Input value={fullName} onChangeText={setFullName} placeholder="Your full name" />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Gender</Text>
              <View style={styles.chipWrap}>
                {GENDER_OPTIONS.map((g) => {
                  const active = gender === g.value;
                  return (
                    <Pressable
                      key={g.value}
                      onPress={() => setGender(active ? '' : g.value)}
                      style={[
                        styles.chip,
                        active
                          ? { backgroundColor: roleColors.badgeBg, borderColor: roleColors.badgeBg }
                          : { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: active ? '#FFFFFF' : '#334155' }]}>
                        {g.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Date of birth</Text>
                {age !== null && <Text style={styles.hint}>{age} yrs</Text>}
              </View>
              <DateInput value={dateOfBirth} onChange={setDateOfBirth} />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Blood group</Text>
              <View style={styles.chipWrap}>
                {BLOOD_GROUP_OPTIONS.map((bg) => {
                  const active = bloodGroup === bg;
                  return (
                    <Pressable
                      key={bg}
                      onPress={() => setBloodGroup(active ? '' : bg)}
                      style={[
                        styles.chipSmall,
                        active
                          ? { backgroundColor: roleColors.badgeBg, borderColor: roleColors.badgeBg }
                          : { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: active ? '#FFFFFF' : '#334155' }]}>
                        {bg}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.twoCol}>
              <View style={styles.col}>
                <Text style={styles.label}>Height (cm)</Text>
                <Input
                  keyboardType="decimal-pad"
                  value={heightCm}
                  onChangeText={setHeightCm}
                  placeholder="e.g. 170"
                />
              </View>
              <View style={styles.col}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Weight (kg)</Text>
                  {bmi !== null && (
                    <Text style={[styles.bmiTag, { color: palette.primary }]}>BMI {bmi}</Text>
                  )}
                </View>
                <Input
                  keyboardType="decimal-pad"
                  value={weightKg}
                  onChangeText={setWeightKg}
                  placeholder="e.g. 68"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Surgery date</Text>
              <DateInput value={surgeryDate} onChange={setSurgeryDate} />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Contact number</Text>
              <View style={styles.phoneRow}>
                <CountryCodePicker value={phoneCode} onChange={setPhoneCode} />
                <Input
                  className="flex-1"
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="e.g. 9876543210"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Emergency contact number</Text>
              <View style={styles.phoneRow}>
                <CountryCodePicker value={emergencyCode} onChange={setEmergencyCode} />
                <Input
                  className="flex-1"
                  keyboardType="phone-pad"
                  value={emergencyContact}
                  onChangeText={setEmergencyContact}
                  placeholder="e.g. 9876500000"
                />
              </View>
            </View>

            <Button label="Save profile & vitals" onPress={handleSaveContacts} />
              </>
            )}
          </View>

          {/* MELD-Na Calculator Collapsible Card */}
          <View style={styles.card}>
            <Pressable
              onPress={() => toggleSection('meld')}
              style={styles.cardHeader}
            >
              <View style={styles.cardHeaderLeft}>
                <View style={[styles.iconChip, { backgroundColor: '#EFF6FF' }]}>
                  <HeartPulse size={16} color="#1D4ED8" />
                </View>
                <View>
                  <Text style={styles.cardTitle}>{t('profile.meld', locale)}</Text>
                  <Text style={styles.cardSubtitle}>UNOS standard formula</Text>
                </View>
              </View>
              <View style={styles.headerRight}>
                {meldScore !== null && (
                  <View style={[styles.scoreBadge, { backgroundColor: palette.secondary }]}>
                    <Text style={[styles.scoreBadgeText, { color: palette.primary }]}>
                      {meldScore}
                    </Text>
                  </View>
                )}
                {openSection === 'meld' ? (
                  <ChevronUp size={18} color="#64748B" />
                ) : (
                  <ChevronDown size={18} color="#64748B" />
                )}
              </View>
            </Pressable>

            {openSection === 'meld' && (
              <>
            {/* Segmented Arc Gauge (reference style) */}
            <View style={{ alignItems: 'center', marginVertical: 4 }}>
              <View style={{ width: 200, height: 120, alignItems: 'center', justifyContent: 'flex-end' }}>
                <Svg width={200} height={116} viewBox="0 0 200 116">
                  {/* Low (6-14) */}
                  <Path
                    d="M 22 104 A 78 78 0 0 1 68 32"
                    stroke={meldScore != null && meldScore <= 14 ? NEUTRALS.success : '#D1FAE5'}
                    strokeWidth={14}
                    strokeLinecap="round"
                    fill="none"
                  />
                  {/* Moderate (15-24) */}
                  <Path
                    d="M 80 28 A 78 78 0 0 1 120 28"
                    stroke={meldScore != null && meldScore >= 15 && meldScore <= 24 ? NEUTRALS.warning : '#FEF3C7'}
                    strokeWidth={14}
                    strokeLinecap="round"
                    fill="none"
                  />
                  {/* High (25-40) */}
                  <Path
                    d="M 132 32 A 78 78 0 0 1 178 104"
                    stroke={meldScore != null && meldScore >= 25 ? NEUTRALS.danger : '#FFE4E6'}
                    strokeWidth={14}
                    strokeLinecap="round"
                    fill="none"
                  />
                </Svg>
                <View style={{ position: 'absolute', bottom: 8, alignItems: 'center' }}>
                  <Text style={{ fontSize: 34, fontWeight: '800', color: '#0F172A', letterSpacing: -0.8 }}>
                    {meldScore ?? '—'}
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748B' }}>
                    {meldScore == null
                      ? 'Out of 40'
                      : meldScore <= 14
                        ? 'Stable (6–14)'
                        : meldScore <= 24
                          ? 'Moderate (15–24)'
                          : 'High Priority (25–40)'}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
                {[
                  { label: '6–14 Stable', color: NEUTRALS.success },
                  { label: '15–24 Moderate', color: NEUTRALS.warning },
                  { label: '25–40 High', color: NEUTRALS.danger },
                ].map((tier) => (
                  <View key={tier.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: tier.color }} />
                    <Text style={{ fontSize: 10, fontWeight: '600', color: '#64748B' }}>{tier.label}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.twoCol}>
              <View style={styles.col}>
                <Text style={styles.label}>INR</Text>
                <Input keyboardType="decimal-pad" value={inr} onChangeText={setInr} placeholder="1.0" />
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>Bilirubin (mg/dL)</Text>
                <Input keyboardType="decimal-pad" value={bilirubin} onChangeText={setBilirubin} placeholder="1.0" />
              </View>
            </View>

            <View style={styles.twoCol}>
              <View style={styles.col}>
                <Text style={styles.label}>Creatinine (mg/dL)</Text>
                <Input keyboardType="decimal-pad" value={creatinine} onChangeText={setCreatinine} placeholder="1.0" />
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>Sodium (mEq/L)</Text>
                <Input keyboardType="decimal-pad" value={sodium} onChangeText={setSodium} placeholder="137" />
              </View>
            </View>

            <Button variant="outline" label="Calculate & save MELD-Na" onPress={handleCalculate} />
              </>
            )}
          </View>

          {/* Preferences & Quick Actions Collapsible Card */}
          <View style={styles.card}>
            <Pressable
              onPress={() => toggleSection('prefs')}
              style={styles.cardHeader}
            >
              <View style={styles.cardHeaderLeft}>
                <View style={[styles.iconChip, { backgroundColor: NEUTRALS.successBg }]}>
                  <ShieldCheck size={16} color={NEUTRALS.success} />
                </View>
                <Text style={styles.cardTitle}>{t('profile.preferences', locale)}</Text>
              </View>
              {openSection === 'prefs' ? (
                <ChevronUp size={18} color="#64748B" />
              ) : (
                <ChevronDown size={18} color="#64748B" />
              )}
            </Pressable>

            {openSection === 'prefs' && (
              <>

            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>{t('common.language', locale)} / மொழி</Text>
                <Text style={styles.cardSubtitle}>English &amp; தமிழ்</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {LOCALE_OPTIONS.map((opt) => {
                  const active = locale === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => void setLocale(opt.value)}
                      style={[
                        styles.chipSmall,
                        active
                          ? { backgroundColor: palette.primary, borderColor: palette.primary }
                          : { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: active ? '#FFFFFF' : '#334155' }]}>
                        {opt.nativeLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.rowDivider} />

            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Email reminders</Text>
                <Text style={styles.cardSubtitle}>Daily diet &amp; recovery summaries</Text>
              </View>
              <Switch
                value={emailAlerts}
                onValueChange={(v) => void handleToggleAlert('email_alerts_enabled', v)}
                trackColor={{ true: palette.primary, false: '#CBD5E1' }}
              />
            </View>

            <View style={styles.rowDivider} />

            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>In-app reminders</Text>
                <Text style={styles.cardSubtitle}>Meal, water, and workout nudges</Text>
              </View>
              <Switch
                value={alertsEnabled}
                onValueChange={(v) => void handleToggleAlert('in_app_alerts_enabled', v)}
                trackColor={{ true: palette.primary, false: '#CBD5E1' }}
              />
            </View>

            <View style={styles.rowDivider} />

            <Pressable onPress={() => router.push('/notifications')} style={styles.linkRow}>
              <View style={styles.cardHeaderLeft}>
                <Bell size={18} color="#334155" />
                <Text style={styles.settingTitle}>Notifications</Text>
              </View>
              <ChevronRight size={18} color="#94A3B8" />
            </Pressable>

            <View style={styles.rowDivider} />

            <Pressable onPress={() => router.push('/(tabs)/chat')} style={styles.linkRow}>
              <View style={styles.cardHeaderLeft}>
                <MessageSquare size={18} color="#334155" />
                <Text style={styles.settingTitle}>Ask care team</Text>
              </View>
              <ChevronRight size={18} color="#94A3B8" />
            </Pressable>

            <View style={styles.rowDivider} />

            <Pressable onPress={handleSignOut} style={styles.linkRow}>
              <View style={styles.cardHeaderLeft}>
                <LogOut size={18} color={NEUTRALS.danger} />
                <Text style={[styles.settingTitle, { color: NEUTRALS.danger }]}>{t('common.signOut', locale)}</Text>
              </View>
            </Pressable>
              </>
            )}
          </View>

          {/* Support & Contact Collapsible Card */}
          <View style={styles.card}>
            <Pressable
              onPress={() => toggleSection('support')}
              style={styles.cardHeader}
            >
              <View style={styles.cardHeaderLeft}>
                <View style={[styles.iconChip, { backgroundColor: '#F1F5F9' }]}>
                  <LifeBuoy size={16} color="#334155" />
                </View>
                <View>
                  <Text style={styles.cardTitle}>{t('profile.support', locale)}</Text>
                  <Text style={styles.cardSubtitle}>Technical help with the app</Text>
                </View>
              </View>
              {openSection === 'support' ? (
                <ChevronUp size={18} color="#64748B" />
              ) : (
                <ChevronDown size={18} color="#64748B" />
              )}
            </Pressable>

            {openSection === 'support' && (
              <>

            <Pressable
              onPress={() => Linking.openURL('mailto:info@theStratup.com')}
              style={styles.contactBtn}
            >
              <Mail size={15} color={palette.primary} />
              <Text style={[styles.contactBtnText, { color: palette.primary }]}>
                info@theStratup.com
              </Text>
            </Pressable>

            <Pressable
              onPress={() => Linking.openURL('tel:+918681000050')}
              style={styles.contactBtn}
            >
              <Phone size={15} color={palette.primary} />
              <Text style={[styles.contactBtnText, { color: palette.primary }]}>
                +91 8681000050
              </Text>
            </Pressable>

            <Text style={styles.footerBrand}>theStratup.com</Text>
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    flex: 1,
    backgroundColor: '#F7F5F2',
  },
  scrollContent: {
    paddingBottom: 32,
  },
  hero: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    gap: 18,
    overflow: 'hidden',
  },
  heroGlowRing: {
    position: 'absolute',
    right: -48,
    top: -48,
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 20,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarRing: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 4px 14px rgba(15, 23, 42, 0.16)',
  },
  avatarText: {
    fontSize: 26,
    fontWeight: '800',
  },
  heroInfo: {
    flex: 1,
    gap: 3,
  },
  heroName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  heroEmail: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 13,
  },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  rolePillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  glanceStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 12,
    boxShadow: '0px 6px 18px rgba(15, 23, 42, 0.08)',
  },
  glanceItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  glanceLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  glanceValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  glanceDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#E2E8F0',
  },
  body: {
    paddingHorizontal: 16,
    marginTop: 18,
    gap: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    gap: 14,
    boxShadow: '0px 2px 10px rgba(15, 23, 42, 0.04)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconChip: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  bmiTag: {
    fontSize: 11,
    fontWeight: '700',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipSmall: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 12,
  },
  col: {
    flex: 1,
    gap: 6,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scoreBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  scoreBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  contactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  contactBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footerBrand: {
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
    marginTop: 2,
  },
});
