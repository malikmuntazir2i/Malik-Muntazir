import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellRing,
  CalendarHeart,
  Check,
  CheckCircle2,
  Edit2,
  Gamepad2,
  Heart,
  ImagePlus,
  Link2,
  MessageCircleHeart,
  Phone,
  Pin,
  Send,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GIF_PRESETS } from '../data/gifPresets';
import { prepareMediaDataUrl } from '../utils/imageCompress';
import { formatShortTimestamp, getAnniversaryCountdown } from '../utils/timeTogether';
import {
  BLUEPRINT_LIMITS,
  type ActiveTab,
  type ChatMessage,
  type CoupleCustomGif,
  type CoupleSpace,
  type CuteAnniversary,
  type GifMessage,
  type RomanticDate,
  type SharedGoal,
  type SharedPhoto,
  type UserProfile,
} from '../types/couple';
import { AnimatedGifCard } from './AnimatedGifCard';
import { LiveTogetherTimer } from './LiveTogetherTimer';
import { PWAInstallBanner } from './PWAInstallBanner';

interface HomeScreenViewProps {
  userProfile: UserProfile;
  couple: CoupleSpace;
  gifMessages: GifMessage[];
  customGifs: CoupleCustomGif[];
  chatMessages: ChatMessage[];
  goals: SharedGoal[];
  dates: RomanticDate[];
  anniversaries: CuteAnniversary[];
  photos: SharedPhoto[];
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenAnniversaries: () => void;
  onOpenInviteModal: () => void;
  onOpenContactModal: () => void;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotifications: () => Promise<void>;
}

