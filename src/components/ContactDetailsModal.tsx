import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Mail, ShieldCheck, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { COUNTRIES, detectDefaultCountryCode, splitPhoneWithCountry } from '../data/countries';
import { BLUEPRINT_LIMITS, type UserPrivateInfo, type UserProfile } from '../types/couple';
import { CountryPhoneField } from './CountryPhoneField';

interface ContactDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUser: User;
  userProfile: UserProfile;
}

export const ContactDetailsModal: React.FC<ContactDetailsModalProps> = ({
  isOpen,
  onClose,
  firebaseUser,
  userProfile,
}) => {
  const [loading, setLoading] = useState(false);
  const [hasPrivateDoc, setHasPrivateDoc] = useState(false);
  const [email, setEmail] = useState(firebaseUser.email || '');
  const [countryCode, setCountryCode] = useState<string>(() => detectDefaultCountryCode());
  const [localPhone, setLocalPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    setSavedNotice(false);

    void (async () => {
      const path = `users/${firebaseUser.uid}/private/info`;
      try {
        const snap = await getDoc(doc(db, 'users', firebaseUser.uid, 'private', 'info'));
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() as UserPrivateInfo;
          setHasPrivateDoc(true);
          setEmail(data.email || firebaseUser.email || '');
          const parsed = splitPhoneWithCountry(data.phoneNumber || '');
          setCountryCode(parsed.countryCode);
          setLocalPhone(parsed.localNumber);
        } else {
          setHasPrivateDoc(false);
          setEmail(firebaseUser.email || '');
          setCountryCode(detectDefaultCountryCode());
          setLocalPhone('');
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.GET, path);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, firebaseUser.uid, firebaseUser.email]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice(false);

    const cleanEmail = email.trim();
    const selectedCountry = COUNTRIES.find((c) => c.code === countryCode) || COUNTRIES[0];
    const trimmedLocal = localPhone.trim();
    const combinedPhone = `${selectedCountry.dialCode} ${trimmedLocal}`.trim();

    if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.length > BLUEPRINT_LIMITS.EMAIL_MAX) {
      setError('Please enter a valid email ID.');
      return;
    }

    if (
      trimmedLocal.replace(/\D/g, '').length < 5 ||
      combinedPhone.length > BLUEPRINT_LIMITS.PHONE_MAX ||
      !BLUEPRINT_LIMITS.PHONE_PATTERN.test(combinedPhone)
    ) {
      setError('Please enter a valid phone number (5–20 digits).');
      return;
    }

    setSaving(true);
    const ref = doc(db, 'users', firebaseUser.uid, 'private', 'info');
    const path = `users/${firebaseUser.uid}/private/info`;

    try {
      if (hasPrivateDoc) {
        await updateDoc(ref, {
          email: cleanEmail,
          phoneNumber: combinedPhone,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          uid: firebaseUser.uid,
          email: cleanEmail,
          phoneNumber: combinedPhone,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setHasPrivateDoc(true);
      }
      setSavedNotice(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-details-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#EAE2E0] p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-medium text-[#A82848] mb-1">
                  Private Contact Details · {userProfile.displayName}
                </p>
                <h2
                  id="contact-details-title"
                  className="font-editorial text-2xl font-semibold text-[#1D1718]"
                >
                  Update country, phone &amp; email
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close contact details"
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-full flex items-center justify-center text-[#6F6164] hover:text-[#1D1718] hover:bg-[#F3EEED] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loading ? (
              <div className="py-10 text-center text-sm text-[#6F6164]">
                Loading your saved contact details...
              </div>
            ) : (
              <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
                <div>
                  <label
                    htmlFor="modal-contact-email"
                    className="block text-xs font-medium text-[#6F6164] mb-1.5"
                  >
                    Email ID
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-[#6F6164] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="modal-contact-email"
                      type="email"
                      required
                      maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setSavedNotice(false);
                      }}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] pl-9 pr-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
                    />
                  </div>
                </div>

                <CountryPhoneField
                  countryCode={countryCode}
                  onChangeCountryCode={(code) => {
                    setCountryCode(code);
                    setSavedNotice(false);
                  }}
                  localNumber={localPhone}
                  onChangeLocalNumber={(val) => {
                    setLocalPhone(val);
                    setSavedNotice(false);
                  }}
                  idPrefix="modal-contact"
                />

                <div className="flex items-start gap-2 text-xs text-[#6F6164] px-1">
                  <ShieldCheck className="w-4 h-4 text-[#A82848] shrink-0 mt-0.5" />
                  <span>
                    Stored privately under your own account only — never visible publicly.
                  </span>
                </div>

                <AnimatePresence>
                  {error && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="text-sm text-[#A82848] bg-[#FDF2F4] border border-[#F3D2DA] rounded-xl px-4 py-3"
                    >
                      {error}
                    </motion.p>
                  )}
                  {savedNotice && (
                    <motion.div
                      initial={{ opacity: 0, y: -4, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-sm text-[#1F7A52] bg-[#EFFAF3] border border-[#CBEBD7] rounded-xl px-4 py-3 flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Contact details saved with your selected country code.</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#EAE2E0] text-sm font-medium text-[#6F6164] hover:text-[#1D1718] transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save Contact Details'}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
