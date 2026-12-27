'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, CardContent, DateInput, Footer, Input, Label, Switch } from '@livfit/ui';
import {
  BLOOD_GROUP_OPTIONS,
  calculateAge,
  calculateBmi,
  calculateMeldNa,
  COUNTRY_CODE_OPTIONS,
  DEFAULT_COUNTRY_CODE,
  DEFAULT_LOCALE,
  GENDER_OPTIONS,
  isLocale,
  isSupabaseConfigured,
  isValidPhone,
  LOCALE_OPTIONS,
  LOCALE_STORAGE_KEY,
  meldRepo,
  normalizePhone,
  ROLE_LABELS,
  ROLE_MESSAGE_COLORS,
  splitPhone,
  supabase,
  t,
  type Locale,
} from '@livfit/lib';
import { Activity, LogOut, Mail, MessageSquare, Phone, ShieldCheck } from 'lucide-react';

export default function PatientProfilePage() {
  const router = useRouter();
  const [fullName, setFullName] = useState(isSupabaseConfigured ? 'Patient' : 'Arun K');
  const [email, setEmail] = useState(isSupabaseConfigured ? '' : 'john@example.com');
  const [role, setRole] = useState<'recipient' | 'donor'>('recipient');
  const [surgeryDate, setSurgeryDate] = useState(isSupabaseConfigured ? '' : '2026-11-12');
  const [bloodGroup, setBloodGroup] = useState('');
  const [gender, setGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [phoneCode, setPhoneCode] = useState(DEFAULT_COUNTRY_CODE);
  const [phone, setPhone] = useState('');
  const [emergencyCode, setEmergencyCode] = useState(DEFAULT_COUNTRY_CODE);
  const [emergencyContact, setEmergencyContact] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [inr, setInr] = useState('1.4');
  const [bilirubin, setBilirubin] = useState('1.8');
  const [creatinine, setCreatinine] = useState('1.1');
  const [sodium, setSodium] = useState('135');
  const [meldScore, setMeldScore] = useState<number | null>(isSupabaseConfigured ? null : 14);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [inAppAlerts, setInAppAlerts] = useState(true);
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (isLocale(stored)) setLocale(stored);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleLocaleChange = (next: Locale) => {
    setLocale(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      document.documentElement.lang = next;
      document.documentElement.dataset.lang = next;
      window.dispatchEvent(new Event('livfit-locale-change'));
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured) return;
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
        setInAppAlerts(Boolean(profile.in_app_alerts_enabled ?? true));
      } catch (err) {
        console.error('Failed to load profile:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const updateProfileField = async (patch: Record<string, unknown>) => {
    if (!isSupabaseConfigured) return;
    try {
      const { data: me } = await supabase.auth.getUser();
      if (!me.user) return;
      await supabase.from('profiles').update(patch).eq('id', me.user.id);
      setSavedNotice('Saved');
      setTimeout(() => setSavedNotice(null), 2000);
    } catch (err) {
      console.error('Failed to update profile:', err);
    }
  };

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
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
          setSavedNotice('MELD-Na saved');
          setTimeout(() => setSavedNotice(null), 2500);
        }
      } catch (err) {
        console.error('Failed to save MELD-Na record:', err);
      }
    }
  };

  const roleStyle = ROLE_MESSAGE_COLORS[role] ?? ROLE_MESSAGE_COLORS.recipient;

  const handleSignOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    router.replace('/login');
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">{t('profile.title', locale)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your account, contact details, MELD-Na score, and reminder preferences.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {savedNotice && <Badge variant="secondary">{savedNotice}</Badge>}
          <Badge
            variant="outline"
            style={{ borderColor: roleStyle.border, color: roleStyle.text, backgroundColor: roleStyle.bg }}
          >
            {ROLE_LABELS[role] ?? role}
          </Badge>
        </div>
      </div>

      {/* Account Header */}
      <Card className="border-border/60 shadow-sm">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-4">
            <div
              style={{ backgroundColor: roleStyle.bg, color: roleStyle.text }}
              className="flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold"
            >
              {(fullName || 'P').charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">{fullName}</h2>
              {email && <p className="text-sm text-muted-foreground">{email}</p>}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleSignOut} className="gap-2 text-destructive hover:text-destructive">
            <LogOut className="h-4 w-4" />
            {t('common.signOut', locale)}
          </Button>
        </CardContent>
      </Card>

      {/* Recovery Details */}
      <Card className="border-border/60 shadow-sm">
        <div className="border-b border-border px-6 py-4">
          <h2 className="text-base font-semibold text-foreground">Account &amp; recovery details</h2>
        </div>
        <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="patient-full-name">Full name</Label>
            <Input
              id="patient-full-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              onBlur={() => void updateProfileField({ full_name: fullName.trim() })}
              placeholder="Your full name"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="blood-group">Blood group</Label>
            <select
              id="blood-group"
              value={bloodGroup}
              onChange={(e) => {
                setBloodGroup(e.target.value);
                void updateProfileField({ blood_group: e.target.value || null });
              }}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Select blood group</option>
              {BLOOD_GROUP_OPTIONS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="patient-gender">Gender</Label>
            <select
              id="patient-gender"
              value={gender}
              onChange={(e) => {
                setGender(e.target.value);
                void updateProfileField({ gender: e.target.value || null });
              }}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Select gender</option>
              {GENDER_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="patient-dob">Date of birth</Label>
              {calculateAge(dateOfBirth) !== null && (
                <span className="text-xs font-medium text-muted-foreground">
                  {calculateAge(dateOfBirth)} yrs
                </span>
              )}
            </div>
            <DateInput
              id="patient-dob"
              value={dateOfBirth}
              onChange={(v) => {
                setDateOfBirth(v);
                void updateProfileField({ date_of_birth: v || null });
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="height-cm">Height (cm)</Label>
            <Input
              id="height-cm"
              type="number"
              step="0.1"
              min="1"
              placeholder="e.g. 170"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              onBlur={() => {
                const n = parseFloat(heightCm);
                void updateProfileField({ height_cm: Number.isFinite(n) && n > 0 ? n : null });
              }}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="weight-kg">Weight (kg)</Label>
              {calculateBmi(parseFloat(heightCm), parseFloat(weightKg)) !== null && (
                <Badge variant="secondary" className="text-[11px]">
                  BMI {calculateBmi(parseFloat(heightCm), parseFloat(weightKg))}
                </Badge>
              )}
            </div>
            <Input
              id="weight-kg"
              type="number"
              step="0.1"
              min="1"
              placeholder="e.g. 68"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              onBlur={() => {
                const n = parseFloat(weightKg);
                void updateProfileField({ weight_kg: Number.isFinite(n) && n > 0 ? n : null });
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="surgery-date">Surgery date</Label>
            <DateInput
              id="surgery-date"
              value={surgeryDate}
              onChange={(v) => {
                setSurgeryDate(v);
                void updateProfileField({ surgery_date: v || null });
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contact-phone">Contact number</Label>
            <div className="flex gap-2">
              <select
                aria-label="Contact country code"
                value={phoneCode}
                onChange={(e) => setPhoneCode(e.target.value)}
                className="h-10 rounded-md border border-input bg-background px-2 text-sm"
              >
                {COUNTRY_CODE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <Input
                id="contact-phone"
                type="tel"
                placeholder="e.g. 9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onBlur={() => {
                  if (!phone.trim()) {
                    setContactError(null);
                    void updateProfileField({ phone: null });
                    return;
                  }
                  const normalized = normalizePhone(phone, phoneCode);
                  if (!isValidPhone(normalized)) {
                    setContactError('Enter a valid contact number (7–15 digits).');
                    return;
                  }
                  setContactError(null);
                  void updateProfileField({ phone: normalized });
                }}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="emergency-contact">Emergency contact number</Label>
            <div className="flex gap-2">
              <select
                aria-label="Emergency contact country code"
                value={emergencyCode}
                onChange={(e) => setEmergencyCode(e.target.value)}
                className="h-10 rounded-md border border-input bg-background px-2 text-sm"
              >
                {COUNTRY_CODE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <Input
                id="emergency-contact"
                type="tel"
                placeholder="e.g. 9876500000"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                onBlur={() => {
                  if (!emergencyContact.trim()) {
                    setContactError(null);
                    void updateProfileField({ emergency_contact: null });
                    return;
                  }
                  const normalized = normalizePhone(emergencyContact, emergencyCode);
                  if (!isValidPhone(normalized)) {
                    setContactError('Enter a valid emergency contact number (7–15 digits).');
                    return;
                  }
                  setContactError(null);
                  void updateProfileField({ emergency_contact: normalized });
                }}
              />
            </div>
            {contactError && <p className="text-xs text-destructive">{contactError}</p>}
          </div>
          <div className="flex items-end">
            <Link href="/messages" className="w-full sm:w-auto">
              <Button variant="outline" className="w-full gap-2">
                <MessageSquare className="h-4 w-4" />
                Ask care team
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Deterministic UNOS MELD-Na Calculator */}
      <Card className="border-border/60 shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <h2 className="text-base font-semibold text-foreground">{t('profile.meld', locale)}</h2>
          </div>
          {meldScore !== null && <Badge>Score: {meldScore}</Badge>}
        </div>
        <CardContent className="p-6">
          <form onSubmit={handleCalculate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="meld-inr">INR</Label>
                <Input
                  id="meld-inr"
                  type="number"
                  step="any"
                  value={inr}
                  onChange={(e) => setInr(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meld-bili">Bilirubin (mg/dL)</Label>
                <Input
                  id="meld-bili"
                  type="number"
                  step="any"
                  value={bilirubin}
                  onChange={(e) => setBilirubin(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meld-creat">Creatinine (mg/dL)</Label>
                <Input
                  id="meld-creat"
                  type="number"
                  step="any"
                  value={creatinine}
                  onChange={(e) => setCreatinine(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meld-na">Sodium (mEq/L)</Label>
                <Input
                  id="meld-na"
                  type="number"
                  step="any"
                  value={sodium}
                  onChange={(e) => setSodium(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit">Calculate MELD-Na</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Reminders */}
      <Card className="border-border/60 shadow-sm">
        <div className="flex items-center gap-2 border-b border-border px-6 py-4">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold text-foreground">Reminders</h2>
        </div>
        <CardContent className="divide-y divide-border/70 p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
            <div>
              <p className="text-sm font-medium text-foreground">{t('common.language', locale)}</p>
              <p className="text-xs text-muted-foreground">Choose your display language.</p>
            </div>
            <div className="flex gap-2">
              {LOCALE_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  type="button"
                  size="sm"
                  variant={locale === opt.value ? 'default' : 'outline'}
                  onClick={() => handleLocaleChange(opt.value)}
                >
                  {opt.nativeLabel}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between px-6 py-4">
            <div>
              <p className="text-sm font-medium text-foreground">Email reminders</p>
              <p className="text-xs text-muted-foreground">Daily diet and workout summaries.</p>
            </div>
            <Switch
              checked={emailAlerts}
              onCheckedChange={(v) => {
                setEmailAlerts(v);
                void updateProfileField({ email_alerts_enabled: v });
              }}
            />
          </div>
          <div className="flex items-center justify-between px-6 py-4">
            <div>
              <p className="text-sm font-medium text-foreground">In-app reminders</p>
              <p className="text-xs text-muted-foreground">Nudges for logging meals and hydration.</p>
            </div>
            <Switch
              checked={inAppAlerts}
              onCheckedChange={(v) => {
                setInAppAlerts(v);
                void updateProfileField({ in_app_alerts_enabled: v });
              }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Support / Contact Card */}
      <Card className="border-border/60 shadow-sm">
        <div className="border-b border-border px-6 py-4">
          <h2 className="text-base font-semibold text-foreground">{t('profile.support', locale)}</h2>
          <p className="text-xs text-muted-foreground">
            Need technical help with the portal? Reach out to our team.
          </p>
        </div>
        <CardContent className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:gap-4">
            <a
              href="mailto:info@theStratup.com"
              className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
            >
              <Mail className="h-4 w-4" />
              info@theStratup.com
            </a>
            <a
              href="tel:+918681000050"
              className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
            >
              <Phone className="h-4 w-4" />
              +91 8681000050
            </a>
          </div>
          <a
            href="https://theStratup.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-muted-foreground hover:text-primary hover:underline"
          >
            theStratup.com
          </a>
        </CardContent>
      </Card>

      <Footer variant="transparent" className="border-border/50" />
    </div>
  );
}
