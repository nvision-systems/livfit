'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card, CardContent, Footer, Input, Label, Switch } from '@livfit/ui';
import {
  COUNTRY_CODE_OPTIONS,
  DEFAULT_COUNTRY_CODE,
  formatStaffDisplayName,
  isSupabaseConfigured,
  isValidPhone,
  normalizePhone,
  ROLE_LABELS,
  ROLE_MESSAGE_COLORS,
  SALUTATION_OPTIONS,
  splitPhone,
  supabase,
} from '@livfit/lib';
import { Mail, Phone, Save, ShieldCheck, User } from 'lucide-react';

export default function SettingsPage() {
  const [salutation, setSalutation] = useState('');
  const [fullName, setFullName] = useState(isSupabaseConfigured ? 'Staff Member' : 'Vikram Singh');
  const [degree, setDegree] = useState('');
  const [position, setPosition] = useState('');
  const [email, setEmail] = useState(isSupabaseConfigured ? '' : 'admin@livfit.app');
  const [phoneCode, setPhoneCode] = useState(DEFAULT_COUNTRY_CODE);
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('client_admin');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [inAppAlerts, setInAppAlerts] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user || !active) return;
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, salutation, degree, position, email, phone, role, email_alerts_enabled, in_app_alerts_enabled')
          .eq('id', me.user.id)
          .maybeSingle();
        if (!active || !profile) return;
        setSalutation((profile.salutation as string) ?? '');
        setFullName((profile.full_name as string) || me.user.email || 'Staff Member');
        setDegree((profile.degree as string) ?? '');
        setPosition((profile.position as string) ?? '');
        setEmail((profile.email as string) || me.user.email || '');
        const parsed = splitPhone(profile.phone as string | null);
        setPhoneCode(parsed.countryCode);
        setPhone(parsed.number);
        setRole((profile.role as string) || 'client_admin');
        setEmailAlerts(Boolean(profile.email_alerts_enabled ?? true));
        setInAppAlerts(Boolean(profile.in_app_alerts_enabled ?? true));
      } catch (err) {
        console.error('Failed to load profile settings:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const flashNotice = (text: string) => {
    setSavedNotice(text);
    setTimeout(() => setSavedNotice(null), 2200);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    const normalizedPhone = phone.trim() ? normalizePhone(phone, phoneCode) : '';
    if (normalizedPhone && !isValidPhone(normalizedPhone)) {
      setContactError('Enter a valid contact number (7–15 digits).');
      return;
    }
    if (!isSupabaseConfigured) {
      flashNotice('Saved (preview)');
      return;
    }
    setSaving(true);
    try {
      const { data: me } = await supabase.auth.getUser();
      if (!me.user) return;
      const { error } = await supabase
        .from('profiles')
        .update({
          salutation: salutation.trim() || null,
          full_name: fullName.trim(),
          degree: degree.trim() || null,
          position: position.trim() || null,
          phone: normalizedPhone || null,
        })
        .eq('id', me.user.id);
      if (error) {
        setContactError(error.message);
        return;
      }
      flashNotice('Saved');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const updateAlertPref = async (field: 'email_alerts_enabled' | 'in_app_alerts_enabled', val: boolean) => {
    if (!isSupabaseConfigured) return;
    try {
      const { data: me } = await supabase.auth.getUser();
      if (me.user) {
        await supabase.from('profiles').update({ [field]: val }).eq('id', me.user.id);
        flashNotice('Saved');
      }
    } catch (err) {
      console.error('Failed to save preference:', err);
    }
  };

  const roleStyle = ROLE_MESSAGE_COLORS[role] ?? ROLE_MESSAGE_COLORS.client_admin;

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Profile &amp; settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your account details, notification preferences, and support contact.
          </p>
        </div>
        {savedNotice && <Badge variant="secondary">{savedNotice}</Badge>}
      </div>

      {/* Account Header & Details */}
      <Card className="border-border/60 shadow-sm">
        <CardContent className="space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                style={{ backgroundColor: roleStyle.bg, color: roleStyle.text }}
                className="flex h-12 w-12 items-center justify-center rounded-full"
              >
                <User className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  {formatStaffDisplayName(fullName, salutation)}
                </h2>
                {(degree || position) && (
                  <p className="text-xs font-medium text-muted-foreground">
                    {[degree, position].filter(Boolean).join(' · ')}
                  </p>
                )}
                {email && <p className="text-sm text-muted-foreground">{email}</p>}
              </div>
            </div>
            <Badge
              variant="outline"
              style={{ borderColor: roleStyle.border, color: roleStyle.text, backgroundColor: roleStyle.bg }}
            >
              {ROLE_LABELS[role] ?? role}
            </Badge>
          </div>

          <form onSubmit={handleSaveProfile} className="grid gap-4 border-t border-border/70 pt-5 sm:grid-cols-2">
            <div className="grid grid-cols-[110px_1fr] gap-3 sm:col-span-2">
              <div className="space-y-1.5">
                <Label htmlFor="staff-salutation">Salutation</Label>
                <select
                  id="staff-salutation"
                  value={salutation}
                  onChange={(e) => setSalutation(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="">None</option>
                  {SALUTATION_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-full-name">Full name</Label>
                <Input
                  id="staff-full-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-degree">Degree / Credentials</Label>
              <Input
                id="staff-degree"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                placeholder="e.g. MD, DM (Hepatology)"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-position">Position / Title</Label>
              <Input
                id="staff-position"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="e.g. Senior Hepatologist"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-phone">Contact number</Label>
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
                  id="staff-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                />
              </div>
            </div>

            {contactError && (
              <p className="text-xs font-medium text-destructive sm:col-span-2">{contactError}</p>
            )}

            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" disabled={saving} className="gap-2">
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save profile'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card className="border-border/60 shadow-sm">
        <div className="flex items-center gap-2 border-b border-border px-6 py-4">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold text-foreground">Notifications</h2>
        </div>
        <CardContent className="divide-y divide-border/70 p-0">
          <div className="flex items-center justify-between px-6 py-4">
            <div>
              <p className="text-sm font-medium text-foreground">Email alerts</p>
              <p className="text-xs text-muted-foreground">Receive alerts for new help requests.</p>
            </div>
            <Switch
              checked={emailAlerts}
              onCheckedChange={(v) => {
                setEmailAlerts(v);
                void updateAlertPref('email_alerts_enabled', v);
              }}
            />
          </div>
          <div className="flex items-center justify-between px-6 py-4">
            <div>
              <p className="text-sm font-medium text-foreground">In-app alerts</p>
              <p className="text-xs text-muted-foreground">Show live badge counts inside the portal.</p>
            </div>
            <Switch
              checked={inAppAlerts}
              onCheckedChange={(v) => {
                setInAppAlerts(v);
                void updateAlertPref('in_app_alerts_enabled', v);
              }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Support & Contact */}
      <Card className="border-border/60 shadow-sm">
        <div className="border-b border-border px-6 py-4">
          <h2 className="text-base font-semibold text-foreground">Support &amp; Contact</h2>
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