export const HomeScreenView: React.FC<HomeScreenViewProps> = ({
  userProfile,
  couple,
  gifMessages,
  customGifs,
  chatMessages,
  goals,
  dates,
  anniversaries,
  photos,
  onNavigateTab,
  onOpenAnniversaries,
  onOpenInviteModal,
  onOpenContactModal,
  notificationPermission,
  onRequestNotifications,
}) => {
  const [editingNickname, setEditingNickname] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState(couple.nickname);
  const [savingNickname, setSavingNickname] = useState(false);

  const [selectedPreset, setSelectedPreset] = useState(GIF_PRESETS[0].id);
  const [customGifData, setCustomGifData] = useState('');
  const [saveToCustomTray, setSaveToCustomTray] = useState(true);
  const [caption, setCaption] = useState('');
  const [sendingGif, setSendingGif] = useState(false);
  const [gifError, setGifError] = useState('');
  const [sentNotice, setSentNotice] = useState(false);
  const [composerTab, setComposerTab] = useState<'builtin' | 'custom'>('builtin');

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nicknameDraft.trim();
    if (!trimmed || trimmed.length > BLUEPRINT_LIMITS.NICKNAME_MAX) return;
    setSavingNickname(true);
    try {
      await updateDoc(doc(db, 'couples', couple.id), {
        nickname: trimmed,
        updatedAt: serverTimestamp(),
      });
      setEditingNickname(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${couple.id}`);
    } finally {
      setSavingNickname(false);
    }
  };

  const handleUploadCustomGif = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setGifError('');
    try {
      const dataUrl = await prepareMediaDataUrl(file, true);
      setCustomGifData(dataUrl);
    } catch (err) {
      setGifError(err instanceof Error ? err.message : 'Unable to attach that GIF.');
    }
  };

  const handleSendGifMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenPreset = GIF_PRESETS.find((p) => p.id === selectedPreset) || GIF_PRESETS[0];
    const finalCaption = (caption.trim() || chosenPreset.suggestedCaption).slice(
      0,
      BLUEPRINT_LIMITS.GIF_CAPTION_MAX
    );

    setSendingGif(true);
    setGifError('');
    setSentNotice(false);
    const path = `couples/${couple.id}/gifMessages`;
    try {
      await addDoc(collection(db, 'couples', couple.id, 'gifMessages'), {
        coupleId: couple.id,
        senderId: userProfile.uid,
        senderName: userProfile.displayName,
        gifPreset: customGifData ? 'custom' : selectedPreset,
        customGifData,
        caption: finalCaption,
        pinnedToHome: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // If uploading a fresh GIF and user wants it saved in the couple GIF tray, save it if not already present
      if (
        customGifData &&
        saveToCustomTray &&
        !customGifs.some((g) => g.imageData === customGifData)
      ) {
        await addDoc(collection(db, 'couples', couple.id, 'customGifs'), {
          coupleId: couple.id,
          uploaderId: userProfile.uid,
          uploaderName: userProfile.displayName,
          label: finalCaption.slice(0, 40) || 'Our GIF',
          imageData: customGifData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setCaption('');
      setCustomGifData('');
      setSentNotice(true);
      setTimeout(() => setSentNotice(false), 3500);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSendingGif(false);
    }
  };

  const handleTogglePin = async (msg: GifMessage) => {
    try {
      await updateDoc(doc(db, 'couples', couple.id, 'gifMessages', msg.id), {
        pinnedToHome: !msg.pinnedToHome,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${couple.id}/gifMessages/${msg.id}`);
    }
  };

  const handleDeleteGif = async (msgId: string) => {
    try {
      await deleteDoc(doc(db, 'couples', couple.id, 'gifMessages', msgId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `couples/${couple.id}/gifMessages/${msgId}`);
    }
  };

  const partnerName =
    couple.partnerAId === userProfile.uid
      ? couple.partnerBName || 'your partner'
      : couple.partnerAName;

  const pinnedMessages = gifMessages.filter((m) => m.pinnedToHome);
  const partnerMessages = gifMessages.filter((m) => m.senderId !== userProfile.uid);
  const partnerPinned = partnerMessages.filter((m) => m.pinnedToHome);
  const partnerFeaturedGif = partnerPinned[0] || partnerMessages[0] || null;

  const myMessages = gifMessages.filter((m) => m.senderId === userProfile.uid);
  const myLatestOnPartnerHome = myMessages.find((m) => m.pinnedToHome) || myMessages[0] || null;

  const feedGifs = gifMessages
    .filter((m) => m.id !== partnerFeaturedGif?.id && m.id !== myLatestOnPartnerHome?.id)
    .slice(0, 8);

  const upcomingDates = dates.filter((d) => !d.completed);
  const nextDate = upcomingDates[0] || null;
  const openGoalsCount = goals.filter((g) => !g.achieved).length;
  const achievedGoalsCount = goals.filter((g) => g.achieved).length;
  const nextAnniversary = anniversaries[0]
    ? { item: anniversaries[0], info: getAnniversaryCountdown(anniversaries[0].date) }
    : null;
  const latestPhoto = photos[0] || null;
  const latestChat = chatMessages[chatMessages.length - 1] || null;

  return (
    <div className="space-y-8">
      {/* Relationship Nickname & Quick Actions Banner */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#EAE2E0] pb-6">
        <div className="min-w-0">
          <p className="text-xs text-[#6F6164] mb-1.5">
            {couple.partnerAName} &amp; {couple.status === 'connected' ? couple.partnerBName : 'Partner invite pending'}
            <span aria-hidden="true"> · </span>
            <span>{couple.status === 'connected' ? 'Connected live' : 'Share link to connect'}</span>
          </p>

          {editingNickname ? (
            <form onSubmit={(e) => void handleSaveNickname(e)} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.NICKNAME_MAX}
                value={nicknameDraft}
                onChange={(e) => setNicknameDraft(e.target.value)}
                aria-label="Relationship nickname"
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#A82848] bg-white font-editorial text-2xl font-semibold text-[#1D1718] focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingNickname}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#A82848] text-white text-xs font-medium hover:bg-[#8E1F3B] transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setNicknameDraft(couple.nickname);
                  setEditingNickname(false);
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[#EAE2E0] text-xs text-[#6F6164] hover:text-[#1D1718] cursor-pointer"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-3">
              <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-[#1D1718] truncate">
                {couple.nickname}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setNicknameDraft(couple.nickname);
                  setEditingNickname(true);
                }}
                aria-label="Edit relationship nickname"
                className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#6F6164] hover:text-[#1D1718] hover:bg-[#F3EEED] transition-colors cursor-pointer shrink-0"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('chat')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <MessageCircleHeart className="w-4 h-4" />
            <span>Open Chat</span>
          </button>

          <button
            type="button"
            onClick={onOpenContactModal}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#EAE2E0] text-[#1D1718] text-sm font-medium hover:bg-[#F3EEED] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Phone className="w-4 h-4 text-[#A82848]" />
            <span>Contact Details</span>
          </button>

          <button
            type="button"
            onClick={onOpenInviteModal}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#EAE2E0] text-[#1D1718] text-sm font-medium hover:bg-[#F3EEED] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Link2 className="w-4 h-4 text-[#A82848]" />
            <span>{couple.status === 'waiting' ? `Invite ${partnerName}` : 'Partner Link & Install'}</span>
          </button>
        </div>
      </section>

      {/* Install App Prompt (automatically disappears once installed on Phone Home Screen) */}
      <PWAInstallBanner compact />

      {/* Partner Home Screen GIFs & Messages Widget */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Incoming GIFs & Messages Displayed on YOUR Home Screen */}
        <div className="lg:col-span-7 bg-white border border-[#EAE2E0] rounded-3xl p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <p className="text-xs font-medium text-[#A82848] mb-0.5">
                Live Partner Home Screen
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-[#1D1718]">
                From {partnerName} on your Home Screen
              </h2>
            </div>

            <div className="flex items-center gap-2.5">
              {notificationPermission === 'default' && (
                <button
                  type="button"
                  onClick={() => void onRequestNotifications()}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#F3D2DA] bg-[#FDF2F4] text-xs font-medium text-[#A82848] hover:bg-[#FAE6EB] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Enable Phone Alerts</span>
                </button>
              )}
              {notificationPermission === 'granted' && (
                <span className="text-xs text-[#1F7A52] inline-flex items-center gap-1">
                  <BellRing className="w-3.5 h-3.5" />
                  <span>Phone alerts on</span>
                </span>
              )}
              <span className="text-xs text-[#6F6164] tabular-nums">
                {pinnedMessages.length} pinned
              </span>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {partnerFeaturedGif ? (
              <motion.div
                key={partnerFeaturedGif.id}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center pb-6 border-b border-[#EAE2E0]"
              >
                <div className="sm:col-span-6">
                  <AnimatedGifCard
                    gifPreset={partnerFeaturedGif.gifPreset}
                    customGifData={partnerFeaturedGif.customGifData}
                  />
                </div>
                <div className="sm:col-span-6 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#6F6164] mb-2">
                      Sent by {partnerFeaturedGif.senderName} ·{' '}
                      {formatShortTimestamp(partnerFeaturedGif.createdAt?.toMillis())}
                    </p>
                    <p className="font-editorial text-2xl text-[#1D1718] leading-snug">
                      &ldquo;{partnerFeaturedGif.caption}&rdquo;
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTogglePin(partnerFeaturedGif)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#EAE2E0] text-xs font-medium text-[#1D1718] hover:bg-[#FAF8F7] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pin className="w-3.5 h-3.5 text-[#A82848]" />
                      <span>
                        {partnerFeaturedGif.pinnedToHome ? 'Pinned to Home' : 'Pin to Home'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('chat')}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FDF2F4] border border-[#F3D2DA] text-xs font-medium text-[#A82848] hover:bg-[#FAE6EB] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageCircleHeart className="w-3.5 h-3.5" />
                      <span>Reply in Chat</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#D8CCCA] bg-[#FAF8F7] p-7 text-center mb-6">
                <Heart className="w-7 h-7 text-[#A82848] mx-auto mb-2.5" />
                <p className="font-editorial text-xl font-semibold text-[#1D1718] mb-1">
                  {couple.status === 'waiting'
                    ? 'Connect your partner to appear on each other’s Home Screen'
                    : `Waiting for ${partnerName}’s first GIF & message`}
                </p>
                <p className="text-xs text-[#6F6164] max-w-md mx-auto leading-relaxed">
                  {couple.status === 'waiting'
                    ? 'Share your partner link first. Once she joins, every GIF and message you send appears right here on her Home Screen and hers appears right here on yours.'
                    : `As soon as ${partnerName} sends a GIF or message from her phone, it will appear right here on your Home Screen automatically.`}
                </p>
                {couple.status === 'waiting' && (
                  <button
                    type="button"
                    onClick={onOpenInviteModal}
                    className="mt-4 min-h-[40px] px-4 py-2 rounded-xl bg-[#A82848] text-white text-xs font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Share Partner Link</span>
                  </button>
                )}
              </div>
            )}
          </AnimatePresence>

          {feedGifs.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-medium text-[#6F6164] mb-3">
                More Home-Screen GIFs &amp; Messages
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {feedGifs.map((msg) => {
                  const fromPartner = msg.senderId !== userProfile.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-start gap-3 p-3 rounded-2xl border ${
                        fromPartner
                          ? 'border-[#F3D2DA] bg-[#FDF8F9]'
                          : 'border-[#EAE2E0] bg-[#FAF8F7]'
                      }`}
                    >
                      <div className="w-16 shrink-0">
                        <AnimatedGifCard
                          gifPreset={msg.gifPreset}
                          customGifData={msg.customGifData}
                          compact
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] text-[#6F6164] truncate">
                          {fromPartner ? `From ${msg.senderName}` : `To ${partnerName}`} ·{' '}
                          {msg.pinnedToHome ? 'On Home' : 'Archived'}
                        </p>
                        <p className="text-xs font-medium text-[#1D1718] leading-snug mt-1">
                          &ldquo;{msg.caption}&rdquo;
                        </p>
                      </div>
                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleTogglePin(msg)}
                          aria-label={msg.pinnedToHome ? 'Unpin from home' : 'Pin to home'}
                          className={`min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                            msg.pinnedToHome
                              ? 'text-[#A82848] bg-[#FDF2F4]'
                              : 'text-[#6F6164] hover:bg-white'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        {!fromPartner && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteGif(msg.id)}
                            aria-label="Delete GIF message"
                            className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#6F6164] hover:text-[#A82848] hover:bg-white transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Send a GIF & Message straight to the Other Person's Home Screen */}
        <div className="lg:col-span-5 bg-white border border-[#EAE2E0] rounded-3xl p-6 sm:p-7 space-y-5">
          <div>
            <p className="text-xs font-medium text-[#A82848] mb-0.5">
              Send to {partnerName}&apos;s Home Screen
            </p>
            <h3 className="font-editorial text-2xl font-semibold text-[#1D1718]">
              Send a GIF &amp; love message
            </h3>
          </div>

          <form onSubmit={(e) => void handleSendGifMessage(e)} className="space-y-4">
            {customGifData ? (
              <div className="space-y-2">
                <div className="relative rounded-2xl overflow-hidden border border-[#EAE2E0] bg-[#FAF8F7]">
                  <img
                    src={customGifData}
                    alt="Custom uploaded GIF preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-44 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setCustomGifData('')}
                    aria-label="Remove custom GIF"
                    className="absolute top-2.5 right-2.5 min-h-[36px] min-w-[36px] rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[#6F6164] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveToCustomTray}
                    onChange={(e) => setSaveToCustomTray(e.target.checked)}
                    className="accent-[#A82848]"
                  />
                  <span>Save to our shared Couple GIFs tray for Chat too</span>
                </label>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F3EEED]">
                    <button
                      type="button"
                      onClick={() => setComposerTab('builtin')}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        composerTab === 'builtin'
                          ? 'bg-white text-[#1D1718] shadow-xs'
                          : 'text-[#6F6164]'
                      }`}
                    >
                      Built-in ({GIF_PRESETS.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposerTab('custom')}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        composerTab === 'custom'
                          ? 'bg-white text-[#1D1718] shadow-xs'
                          : 'text-[#6F6164]'
                      }`}
                    >
                      Our GIFs ({customGifs.length})
                    </button>
                  </div>
                </div>

                {composerTab === 'builtin' ? (
                  <div className="grid grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
                    {GIF_PRESETS.map((preset) => {
                      const active = selectedPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setSelectedPreset(preset.id)}
                          className={`p-1.5 rounded-xl border text-center transition-colors cursor-pointer ${
                            active
                              ? 'border-[#A82848] bg-[#FDF2F4]'
                              : 'border-[#EAE2E0] bg-[#FAF8F7] hover:bg-white'
                          }`}
                        >
                          <AnimatedGifCard gifPreset={preset.id} compact />
                        </button>
                      );
                    })}
                  </div>
                ) : customGifs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D8CCCA] bg-[#FAF8F7] p-4 text-center text-xs text-[#6F6164]">
                    No saved custom GIFs yet — upload one below to add it to your shared GIF tray.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                    {customGifs.map((gif) => (
                      <button
                        key={gif.id}
                        type="button"
                        onClick={() => setCustomGifData(gif.imageData)}
                        className="p-1.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] hover:border-[#A82848] text-left cursor-pointer"
                      >
                        <AnimatedGifCard
                          gifPreset="custom"
                          customGifData={gif.imageData}
                          compact
                        />
                        <p className="text-[11px] font-medium text-[#1D1718] truncate mt-1">
                          {gif.label}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <label className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] hover:bg-[#F3EEED] text-xs font-medium text-[#1D1718] inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                <ImagePlus className="w-3.5 h-3.5 text-[#A82848]" />
                <span>Add Custom GIF / Photo</span>
                <input
                  type="file"
                  accept="image/gif,image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadCustomGif(e)}
                  className="sr-only"
                />
              </label>
              <span className="text-xs text-[#6F6164]">
                Appears on {partnerName}&apos;s Home
              </span>
            </div>

            <div>
              <label htmlFor="gif-caption-input" className="block text-xs font-medium text-[#6F6164] mb-1.5">
                Message for {partnerName}
              </label>
              <textarea
                id="gif-caption-input"
                rows={2}
                maxLength={BLUEPRINT_LIMITS.GIF_CAPTION_MAX}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={
                  (GIF_PRESETS.find((p) => p.id === selectedPreset) || GIF_PRESETS[0]).suggestedCaption
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848] resize-none"
              />
            </div>

            {gifError && (
              <p className="text-xs text-[#A82848] bg-[#FDF2F4] border border-[#F3D2DA] rounded-xl px-3 py-2">
                {gifError}
              </p>
            )}

            <AnimatePresence>
              {sentNotice && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-xs text-[#1F7A52] bg-[#EFFAF3] border border-[#CBEBD7] rounded-xl px-3 py-2.5 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {couple.status === 'connected'
                      ? `Sent! Now showing live on ${partnerName}’s Home Screen.`
                      : 'Saved! It will appear on her Home Screen as soon as she connects.'}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={sendingGif}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>
                {sendingGif ? 'Sending to Home Screen...' : `Send to ${partnerName}'s Home Screen`}
              </span>
            </button>
          </form>

          {myLatestOnPartnerHome && (
            <div className="pt-4 border-t border-[#EAE2E0]">
              <p className="text-[11px] font-medium text-[#6F6164] mb-2">
                Currently live on {partnerName}&apos;s Home Screen (sent by you)
              </p>
              <div className="flex items-center gap-3 p-3 rounded-2xl border border-[#EAE2E0] bg-[#FAF8F7]">
                <div className="w-16 shrink-0">
                  <AnimatedGifCard
                    gifPreset={myLatestOnPartnerHome.gifPreset}
                    customGifData={myLatestOnPartnerHome.customGifData}
                    compact
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#1D1718] line-clamp-2">
                    &ldquo;{myLatestOnPartnerHome.caption}&rdquo;
                  </p>
                  <p className="text-[11px] text-[#6F6164] mt-1">
                    {myLatestOnPartnerHome.pinnedToHome ? 'Pinned to partner Home' : 'Unpinned'} ·{' '}
                    {formatShortTimestamp(myLatestOnPartnerHome.createdAt?.toMillis())}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteGif(myLatestOnPartnerHome.id)}
                  aria-label="Delete your sent GIF"
                  className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#6F6164] hover:text-[#A82848] hover:bg-white transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Live Months / Weeks / Days / Hours / Minutes / Seconds / Milliseconds Clock */}
      <LiveTogetherTimer coupleId={couple.id} anniversaryDate={couple.anniversaryDate} />

      {/* At-a-Glance Strip for Chat, Dates, Goals, Anniversaries, Games, Photos */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('chat')}
          className="text-left bg-white border border-[#EAE2E0] hover:border-[#A82848]/40 rounded-2xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#6F6164] mb-2">
            <span>Couple Chat &amp; GIFs</span>
            <MessageCircleHeart className="w-4 h-4 text-[#A82848]" />
          </div>
          <p className="font-editorial text-xl font-semibold text-[#1D1718] truncate">
            {latestChat
              ? latestChat.text || 'Sent an animated GIF'
              : `Message ${partnerName}`}
          </p>
          <p className="text-xs text-[#6F6164] mt-1 tabular-nums">
            {chatMessages.length} {chatMessages.length === 1 ? 'message' : 'messages'} · {customGifs.length} custom GIFs
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('dates')}
          className="text-left bg-white border border-[#EAE2E0] hover:border-[#A82848]/40 rounded-2xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#6F6164] mb-2">
            <span>Romantic Dates</span>
            <CalendarHeart className="w-4 h-4 text-[#A82848]" />
          </div>
          <p className="font-editorial text-xl font-semibold text-[#1D1718] truncate">
            {nextDate ? nextDate.title : 'Plan your next date'}
          </p>
          <p className="text-xs text-[#6F6164] mt-1 tabular-nums">
            {nextDate
              ? `${nextDate.vibe} · ${upcomingDates.length} upcoming`
              : 'Tap to create a romantic outing'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('goals')}
          className="text-left bg-white border border-[#EAE2E0] hover:border-[#A82848]/40 rounded-2xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#6F6164] mb-2">
            <span>Shared Goals</span>
            <Target className="w-4 h-4 text-[#A82848]" />
          </div>
          <p className="font-editorial text-xl font-semibold text-[#1D1718] tabular-nums">
            {achievedGoalsCount} / {goals.length} achieved
          </p>
          <p className="text-xs text-[#6F6164] mt-1 tabular-nums">
            {openGoalsCount > 0 ? `${openGoalsCount} goals in progress` : 'Add your first shared goal'}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenAnniversaries}
          className="text-left bg-white border border-[#EAE2E0] hover:border-[#A82848]/40 rounded-2xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#6F6164] mb-2">
            <span>Cute Anniversaries</span>
            <Sparkles className="w-4 h-4 text-[#A82848]" />
          </div>
          <p className="font-editorial text-xl font-semibold text-[#1D1718] truncate">
            {nextAnniversary ? nextAnniversary.item.title : 'Add cute milestones'}
          </p>
          <p className="text-xs text-[#6F6164] mt-1 tabular-nums">
            {nextAnniversary
              ? `${nextAnniversary.info.nextLabel} · ${nextAnniversary.info.formattedDate}`
              : 'First kiss, first coffee, special days'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('games')}
          className="text-left bg-white border border-[#EAE2E0] hover:border-[#A82848]/40 rounded-2xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#6F6164] mb-2">
            <span>Couple Games</span>
            <Gamepad2 className="w-4 h-4 text-[#A82848]" />
          </div>
          <p className="font-editorial text-xl font-semibold text-[#1D1718] truncate">
            Sweet Crush &amp; Thief Chasers
          </p>
          <p className="text-xs text-[#6F6164] mt-1">
            Team up or race each other live
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('photos')}
          className="text-left bg-white border border-[#EAE2E0] hover:border-[#A82848]/40 rounded-2xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#6F6164] mb-2">
            <span>Shared Photos</span>
            <ImagePlus className="w-4 h-4 text-[#A82848]" />
          </div>
          <p className="font-editorial text-xl font-semibold text-[#1D1718] tabular-nums">
            {photos.length} {photos.length === 1 ? 'photo' : 'photos'} shared
          </p>
          <p className="text-xs text-[#6F6164] mt-1 truncate">
            {latestPhoto ? `Latest: ${latestPhoto.caption}` : 'Upload photos for your partner'}
          </p>
        </button>
      </section>
    </div>
  );
};
