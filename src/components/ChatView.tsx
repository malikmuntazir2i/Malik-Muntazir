import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellRing,
  Check,
  Heart,
  Home,
  ImagePlus,
  Plus,
  Send,
  Sparkles,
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
import { GIF_PRESETS, type GifCategory } from '../data/gifPresets';
import { prepareMediaDataUrl } from '../utils/imageCompress';
import { formatShortTimestamp } from '../utils/timeTogether';
import {
  BLUEPRINT_LIMITS,
  type ChatMessage,
  type CoupleCustomGif,
  type CoupleSpace,
  type UserProfile,
} from '../types/couple';
import { AnimatedGifCard } from './AnimatedGifCard';

interface ChatViewProps {
  couple: CoupleSpace;
  userProfile: UserProfile;
  chatMessages: ChatMessage[];
  customGifs: CoupleCustomGif[];
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotifications: () => Promise<void>;
}

type GifTab = 'builtin' | 'custom' | 'add';

export const ChatView: React.FC<ChatViewProps> = ({
  couple,
  userProfile,
  chatMessages,
  customGifs,
  notificationPermission,
  onRequestNotifications,
}) => {
  const [text, setText] = useState('');
  const [attachedPreset, setAttachedPreset] = useState<string>('');
  const [attachedCustomData, setAttachedCustomData] = useState<string>('');
  const [attachedLabel, setAttachedLabel] = useState<string>('');
  const [alsoPinToHome, setAlsoPinToHome] = useState(true);

  const [gifTrayOpen, setGifTrayOpen] = useState(false);
  const [gifTab, setGifTab] = useState<GifTab>('builtin');
  const [categoryFilter, setCategoryFilter] = useState<'All' | GifCategory>('All');

  // Add custom GIF state
  const [newGifLabel, setNewGifLabel] = useState('');
  const [newGifData, setNewGifData] = useState('');
  const [addingCustomGif, setAddingCustomGif] = useState(false);
  const [customGifError, setCustomGifError] = useState('');

  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [pinnedNoticeId, setPinnedNoticeId] = useState<string>('');

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const partnerName =
    couple.partnerAId === userProfile.uid
      ? couple.partnerBName || 'your partner'
      : couple.partnerAName;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  const handleAttachBuiltIn = (presetId: string, label: string) => {
    setAttachedPreset(presetId);
    setAttachedCustomData('');
    setAttachedLabel(label);
    setGifTrayOpen(false);
  };

  const handleAttachCustom = (gif: CoupleCustomGif) => {
    setAttachedPreset('custom');
    setAttachedCustomData(gif.imageData);
    setAttachedLabel(gif.label);
    setGifTrayOpen(false);
  };

  const handleClearAttachment = () => {
    setAttachedPreset('');
    setAttachedCustomData('');
    setAttachedLabel('');
  };

  const handlePickCustomGifFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomGifError('');
    try {
      const dataUrl = await prepareMediaDataUrl(file, true);
      setNewGifData(dataUrl);
      if (!newGifLabel.trim()) {
        const base = file.name.replace(/\.[^/.]+$/, '').slice(0, 30);
        setNewGifLabel(base || 'Our GIF');
      }
    } catch (err) {
      setCustomGifError(err instanceof Error ? err.message : 'Could not load that GIF.');
    }
  };

  const handleSaveCustomGif = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newGifLabel.trim();
    if (!label || label.length > BLUEPRINT_LIMITS.CUSTOM_GIF_LABEL_MAX) {
      setCustomGifError('Give your GIF a short name (1–60 characters).');
      return;
    }
    if (!newGifData) {
      setCustomGifError('Choose an animated GIF or photo from your phone first.');
      return;
    }

    setAddingCustomGif(true);
    setCustomGifError('');
    const path = `couples/${couple.id}/customGifs`;
    try {
      await addDoc(collection(db, 'couples', couple.id, 'customGifs'), {
        coupleId: couple.id,
        uploaderId: userProfile.uid,
        uploaderName: userProfile.displayName,
        label,
        imageData: newGifData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAttachedPreset('custom');
      setAttachedCustomData(newGifData);
      setAttachedLabel(label);
      setNewGifLabel('');
      setNewGifData('');
      setGifTab('custom');
      setGifTrayOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setAddingCustomGif(false);
    }
  };

  const handleDeleteCustomGif = async (gifId: string) => {
    try {
      await deleteDoc(doc(db, 'couples', couple.id, 'customGifs', gifId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `couples/${couple.id}/customGifs/${gifId}`);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = text.trim().slice(0, BLUEPRINT_LIMITS.CHAT_TEXT_MAX);
    const hasGif = Boolean(attachedPreset || attachedCustomData);

    if (!cleanText && !hasGif) return;

    const kind: ChatMessage['kind'] =
      cleanText && hasGif ? 'text_gif' : hasGif ? 'gif' : 'text';

    setSending(true);
    setSendError('');
    const chatPath = `couples/${couple.id}/chatMessages`;
    try {
      await addDoc(collection(db, 'couples', couple.id, 'chatMessages'), {
        coupleId: couple.id,
        senderId: userProfile.uid,
        senderName: userProfile.displayName,
        kind,
        text: cleanText,
        gifPreset: attachedPreset,
        customGifData: attachedCustomData,
        likedByPartner: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Optionally mirror GIF + caption straight onto the partner's Home Screen widget
      if (hasGif && alsoPinToHome) {
        const presetInfo = GIF_PRESETS.find((p) => p.id === attachedPreset);
        const homeCaption = (
          cleanText ||
          attachedLabel ||
          presetInfo?.suggestedCaption ||
          'Sent you a GIF!'
        ).slice(0, BLUEPRINT_LIMITS.GIF_CAPTION_MAX);

        await addDoc(collection(db, 'couples', couple.id, 'gifMessages'), {
          coupleId: couple.id,
          senderId: userProfile.uid,
          senderName: userProfile.displayName,
          gifPreset: attachedCustomData ? 'custom' : attachedPreset || 'kisses',
          customGifData: attachedCustomData,
          caption: homeCaption,
          pinnedToHome: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setText('');
      handleClearAttachment();
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Unable to send message.');
      handleFirestoreError(err, OperationType.CREATE, chatPath);
    } finally {
      setSending(false);
    }
  };

  const handleToggleLike = async (msg: ChatMessage) => {
    try {
      await updateDoc(doc(db, 'couples', couple.id, 'chatMessages', msg.id), {
        likedByPartner: !msg.likedByPartner,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${couple.id}/chatMessages/${msg.id}`);
    }
  };

  const handlePinChatGifToHome = async (msg: ChatMessage) => {
    const presetInfo = GIF_PRESETS.find((p) => p.id === msg.gifPreset);
    const caption = (
      msg.text ||
      presetInfo?.suggestedCaption ||
      'From our chat!'
    ).slice(0, BLUEPRINT_LIMITS.GIF_CAPTION_MAX);

    try {
      await addDoc(collection(db, 'couples', couple.id, 'gifMessages'), {
        coupleId: couple.id,
        senderId: userProfile.uid,
        senderName: userProfile.displayName,
        gifPreset: msg.customGifData ? 'custom' : msg.gifPreset || 'kisses',
        customGifData: msg.customGifData,
        caption,
        pinnedToHome: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPinnedNoticeId(msg.id);
      setTimeout(() => setPinnedNoticeId(''), 2500);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `couples/${couple.id}/gifMessages`);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    try {
      await deleteDoc(doc(db, 'couples', couple.id, 'chatMessages', msgId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `couples/${couple.id}/chatMessages/${msgId}`);
    }
  };

  const filteredPresets =
    categoryFilter === 'All'
      ? GIF_PRESETS
      : GIF_PRESETS.filter((p) => p.category === categoryFilter);

  return (
    <div className="max-w-4xl mx-auto flex flex-col bg-white border border-[#EAE2E0] rounded-3xl overflow-hidden shadow-xs min-h-[72vh] max-h-[82vh]">
      {/* Chat Header */}
      <div className="px-5 sm:px-6 py-4 border-b border-[#EAE2E0] bg-[#FAF8F7]/70 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <p className="text-xs font-medium text-[#A82848]">
            Private Couple Chat · {couple.nickname}
          </p>
          <h1 className="font-editorial text-2xl font-semibold text-[#1D1718]">
            Chat with {partnerName}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          {notificationPermission === 'default' && (
            <button
              type="button"
              onClick={() => void onRequestNotifications()}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#F3D2DA] bg-[#FDF2F4] text-xs font-medium text-[#A82848] hover:bg-[#FAE6EB] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Enable Phone Alerts</span>
            </button>
          )}
          {notificationPermission === 'granted' && (
            <span className="text-xs text-[#1F7A52] inline-flex items-center gap-1">
              <BellRing className="w-3.5 h-3.5" />
              <span>Alerts active</span>
            </span>
          )}
          <span className="text-xs text-[#6F6164] tabular-nums">
            {chatMessages.length} {chatMessages.length === 1 ? 'message' : 'messages'}
          </span>
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4 bg-[#FAF8F7]/40">
        {chatMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-14 px-4">
            <Sparkles className="w-8 h-8 text-[#A82848] mb-3" />
            <p className="font-editorial text-2xl font-semibold text-[#1D1718] mb-1">
              Start chatting with {partnerName}
            </p>
            <p className="text-xs text-[#6F6164] max-w-sm leading-relaxed">
              Send real-time messages, pick from 16 animated GIFs, or upload your own custom GIFs. Every GIF you send can also appear straight on {partnerName}&apos;s Home Screen.
            </p>
          </div>
        ) : (
          chatMessages.map((msg) => {
            const isMine = msg.senderId === userProfile.uid;
            const hasGif = msg.kind === 'gif' || msg.kind === 'text_gif';
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <span className="text-[11px] text-[#6F6164] mb-1 px-1">
                  {isMine ? 'You' : msg.senderName} · {formatShortTimestamp(msg.createdAt?.toMillis())}
                </span>

                <div
                  className={`max-w-[85%] sm:max-w-[70%] rounded-2xl p-3 ${
                    isMine
                      ? 'bg-[#A82848] text-white'
                      : 'bg-white border border-[#EAE2E0] text-[#1D1718]'
                  }`}
                >
                  {hasGif && (
                    <div className="w-52 sm:w-60 mb-2 last:mb-0">
                      <AnimatedGifCard
                        gifPreset={msg.gifPreset}
                        customGifData={msg.customGifData}
                      />
                    </div>
                  )}

                  {msg.text && (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap break-words px-1">
                      {msg.text}
                    </p>
                  )}
                </div>

                {/* Message Actions */}
                <div className="flex items-center gap-2 mt-1 px-1">
                  <button
                    type="button"
                    onClick={() => void handleToggleLike(msg)}
                    aria-label={msg.likedByPartner ? 'Unlike message' : 'Heart message'}
                    className={`min-h-[30px] px-2 py-0.5 rounded-lg text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      msg.likedByPartner
                        ? 'text-[#A82848] bg-[#FDF2F4]'
                        : 'text-[#6F6164] hover:text-[#A82848]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${msg.likedByPartner ? 'fill-current' : ''}`} />
                    <span>{msg.likedByPartner ? 'Loved' : 'Love'}</span>
                  </button>

                  {hasGif && (
                    <button
                      type="button"
                      onClick={() => void handlePinChatGifToHome(msg)}
                      className="min-h-[30px] px-2 py-0.5 rounded-lg text-[11px] text-[#6F6164] hover:text-[#1D1718] inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      {pinnedNoticeId === msg.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#1F7A52]" />
                          <span className="text-[#1F7A52]">Pinned to Home</span>
                        </>
                      ) : (
                        <>
                          <Home className="w-3.5 h-3.5" />
                          <span>Show on Home</span>
                        </>
                      )}
                    </button>
                  )}

                  {isMine && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteMessage(msg.id)}
                      aria-label="Delete message"
                      className="min-h-[30px] px-1.5 py-0.5 rounded-lg text-[#6F6164] hover:text-[#A82848] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Collapsible Animated GIF & Custom GIF Picker Tray */}
      <AnimatePresence>
        {gifTrayOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-t border-[#EAE2E0] bg-white overflow-hidden shrink-0"
          >
            <div className="p-4 sm:p-5 max-h-[340px] overflow-y-auto space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F3EEED]">
                  <button
                    type="button"
                    onClick={() => setGifTab('builtin')}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      gifTab === 'builtin' ? 'bg-white text-[#1D1718] shadow-xs' : 'text-[#6F6164]'
                    }`}
                  >
                    Built-in GIFs ({GIF_PRESETS.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGifTab('custom')}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      gifTab === 'custom' ? 'bg-white text-[#1D1718] shadow-xs' : 'text-[#6F6164]'
                    }`}
                  >
                    Our GIFs ({customGifs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGifTab('add')}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      gifTab === 'add' ? 'bg-white text-[#A82848] shadow-xs' : 'text-[#A82848]'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add GIF</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setGifTrayOpen(false)}
                  aria-label="Close GIF tray"
                  className="min-h-[36px] min-w-[36px] rounded-full flex items-center justify-center text-[#6F6164] hover:bg-[#FAF8F7] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {gifTab === 'builtin' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['All', 'Romance', 'Daily', 'Cozy', 'Playful'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          categoryFilter === cat
                            ? 'bg-[#FDF2F4] border-[#F3D2DA] text-[#A82848]'
                            : 'bg-[#FAF8F7] border-[#EAE2E0] text-[#6F6164] hover:text-[#1D1718]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                    {filteredPresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleAttachBuiltIn(preset.id, preset.label)}
                        className="p-1.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] hover:border-[#A82848] transition-colors cursor-pointer"
                      >
                        <AnimatedGifCard gifPreset={preset.id} compact />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {gifTab === 'custom' && (
                <div>
                  {customGifs.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#D8CCCA] bg-[#FAF8F7] p-6 text-center">
                      <p className="text-sm font-medium text-[#1D1718] mb-1">
                        No custom GIFs saved yet
                      </p>
                      <p className="text-xs text-[#6F6164] mb-3">
                        Add your favorite animated GIFs or cute stickers from your phone so both of you can use them anytime.
                      </p>
                      <button
                        type="button"
                        onClick={() => setGifTab('add')}
                        className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#A82848] text-white text-xs font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Your First GIF</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                      {customGifs.map((gif) => (
                        <div
                          key={gif.id}
                          className="relative group rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] p-1.5"
                        >
                          <button
                            type="button"
                            onClick={() => handleAttachCustom(gif)}
                            className="w-full text-left cursor-pointer"
                          >
                            <AnimatedGifCard
                              gifPreset="custom"
                              customGifData={gif.imageData}
                              compact
                            />
                            <p className="text-[11px] font-medium text-[#1D1718] truncate mt-1 px-0.5">
                              {gif.label}
                            </p>
                          </button>
                          {gif.uploaderId === userProfile.uid && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteCustomGif(gif.id)}
                              aria-label="Delete custom GIF"
                              className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center opacity-85 hover:opacity-100 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {gifTab === 'add' && (
                <form onSubmit={(e) => void handleSaveCustomGif(e)} className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-3 items-start">
                    <label className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] hover:bg-[#F3EEED] text-xs font-medium text-[#1D1718] inline-flex items-center gap-2 cursor-pointer shrink-0">
                      <ImagePlus className="w-4 h-4 text-[#A82848]" />
                      <span>{newGifData ? 'Change GIF File' : 'Pick Animated GIF / Photo'}</span>
                      <input
                        type="file"
                        accept="image/gif,image/jpeg,image/png,image/webp"
                        onChange={(e) => void handlePickCustomGifFile(e)}
                        className="sr-only"
                      />
                    </label>

                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.CUSTOM_GIF_LABEL_MAX}
                      value={newGifLabel}
                      onChange={(e) => setNewGifLabel(e.target.value)}
                      placeholder="Label for this GIF (e.g. Forehead Kiss)"
                      className="flex-1 w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
                    />
                  </div>

                  {newGifData && (
                    <div className="flex items-center gap-3">
                      <div className="w-20 shrink-0">
                        <AnimatedGifCard gifPreset="custom" customGifData={newGifData} compact />
                      </div>
                      <p className="text-xs text-[#6F6164]">
                        Ready! Saving adds this GIF to your couple&apos;s shared GIF tray and attaches it to your message.
                      </p>
                    </div>
                  )}

                  {customGifError && (
                    <p className="text-xs text-[#A82848]">{customGifError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={addingCustomGif}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#A82848] text-white text-xs font-medium hover:bg-[#8E1F3B] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {addingCustomGif ? 'Saving GIF...' : 'Save to Our GIFs & Use'}
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Composer */}
      <form
        onSubmit={(e) => void handleSendMessage(e)}
        className="p-3 sm:p-4 border-t border-[#EAE2E0] bg-white space-y-2.5 shrink-0"
      >
        {(attachedPreset || attachedCustomData) && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-2xl border border-[#F3D2DA] bg-[#FDF8F9]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 shrink-0">
                <AnimatedGifCard
                  gifPreset={attachedPreset}
                  customGifData={attachedCustomData}
                  compact
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1D1718] truncate">
                  Attached GIF: {attachedLabel || 'Animated GIF'}
                </p>
                <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-[#6F6164] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoPinToHome}
                    onChange={(e) => setAlsoPinToHome(e.target.checked)}
                    className="accent-[#A82848]"
                  />
                  <span>Also show on {partnerName}&apos;s Home Screen</span>
                </label>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClearAttachment}
              aria-label="Remove attached GIF"
              className="min-h-[34px] min-w-[34px] rounded-full flex items-center justify-center text-[#6F6164] hover:bg-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {sendError && (
          <p className="text-xs text-[#A82848] px-1">{sendError}</p>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGifTrayOpen((v) => !v)}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
              gifTrayOpen || attachedPreset || attachedCustomData
                ? 'border-[#A82848] bg-[#FDF2F4] text-[#A82848]'
                : 'border-[#EAE2E0] bg-[#FAF8F7] text-[#1D1718] hover:bg-[#F3EEED]'
            }`}
          >
            <ImagePlus className="w-4 h-4" />
            <span>GIFs</span>
          </button>

          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.CHAT_TEXT_MAX}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Write a message to ${partnerName}...`}
            aria-label={`Message ${partnerName}`}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
          />

          <button
            type="submit"
            disabled={sending || (!text.trim() && !attachedPreset && !attachedCustomData)}
            aria-label="Send message"
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
