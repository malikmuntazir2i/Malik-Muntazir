import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Heart, Link2, LogOut, RefreshCw, Sparkles } from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { COUNTRIES, detectDefaultCountryCode, splitPhoneWithCountry } from '../data/countries';
import {
  BLUEPRINT_LIMITS,
  type PartnerInvite,
  type RoleLabel,
  type UserPrivateInfo,
  type UserProfile,
} from '../types/couple';
import { CountryPhoneField } from './CountryPhoneField';
import { PWAInstallBanner } from './PWAInstallBanner';

interface OnboardingFlowProps {
  firebaseUser: User | null;
  existingProfile: UserProfile | null;
  pendingInviteCode: string;
  onClearPendingInvite: () => void;
  onCancelSwitchMode?: () => void;
}

function generateSecureToken(length: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghjkmnpqrstuvwxyz';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => chars[byte % chars.length]).join('');
}

function extractInviteCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.includes('invite=')) {
    try {
      const normalized = trimmed.startsWith('http')
        ? trimmed
        : `https://placeholder.local/${trimmed.startsWith('?') ? '' : '?'}${trimmed.replace(/^[/?]+/, '')}`;
      const url = new URL(normalized);
      const fromParam = url.searchParams.get('invite')?.trim();
      if (fromParam) return fromParam;
    } catch {
      const match = trimmed.match(/invite=([a-zA-Z0-9_-]+)/);
      if (match?.[1]) return match[1];
    }
  }
  return trimmed;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  firebaseUser,
  existingProfile,
  pendingInviteCode,
  onClearPendingInvite,
  onCancelSwitchMode,
}) => {
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [mode, setMode] = useState<'create' | 'join'>(pendingInviteCode ? 'join' : 'create');
  const [displayName, setDisplayName] = useState(
    existingProfile?.displayName || firebaseUser?.displayName?.split(' ')[0] || ''
  );
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [countryCode, setCountryCode] = useState<string>(() => detectDefaultCountryCode());
  const [localPhone, setLocalPhone] = useState('');
  const [roleLabel, setRoleLabel] = useState<RoleLabel>(existingProfile?.roleLabel || 'boyfriend');
  const [relationshipNickname, setRelationshipNickname] = useState('atii is princess');
  const [anniversaryInput, setAnniversaryInput] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState(extractInviteCode(pendingInviteCode));

  const [invitePreview, setInvitePreview] = useState<PartnerInvite | null>(null);
  const [checkingInvite, setCheckingInvite] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteRetryNonce, setInviteRetryNonce] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [emblemImgFailed, setEmblemImgFailed] = useState(false);

  // Pre-fill profile and saved private contact info when signing in with an existing profile
  useEffect(() => {
    if (!firebaseUser) return;
    if (!displayName && (existingProfile?.displayName || firebaseUser.displayName)) {
      const source = existingProfile?.displayName || firebaseUser.displayName?.split(' ')[0] || '';
      setDisplayName(source.slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX));
    }
    if (!email && firebaseUser.email) {
      setEmail(firebaseUser.email);
    }

    let cancelled = false;
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', firebaseUser.uid, 'private', 'info'));
        if (cancelled || !snap.exists()) return;
        const priv = snap.data() as UserPrivateInfo;
        if (priv.email) setEmail((prev) => prev || priv.email);
        if (priv.phoneNumber) {
          const parsed = splitPhoneWithCountry(priv.phoneNumber);
          setCountryCode(parsed.countryCode);
          setLocalPhone((prev) => prev || parsed.localNumber);
        }
      } catch {
        // Non-blocking prefill
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [firebaseUser, existingProfile, displayName, email]);

  useEffect(() => {
    const extracted = extractInviteCode(pendingInviteCode);
    if (extracted) {
      setMode('join');
      setInviteCodeInput(extracted);
    }
  }, [pendingInviteCode]);

  useEffect(() => {
    const code = extractInviteCode(inviteCodeInput);
    if (!firebaseUser || mode !== 'join') {
      setInvitePreview(null);
      setInviteError('');
      setCheckingInvite(false);
      return;
    }

    if (!code) {
      setInvitePreview(null);
      setInviteError('');
      setCheckingInvite(false);
      return;
    }

    if (code.length < 8) {
      setInvitePreview(null);
      setInviteError('Invite codes are at least 8 characters — check the link or code from your partner.');
      setCheckingInvite(false);
      return;
    }

    if (!BLUEPRINT_LIMITS.ID_PATTERN.test(code)) {
      setInvitePreview(null);
      setInviteError('Invite code contains invalid characters. Paste the link or alphanumeric code only.');
      setCheckingInvite(false);
      return;
    }

    let cancelled = false;
    setCheckingInvite(true);
    setInviteError('');

    const verifyInvite = async (attempt: number): Promise<void> => {
      try {
        // Ensure auth ID token is minted and attached before querying Firestore
        await firebaseUser.getIdToken();
        const snap = await getDoc(doc(db, 'invites', code));
        if (cancelled) return;

        if (!snap.exists()) {
          setInvitePreview(null);
          setInviteError('No active partner invite was found for this link or code.');
          return;
        }

        const data = snap.data() as PartnerInvite;
        if (data.status === 'claimed') {
          setInvitePreview(null);
          setInviteError(
            data.claimedBy === firebaseUser.uid
              ? 'You already connected using this invite link.'
              : 'This invite link has already been connected.'
          );
        } else if (data.creatorId === firebaseUser.uid) {
          setInvitePreview(null);
          setInviteError('You created this invite link — share it with your partner instead.');
        } else {
          setInvitePreview(data);
          setInviteError('');
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient =
          msg.toLowerCase().includes('permission') ||
          msg.toLowerCase().includes('unavailable') ||
          msg.toLowerCase().includes('offline');

        if (attempt === 0 && isTransient) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          if (!cancelled) {
            await verifyInvite(1);
            return;
          }
        }

        setInvitePreview(null);
        if (msg.toLowerCase().includes('offline')) {
          setInviteError('You appear offline. Check your internet connection and tap Verify Again.');
        } else {
          setInviteError('Could not verify this invite link right now. Tap Verify Again or check the code.');
        }
        console.error('Invite verification error:', err);
      } finally {
        if (!cancelled) setCheckingInvite(false);
      }
    };

    void verifyInvite(0);

    return () => {
      cancelled = true;
    };
  }, [firebaseUser, mode, inviteCodeInput, inviteRetryNonce]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      setAuthError(
        msg.includes('popup-closed-by-user')
          ? 'Sign-in window closed before finishing. Please try again.'
          : msg
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setFormError('');

    const cleanName = displayName.trim();
    const cleanEmail = email.trim();
    const selectedCountry = COUNTRIES.find((c) => c.code === countryCode) || COUNTRIES[0];
    const trimmedLocal = localPhone.trim();
    const cleanPhone = `${selectedCountry.dialCode} ${trimmedLocal}`.trim();

    if (!cleanName || cleanName.length > BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) {
      setFormError('Please enter your name (1–60 characters).');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.length > BLUEPRINT_LIMITS.EMAIL_MAX) {
      setFormError('Please enter a valid email ID.');
      return;
    }
    if (
      trimmedLocal.replace(/\D/g, '').length < 5 ||
      cleanPhone.length > BLUEPRINT_LIMITS.PHONE_MAX ||
      !BLUEPRINT_LIMITS.PHONE_PATTERN.test(cleanPhone)
    ) {
      setFormError('Please select your country and enter a valid phone number (5–20 digits).');
      return;
    }

    setSubmitting(true);
    try {
      const uid = firebaseUser.uid;
      const now = serverTimestamp();
      const privateSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
      const privateRef = doc(db, 'users', uid, 'private', 'info');
      const batch = writeBatch(db);

      const writePrivateInfo = () => {
        if (privateSnap.exists()) {
          batch.update(privateRef, {
            email: cleanEmail,
            phoneNumber: cleanPhone,
            updatedAt: now,
          });
        } else {
          batch.set(privateRef, {
            uid,
            email: cleanEmail,
            phoneNumber: cleanPhone,
            createdAt: now,
            updatedAt: now,
          });
        }
      };

      if (mode === 'create') {
        const cleanNickname = relationshipNickname.trim() || 'atii is princess';
        if (cleanNickname.length > BLUEPRINT_LIMITS.NICKNAME_MAX) {
          setFormError('Relationship nickname must be 60 characters or fewer.');
          setSubmitting(false);
          return;
        }

        const coupleId = `couple_${generateSecureToken(14)}`;
        const inviteCode = generateSecureToken(12);
        const startIso = anniversaryInput ? new Date(anniversaryInput).toISOString() : '';

        batch.set(doc(db, 'couples', coupleId), {
          id: coupleId,
          nickname: cleanNickname,
          anniversaryDate: startIso,
          partnerAId: uid,
          partnerAName: cleanName,
          partnerBId: '',
          partnerBName: '',
          inviteCode,
          status: 'waiting',
          createdAt: now,
          updatedAt: now,
        });

        batch.set(doc(db, 'invites', inviteCode), {
          inviteCode,
          coupleId,
          creatorId: uid,
          creatorName: cleanName,
          coupleNickname: cleanNickname,
          claimedBy: '',
          status: 'open',
          createdAt: now,
          updatedAt: now,
        });

        if (existingProfile) {
          batch.update(doc(db, 'users', uid), {
            displayName: cleanName,
            roleLabel,
            coupleId,
            updatedAt: now,
          });
        } else {
          batch.set(doc(db, 'users', uid), {
            uid,
            displayName: cleanName,
            roleLabel,
            coupleId,
            createdAt: now,
            updatedAt: now,
          });
        }

        writePrivateInfo();

        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `couples/${coupleId}`);
        }
      } else {
        const code = extractInviteCode(inviteCodeInput);
        if (!invitePreview || !code) {
          setFormError('Please enter a valid partner invite code or link.');
          setSubmitting(false);
          return;
        }

        batch.update(doc(db, 'invites', code), {
          status: 'claimed',
          claimedBy: uid,
          updatedAt: now,
        });

        batch.update(doc(db, 'couples', invitePreview.coupleId), {
          partnerBId: uid,
          partnerBName: cleanName,
          status: 'connected',
          updatedAt: now,
        });

        if (existingProfile) {
          batch.update(doc(db, 'users', uid), {
            displayName: cleanName,
            roleLabel,
            coupleId: invitePreview.coupleId,
            updatedAt: now,
          });
        } else {
          batch.set(doc(db, 'users', uid), {
            uid,
            displayName: cleanName,
            roleLabel,
            coupleId: invitePreview.coupleId,
            createdAt: now,
            updatedAt: now,
          });
        }

        writePrivateInfo();

        try {
          await batch.commit();
          onClearPendingInvite();
          onCancelSwitchMode?.();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `invites/${code}`);
        }
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save your profile.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-[#FAF8F7] text-[#1D1718] flex flex-col">
        <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
          <span className="font-editorial text-2xl font-semibold tracking-tight text-[#1D1718] whitespace-nowrap shrink-0">
            atii is princess
          </span>
          <span className="text-xs text-[#6F6164] hidden sm:inline whitespace-nowrap">
            Private couple space
          </span>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-6 pb-12 pt-4 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <AnimatePresence>
              {pendingInviteCode && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="mb-6 border border-[#F3D2DA] bg-[#FDF2F4] rounded-2xl p-4 flex items-start gap-3"
                >
                  <Link2 className="w-4 h-4 text-[#A82848] mt-0.5 shrink-0" />
                  <div className="text-sm">
                    <p className="font-semibold text-[#1D1718]">Partner invite link detected</p>
                    <p className="text-[#6F6164] mt-0.5">
                      Sign in below with your email ID, select your country, and add your phone number to connect automatically.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <p className="text-xs font-medium text-[#A82848] mb-3">
              For two hearts only · Shared in real time
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.06] tracking-tight text-[#1D1718] mb-5 [text-wrap:balance]">
              Every second together, kept in one quiet place.
            </h1>
            <p className="text-base text-[#6F6164] leading-relaxed max-w-xl mb-8">
              Track how many months, weeks, days, hours, minutes, seconds, and milliseconds you&apos;ve been together, exchange GIF love notes on your home screen, plan romantic dates, remember cute anniversaries, and share photos.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-8">
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                disabled={authLoading}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <span>{authLoading ? 'Opening sign in...' : 'Sign up with Email ID'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#6F6164] px-1">
                Next step: choose your country &amp; phone number
              </span>
            </div>

            {authError && (
              <p className="text-sm text-[#A82848] bg-[#FDF2F4] border border-[#F3D2DA] rounded-xl px-4 py-3 mb-6">
                {authError}
              </p>
            )}

            <div className="mb-6">
              <PWAInstallBanner compact />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-6 border-t border-[#EAE2E0] text-sm">
              <div>
                <p className="font-semibold text-[#1D1718] mb-1">Home Screen GIFs</p>
                <p className="text-xs text-[#6F6164] leading-relaxed">
                  Pin sweet GIF notes right to your shared home screen.
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#1D1718] mb-1">Live Precision Clock</p>
                <p className="text-xs text-[#6F6164] leading-relaxed">
                  Months down to milliseconds since your day one.
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#1D1718] mb-1">One-Link Connect</p>
                <p className="text-xs text-[#6F6164] leading-relaxed">
                  Your partner opens your link and connects automatically.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-80 sm:h-96 lg:h-full min-h-[380px] rounded-3xl overflow-hidden border border-[#EAE2E0] bg-[#F3EEED]">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/regenerated_image_1796846918537.png"
                  alt="Couple walking hand in hand along a sunlit terrace at golden hour"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#F3EEED]">
                  <Heart className="w-10 h-10 text-[#A82848] mb-3" />
                  <p className="font-editorial text-2xl font-semibold">atii is princess</p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 text-white">
                <p className="text-xs text-white/80 mb-1">
                  Relationship nickname · Shared goals · Romantic dates
                </p>
                <p className="font-editorial text-2xl sm:text-3xl font-semibold">
                  &ldquo;atii is princess&rdquo;
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F7] text-[#1D1718] flex flex-col">
      <header className="w-full max-w-5xl mx-auto px-6 py-5 flex items-center justify-between gap-4 border-b border-[#EAE2E0]">
        <span className="font-editorial text-2xl font-semibold tracking-tight whitespace-nowrap">
          atii is princess
        </span>
        <div className="flex items-center gap-4">
          {onCancelSwitchMode && (
            <button
              type="button"
              onClick={onCancelSwitchMode}
              className="min-h-[40px] text-xs font-medium text-[#A82848] hover:underline cursor-pointer"
            >
              Back to my space
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-medium text-[#6F6164] hover:text-[#1D1718] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5">
          <div className="rounded-3xl overflow-hidden border border-[#EAE2E0] bg-white p-5">
            <div className="aspect-square rounded-2xl overflow-hidden bg-[#F3EEED] mb-4">
              {!emblemImgFailed ? (
                <img
                  src="/src/assets/images/couple_emblem_art_1796845000142.jpg"
                  alt="Pressed roses and intertwined hands illustration"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Sparkles className="w-10 h-10 text-[#A82848]" />
                </div>
              )}
            </div>
            <h2 className="font-editorial text-2xl font-semibold mb-1.5">
              Finish setting up your account
            </h2>
            <p className="text-sm text-[#6F6164] leading-relaxed">
              Select your country first so your country code fills automatically, confirm your email ID, and create your couple space or connect with your partner&apos;s invite link.
            </p>
          </div>
          <div className="mt-4">
            <PWAInstallBanner compact />
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="lg:col-span-7 bg-white border border-[#EAE2E0] rounded-3xl p-6 sm:p-8"
        >
          <div className="flex items-center gap-1 p-1 bg-[#F3EEED] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`flex-1 min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                mode === 'create'
                  ? 'bg-white text-[#1D1718] shadow-xs'
                  : 'text-[#6F6164] hover:text-[#1D1718]'
              }`}
            >
              Create Our Space
            </button>
            <button
              type="button"
              onClick={() => setMode('join')}
              className={`flex-1 min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                mode === 'join'
                  ? 'bg-white text-[#1D1718] shadow-xs'
                  : 'text-[#6F6164] hover:text-[#1D1718]'
              }`}
            >
              Join Partner&apos;s Link
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmitProfile(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="onboard-name" className="block text-xs font-medium text-[#6F6164] mb-1.5">
                  Your First Name
                </label>
                <input
                  id="onboard-name"
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Muntazir or Atii"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
                />
              </div>

              <div>
                <label htmlFor="onboard-role" className="block text-xs font-medium text-[#6F6164] mb-1.5">
                  You Are The
                </label>
                <select
                  id="onboard-role"
                  value={roleLabel}
                  onChange={(e) => setRoleLabel(e.target.value as RoleLabel)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
                >
                  <option value="boyfriend">Boyfriend</option>
                  <option value="girlfriend">Girlfriend</option>
                  <option value="partner">Partner</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="onboard-email" className="block text-xs font-medium text-[#6F6164] mb-1.5">
                Email ID
              </label>
              <input
                id="onboard-email"
                type="email"
                required
                maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
              />
            </div>

            <CountryPhoneField
              countryCode={countryCode}
              onChangeCountryCode={setCountryCode}
              localNumber={localPhone}
              onChangeLocalNumber={setLocalPhone}
              idPrefix="onboard"
            />

            <AnimatePresence mode="wait">
              {mode === 'create' ? (
                <motion.div
                  key="mode-create"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <div>
                    <label htmlFor="onboard-nickname" className="block text-xs font-medium text-[#6F6164] mb-1.5">
                      Relationship Nickname
                    </label>
                    <input
                      id="onboard-nickname"
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.NICKNAME_MAX}
                      value={relationshipNickname}
                      onChange={(e) => setRelationshipNickname(e.target.value)}
                      placeholder="atii is princess"
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
                    />
                  </div>

                  <div>
                    <label htmlFor="onboard-anniversary" className="block text-xs font-medium text-[#6F6164] mb-1.5">
                      Anniversary Start Date &amp; Time (Optional — can update on Home Screen)
                    </label>
                    <input
                      id="onboard-anniversary"
                      type="datetime-local"
                      value={anniversaryInput}
                      onChange={(e) => setAnniversaryInput(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
                    />
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="mode-join"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <label htmlFor="onboard-invite" className="block text-xs font-medium text-[#6F6164] mb-1.5">
                    Partner Invite Link or Code
                  </label>
                  <input
                    id="onboard-invite"
                    type="text"
                    required
                    value={inviteCodeInput}
                    onChange={(e) => setInviteCodeInput(extractInviteCode(e.target.value))}
                    placeholder="Paste invite link or code from your partner"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] font-mono text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
                  />

                  <AnimatePresence mode="wait">
                    {checkingInvite && (
                      <motion.p
                        key="checking-invite"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="text-xs text-[#6F6164] mt-2 inline-flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#A82848]" />
                        <span>Verifying partner invite link...</span>
                      </motion.p>
                    )}

                    {!checkingInvite && inviteError && (
                      <motion.div
                        key="invite-error"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="mt-2.5 p-3 rounded-xl bg-[#FDF2F4] border border-[#F3D2DA] flex items-center justify-between gap-3"
                      >
                        <p className="text-xs text-[#A82848]">{inviteError}</p>
                        <button
                          type="button"
                          onClick={() => setInviteRetryNonce((n) => n + 1)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-[#F3D2DA] text-xs font-medium text-[#A82848] hover:bg-[#FAF8F7] transition-colors shrink-0 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Verify Again</span>
                        </button>
                      </motion.div>
                    )}

                    {!checkingInvite && invitePreview && (
                      <motion.div
                        key="invite-verified"
                        initial={{ opacity: 0, y: 6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                        className="mt-3 p-3.5 rounded-xl bg-[#EFFAF3] border border-[#CBEBD7] text-xs text-[#1D1718] flex items-center gap-2.5"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#1F7A52] shrink-0" />
                        <span>
                          Invite verified! Connecting with{' '}
                          <span className="font-semibold">{invitePreview.creatorName}</span> in{' '}
                          <span className="font-semibold">&ldquo;{invitePreview.coupleNickname}&rdquo;</span>
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>

            {formError && (
              <p className="text-sm text-[#A82848] bg-[#FDF2F4] border border-[#F3D2DA] rounded-xl px-4 py-3">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || (mode === 'join' && !invitePreview)}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting
                ? 'Saving & connecting...'
                : mode === 'create'
                ? 'Create Space & Generate Partner Link'
                : 'Connect with Partner Now'}
            </button>
          </form>
        </motion.div>
      </main>
    </div>
  );
};
