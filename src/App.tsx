import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarHeart,
  Gamepad2,
  Heart,
  Home,
  Image as ImageIcon,
  Link2,
  LogOut,
  MessageCircleHeart,
  Phone,
  Target,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { soundFx } from './utils/soundFx';
import type {
  ActiveTab,
  ChatMessage,
  CoupleCustomGif,
  CoupleSpace,
  CuteAnniversary,
  GifMessage,
  RomanticDate,
  SharedGoal,
  SharedPhoto,
  UserProfile,
} from './types/couple';
import { OnboardingFlow } from './components/OnboardingFlow';
import { HomeScreenView } from './components/HomeScreenView';
import { ChatView } from './components/ChatView';
import { DatesAndAnniversariesView } from './components/DatesAndAnniversariesView';
import { GoalsView } from './components/GoalsView';
import { GamesHubView } from './components/GamesHubView';
import { PhotosView } from './components/PhotosView';
import { ShareInviteModal } from './components/ShareInviteModal';
import { ContactDetailsModal } from './components/ContactDetailsModal';
import { AnimatedGifCard } from './components/AnimatedGifCard';

const INVITE_STORAGE_KEY = 'atii_pending_invite_code';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [couple, setCouple] = useState<CoupleSpace | null>(null);

  const [gifMessages, setGifMessages] = useState<GifMessage[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [customGifs, setCustomGifs] = useState<CoupleCustomGif[]>([]);
  const [goals, setGoals] = useState<SharedGoal[]>([]);
  const [dates, setDates] = useState<RomanticDate[]>([]);
  const [anniversaries, setAnniversaries] = useState<CuteAnniversary[]>([]);
  const [photos, setPhotos] = useState<SharedPhoto[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [datesSubTab, setDatesSubTab] = useState<'dates' | 'anniversaries'>('dates');
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [forceSwitchInvite, setForceSwitchInvite] = useState(false);
  const [incomingGifAlert, setIncomingGifAlert] = useState<GifMessage | null>(null);
  const [incomingChatAlert, setIncomingChatAlert] = useState<ChatMessage | null>(null);
  const [unseenGifCount, setUnseenGifCount] = useState(0);
  const [unseenChatCount, setUnseenChatCount] = useState(0);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const seenGifIdsRef = useRef<Set<string>>(new Set());
  const gifsInitializedRef = useRef(false);
  const seenChatIdsRef = useRef<Set<string>>(new Set());
  const chatInitializedRef = useRef(false);
  const activeTabRef = useRef<ActiveTab>('home');
  activeTabRef.current = activeTab;

  const [pendingInviteCode, setPendingInviteCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('invite')?.trim() || '';
    if (fromUrl) {
      localStorage.setItem(INVITE_STORAGE_KEY, fromUrl);
      return fromUrl;
    }
    return localStorage.getItem(INVITE_STORAGE_KEY) || '';
  });

  const handleClearPendingInvite = () => {
    localStorage.removeItem(INVITE_STORAGE_KEY);
    setPendingInviteCode('');
    if (window.location.search.includes('invite=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleRequestNotifications = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
    } catch {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  const showDeviceNotification = useCallback(async (title: string, body: string, tag: string) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag,
          });
          return;
        }
      }
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
        tag,
      });
    } catch {
      // Ignore environments that restrict Notification constructor
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'home') {
      setUnseenGifCount(0);
    }
    if (activeTab === 'chat') {
      setUnseenChatCount(0);
    }
    if (activeTab === 'home' || activeTab === 'chat') {
      const nav = navigator as Navigator & { clearAppBadge?: () => Promise<void> };
      void nav.clearAppBadge?.().catch(() => {});
    }
  }, [activeTab]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setUserProfile(null);
        setCouple(null);
        setProfileLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = firebaseUser?.uid || '';

  // Subscribe to current user's profile
  useEffect(() => {
    if (!authReady || !uid) return;
    setProfileLoading(true);
    const path = `users/${uid}`;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        setUserProfile(snap.exists() ? (snap.data() as UserProfile) : null);
        setProfileLoading(false);
      },
      (error) => {
        setProfileLoading(false);
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
    return unsub;
  }, [authReady, uid]);

  const coupleId = userProfile?.coupleId || '';

  // Subscribe to couple document
  useEffect(() => {
    if (!authReady || !uid || !coupleId) {
      setCouple(null);
      return;
    }
    const path = `couples/${coupleId}`;
    const unsub = onSnapshot(
      doc(db, 'couples', coupleId),
      (snap) => {
        setCouple(snap.exists() ? (snap.data() as CoupleSpace) : null);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
    return unsub;
  }, [authReady, uid, coupleId]);

  // Subscribe to couple subcollections (single-field query + client sort = zero composite index requirement)
  useEffect(() => {
    seenGifIdsRef.current.clear();
    gifsInitializedRef.current = false;
    seenChatIdsRef.current.clear();
    chatInitializedRef.current = false;

    if (!authReady || !uid || !coupleId) {
      setGifMessages([]);
      setChatMessages([]);
      setCustomGifs([]);
      setGoals([]);
      setDates([]);
      setAnniversaries([]);
      setPhotos([]);
      return;
    }

    const gifsPath = `couples/${coupleId}/gifMessages`;
    const unsubGifs = onSnapshot(
      query(collection(db, 'couples', coupleId, 'gifMessages'), where('coupleId', '==', coupleId), limit(100)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GifMessage, 'id'>) }));
        items.sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()));

        if (!gifsInitializedRef.current) {
          items.forEach((item) => seenGifIdsRef.current.add(item.id));
          gifsInitializedRef.current = true;
        } else {
          const freshFromPartner = items.filter(
            (item) => !seenGifIdsRef.current.has(item.id) && item.senderId !== uid
          );
          items.forEach((item) => seenGifIdsRef.current.add(item.id));

          if (freshFromPartner.length > 0) {
            const newest = freshFromPartner[0];
            soundFx.playCoin();
            setIncomingGifAlert(newest);

            const isHomeVisible =
              activeTabRef.current === 'home' && document.visibilityState === 'visible';
            if (!isHomeVisible) {
              setUnseenGifCount((prev) => {
                const next = prev + freshFromPartner.length;
                const nav = navigator as Navigator & {
                  setAppBadge?: (count?: number) => Promise<void>;
                };
                void nav.setAppBadge?.(next).catch(() => {});
                return next;
              });
            }

            if (document.visibilityState !== 'visible' || activeTabRef.current !== 'home') {
              void showDeviceNotification(
                `${newest.senderName} sent a GIF to your Home Screen`,
                newest.caption,
                `atii-gif-${newest.id}`
              );
            }
          }
        }

        setGifMessages(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, gifsPath)
    );

    const chatPath = `couples/${coupleId}/chatMessages`;
    const unsubChat = onSnapshot(
      query(collection(db, 'couples', coupleId, 'chatMessages'), where('coupleId', '==', coupleId), limit(120)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }));
        items.sort((a, b) => (a.createdAt?.toMillis() ?? Date.now()) - (b.createdAt?.toMillis() ?? Date.now()));

        if (!chatInitializedRef.current) {
          items.forEach((item) => seenChatIdsRef.current.add(item.id));
          chatInitializedRef.current = true;
        } else {
          const freshFromPartner = items.filter(
            (item) => !seenChatIdsRef.current.has(item.id) && item.senderId !== uid
          );
          items.forEach((item) => seenChatIdsRef.current.add(item.id));

          if (freshFromPartner.length > 0) {
            const newest = freshFromPartner[freshFromPartner.length - 1];
            const isChatVisible =
              activeTabRef.current === 'chat' && document.visibilityState === 'visible';
            if (!isChatVisible) {
              soundFx.playCoin();
              setIncomingChatAlert(newest);
              setUnseenChatCount((prev) => {
                const next = prev + freshFromPartner.length;
                const nav = navigator as Navigator & {
                  setAppBadge?: (count?: number) => Promise<void>;
                };
                void nav.setAppBadge?.(next).catch(() => {});
                return next;
              });
              void showDeviceNotification(
                `New message from ${newest.senderName}`,
                newest.text || 'Sent you an animated GIF',
                `atii-chat-${newest.id}`
              );
            }
          }
        }

        setChatMessages(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, chatPath)
    );

    const customGifsPath = `couples/${coupleId}/customGifs`;
    const unsubCustomGifs = onSnapshot(
      query(collection(db, 'couples', coupleId, 'customGifs'), where('coupleId', '==', coupleId), limit(60)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoupleCustomGif, 'id'>) }));
        items.sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()));
        setCustomGifs(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, customGifsPath)
    );

    const goalsPath = `couples/${coupleId}/goals`;
    const unsubGoals = onSnapshot(
      query(collection(db, 'couples', coupleId, 'goals'), where('coupleId', '==', coupleId), limit(40)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SharedGoal, 'id'>) }));
        items.sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()));
        setGoals(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, goalsPath)
    );

    const datesPath = `couples/${coupleId}/dates`;
    const unsubDates = onSnapshot(
      query(collection(db, 'couples', coupleId, 'dates'), where('coupleId', '==', coupleId), limit(30)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RomanticDate, 'id'>) }));
        items.sort((a, b) => a.dateTime.localeCompare(b.dateTime));
        setDates(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, datesPath)
    );

    const annivPath = `couples/${coupleId}/anniversaries`;
    const unsubAnniv = onSnapshot(
      query(collection(db, 'couples', coupleId, 'anniversaries'), where('coupleId', '==', coupleId), limit(30)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CuteAnniversary, 'id'>) }));
        items.sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()));
        setAnniversaries(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, annivPath)
    );

    const photosPath = `couples/${coupleId}/photos`;
    const unsubPhotos = onSnapshot(
      query(collection(db, 'couples', coupleId, 'photos'), where('coupleId', '==', coupleId), limit(24)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SharedPhoto, 'id'>) }));
        items.sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()));
        setPhotos(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, photosPath)
    );

    return () => {
      unsubGifs();
      unsubChat();
      unsubCustomGifs();
      unsubGoals();
      unsubDates();
      unsubAnniv();
      unsubPhotos();
    };
  }, [authReady, uid, coupleId, showDeviceNotification]);

  if (!authReady || (firebaseUser && profileLoading)) {
    return (
      <div className="min-h-screen bg-[#FAF8F7] text-[#1D1718] flex items-center justify-center p-6">
        <div className="text-center">
          <p className="font-editorial text-3xl font-semibold text-[#1D1718]">atii is princess</p>
          <p className="text-xs text-[#6F6164] mt-2">Opening your shared keepsake...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !userProfile || !userProfile.coupleId || !couple || forceSwitchInvite) {
    return (
      <OnboardingFlow
        firebaseUser={firebaseUser}
        existingProfile={userProfile}
        pendingInviteCode={pendingInviteCode}
        onClearPendingInvite={handleClearPendingInvite}
        onCancelSwitchMode={
          forceSwitchInvite ? () => setForceSwitchInvite(false) : undefined
        }
      />
    );
  }

  const hasIncomingOtherInvite =
    Boolean(pendingInviteCode) &&
    couple.status === 'waiting' &&
    couple.partnerBId === '' &&
    pendingInviteCode !== couple.inviteCode;

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'home', label: 'Home', icon: Home, badge: unseenGifCount },
    { id: 'chat', label: 'Chat', icon: MessageCircleHeart, badge: unseenChatCount },
    { id: 'dates', label: 'Dates', icon: CalendarHeart },
    { id: 'goals', label: 'Goals', icon: Target },
    { id: 'games', label: 'Games', icon: Gamepad2 },
    { id: 'photos', label: 'Photos', icon: ImageIcon },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F7] text-[#1D1718] flex flex-col pb-20 md:pb-0">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF8F7]/90 backdrop-blur-md border-b border-[#EAE2E0]">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight text-[#1D1718] whitespace-nowrap shrink-0 cursor-pointer"
          >
            atii is princess
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-5">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'text-[#1D1718] border-[#A82848]'
                      : 'text-[#6F6164] border-transparent hover:text-[#1D1718]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="text-[11px] font-mono font-semibold text-[#A82848] tabular-nums">
                      ({item.badge})
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setInviteModalOpen(true)}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#A82848] text-white text-xs sm:text-sm font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Share Link</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-6 py-7 sm:py-10">
        {hasIncomingOtherInvite && (
          <div className="mb-6 rounded-2xl border border-[#F3D2DA] bg-[#FDF2F4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1D1718]">
              <Link2 className="w-4 h-4 text-[#A82848] shrink-0 mt-0.5" />
              <span>
                You opened a partner invite link (<span className="font-mono font-semibold">{pendingInviteCode}</span>). Connect to your partner&apos;s space?
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setForceSwitchInvite(true)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#A82848] text-white text-xs font-medium hover:bg-[#8E1F3B] transition-colors cursor-pointer"
              >
                Join Partner&apos;s Space
              </button>
              <button
                type="button"
                onClick={handleClearPendingInvite}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#EAE2E0] bg-white text-xs text-[#6F6164] hover:text-[#1D1718] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
        {activeTab === 'home' && (
          <HomeScreenView
            userProfile={userProfile}
            couple={couple}
            gifMessages={gifMessages}
            customGifs={customGifs}
            chatMessages={chatMessages}
            goals={goals}
            dates={dates}
            anniversaries={anniversaries}
            photos={photos}
            onNavigateTab={setActiveTab}
            onOpenAnniversaries={() => {
              setDatesSubTab('anniversaries');
              setActiveTab('dates');
            }}
            onOpenInviteModal={() => setInviteModalOpen(true)}
            onOpenContactModal={() => setContactModalOpen(true)}
            notificationPermission={notificationPermission}
            onRequestNotifications={handleRequestNotifications}
          />
        )}
        {activeTab === 'chat' && (
          <ChatView
            couple={couple}
            userProfile={userProfile}
            chatMessages={chatMessages}
            customGifs={customGifs}
            notificationPermission={notificationPermission}
            onRequestNotifications={handleRequestNotifications}
          />
        )}
        {activeTab === 'dates' && (
          <DatesAndAnniversariesView
            coupleId={couple.id}
            userProfile={userProfile}
            dates={dates}
            anniversaries={anniversaries}
            subTab={datesSubTab}
            onChangeSubTab={setDatesSubTab}
          />
        )}
        {activeTab === 'goals' && (
          <GoalsView coupleId={couple.id} userProfile={userProfile} goals={goals} />
        )}
        {activeTab === 'games' && <GamesHubView couple={couple} userProfile={userProfile} />}
        {activeTab === 'photos' && (
          <PhotosView coupleId={couple.id} userProfile={userProfile} photos={photos} />
        )}
      </main>

      <footer className="max-w-6xl w-full mx-auto px-5 sm:px-6 py-6 border-t border-[#EAE2E0] flex flex-wrap items-center justify-between gap-4 text-xs text-[#6F6164]">
        <span>
          atii is princess · Signed in as {userProfile.displayName} ({userProfile.roleLabel})
        </span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setContactModalOpen(true)}
            className="min-h-[40px] inline-flex items-center gap-1.5 hover:text-[#1D1718] transition-colors cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5 text-[#A82848]" />
            <span>Contact Details</span>
          </button>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="min-h-[40px] inline-flex items-center gap-1.5 hover:text-[#1D1718] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </footer>

      {/* Mobile Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EAE2E0]"
      >
        <div className="grid grid-cols-6 items-center h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  isActive ? 'text-[#A82848]' : 'text-[#6F6164]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-medium tracking-tight truncate max-w-[54px]">
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute top-1 right-2.5 text-[9px] font-mono font-bold text-[#A82848] tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>

      <ShareInviteModal
        couple={couple}
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
      />

      <ContactDetailsModal
        isOpen={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        firebaseUser={firebaseUser}
        userProfile={userProfile}
      />

      {/* Live Incoming Home-Screen GIF Alert */}
      <AnimatePresence>
        {incomingGifAlert && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:w-[360px] z-50 bg-white border border-[#F3D2DA] rounded-2xl shadow-xl p-4"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-start gap-3">
              <div className="w-16 shrink-0">
                <AnimatedGifCard
                  gifPreset={incomingGifAlert.gifPreset}
                  customGifData={incomingGifAlert.customGifData}
                  compact
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium text-[#A82848] inline-flex items-center gap-1">
                  <Heart className="w-3 h-3 fill-current" />
                  <span>New on your Home Screen · {incomingGifAlert.senderName}</span>
                </p>
                <p className="text-sm font-medium text-[#1D1718] line-clamp-2 mt-0.5">
                  &ldquo;{incomingGifAlert.caption}&rdquo;
                </p>
                <div className="flex items-center gap-2 mt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('home');
                      setIncomingGifAlert(null);
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#A82848] text-white text-xs font-medium hover:bg-[#8E1F3B] transition-colors cursor-pointer"
                  >
                    {activeTab === 'home' ? 'Got it' : 'Open Home Screen'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncomingGifAlert(null)}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs text-[#6F6164] hover:text-[#1D1718] cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIncomingGifAlert(null)}
                aria-label="Close GIF alert"
                className="min-h-[32px] min-w-[32px] rounded-full flex items-center justify-center text-[#6F6164] hover:bg-[#FAF8F7] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Incoming Chat Alert */}
      <AnimatePresence>
        {incomingChatAlert && !incomingGifAlert && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:w-[360px] z-50 bg-white border border-[#EAE2E0] rounded-2xl shadow-xl p-4"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-start gap-3">
              {incomingChatAlert.gifPreset || incomingChatAlert.customGifData ? (
                <div className="w-14 shrink-0">
                  <AnimatedGifCard
                    gifPreset={incomingChatAlert.gifPreset}
                    customGifData={incomingChatAlert.customGifData}
                    compact
                  />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-xl bg-[#FDF2F4] text-[#A82848] flex items-center justify-center shrink-0">
                  <MessageCircleHeart className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium text-[#A82848]">
                  New chat from {incomingChatAlert.senderName}
                </p>
                <p className="text-sm font-medium text-[#1D1718] line-clamp-2 mt-0.5">
                  {incomingChatAlert.text || 'Sent you an animated GIF'}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('chat');
                      setIncomingChatAlert(null);
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#A82848] text-white text-xs font-medium hover:bg-[#8E1F3B] transition-colors cursor-pointer"
                  >
                    Reply in Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncomingChatAlert(null)}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs text-[#6F6164] hover:text-[#1D1718] cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIncomingChatAlert(null)}
                aria-label="Close chat alert"
                className="min-h-[32px] min-w-[32px] rounded-full flex items-center justify-center text-[#6F6164] hover:bg-[#FAF8F7] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
