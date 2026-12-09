import React, { useEffect, useState } from 'react';
import { Heart, ImagePlus, Trash2, Upload, X } from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { prepareMediaDataUrl } from '../utils/imageCompress';
import {
  BLUEPRINT_LIMITS,
  type SharedPhoto,
  type UserProfile,
} from '../types/couple';

interface PhotosViewProps {
  coupleId: string;
  userProfile: UserProfile;
  photos: SharedPhoto[];
}

export const PhotosView: React.FC<PhotosViewProps> = ({ coupleId, userProfile, photos }) => {
  const [previewData, setPreviewData] = useState('');
  const [caption, setCaption] = useState('');
  const [memoryDate, setMemoryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lightboxPhoto, setLightboxPhoto] = useState<SharedPhoto | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxPhoto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await prepareMediaDataUrl(file, false);
      setPreviewData(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process photo.');
    }
  };

  const handleUploadPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewData) {
      setErrorMsg('Please choose a photo from your device first.');
      return;
    }

    const cleanCaption = (caption.trim() || 'Shared memory').slice(
      0,
      BLUEPRINT_LIMITS.PHOTO_CAPTION_MAX
    );

    setUploading(true);
    setErrorMsg('');
    const path = `couples/${coupleId}/photos`;
    try {
      await addDoc(collection(db, 'couples', coupleId, 'photos'), {
        coupleId,
        uploaderId: userProfile.uid,
        uploaderName: userProfile.displayName,
        imageData: previewData,
        caption: cleanCaption,
        memoryDate: memoryDate.slice(0, 20),
        lovedByPartner: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPreviewData('');
      setCaption('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setUploading(false);
    }
  };

  const handleToggleLove = async (photo: SharedPhoto) => {
    try {
      await updateDoc(doc(db, 'couples', coupleId, 'photos', photo.id), {
        lovedByPartner: !photo.lovedByPartner,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${coupleId}/photos/${photo.id}`);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    try {
      await deleteDoc(doc(db, 'couples', coupleId, 'photos', photoId));
      if (lightboxPhoto?.id === photoId) setLightboxPhoto(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `couples/${coupleId}/photos/${photoId}`);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#EAE2E0] pb-6">
        <p className="text-xs font-medium text-[#A82848] mb-1">
          Shared Photo Album · {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1D1718]">
          Photos uploaded straight to each other
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={(e) => void handleUploadPhoto(e)}
          className="lg:col-span-4 bg-white border border-[#EAE2E0] rounded-3xl p-6 space-y-4"
        >
          <h2 className="font-editorial text-2xl font-semibold text-[#1D1718]">
            Share a new photo
          </h2>

          <label className="block cursor-pointer">
            <div className="rounded-2xl border border-dashed border-[#D8CCCA] bg-[#FAF8F7] hover:border-[#A82848] transition-colors overflow-hidden">
              {previewData ? (
                <div className="relative aspect-[4/3]">
                  <img
                    src={previewData}
                    alt="Selected photo preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="py-10 px-4 text-center">
                  <ImagePlus className="w-7 h-7 text-[#A82848] mx-auto mb-2" />
                  <p className="text-sm font-medium text-[#1D1718]">Choose a photo to upload</p>
                  <p className="text-xs text-[#6F6164] mt-1">
                    Automatically sized for instant partner sync
                  </p>
                </div>
              )}
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileSelect(e)}
              className="sr-only"
            />
          </label>

          <div>
            <label htmlFor="photo-caption" className="block text-xs font-medium text-[#6F6164] mb-1.5">
              Caption
            </label>
            <input
              id="photo-caption"
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.PHOTO_CAPTION_MAX}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="e.g. Afternoon iced lattes & roses"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
            />
          </div>

          <div>
            <label htmlFor="photo-date" className="block text-xs font-medium text-[#6F6164] mb-1.5">
              Memory Date
            </label>
            <input
              id="photo-date"
              type="date"
              value={memoryDate}
              onChange={(e) => setMemoryDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-[#A82848] bg-[#FDF2F4] border border-[#F3D2DA] rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={uploading || !previewData}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Sharing photo...' : 'Share with Partner'}</span>
          </button>
        </form>

        <div className="lg:col-span-8">
          {photos.length === 0 ? (
            <div className="bg-white border border-[#EAE2E0] rounded-3xl overflow-hidden">
              <div className="h-64 bg-[#F3EEED] relative">
                <img
                  src="/src/assets/images/memory_polaroid_coffee_1796844998768.jpg"
                  alt="Two iced coffees, roses, and a handwritten love note"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <div className="absolute bottom-5 left-6 right-6 text-white">
                  <p className="font-editorial text-2xl font-semibold">
                    Your shared photo album is ready
                  </p>
                </div>
              </div>
              <div className="p-6 text-sm text-[#6F6164]">
                Every photo you or your partner uploads appears here in real time. Tap any photo to view it full screen or heart it.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {photos.map((photo) => (
                <article
                  key={photo.id}
                  className="bg-white border border-[#EAE2E0] rounded-3xl overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxPhoto(photo)}
                    className="aspect-[4/3] w-full bg-[#F3EEED] overflow-hidden cursor-pointer block"
                  >
                    <img
                      src={photo.imageData}
                      alt={photo.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                    />
                  </button>
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[#6F6164] truncate">
                        {photo.uploaderName} · {photo.memoryDate || 'Shared moment'}
                      </p>
                      <p className="font-editorial text-xl font-semibold text-[#1D1718] truncate mt-0.5">
                        {photo.caption}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleLove(photo)}
                        aria-label="Heart this photo"
                        className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                          photo.lovedByPartner
                            ? 'text-[#A82848] bg-[#FDF2F4]'
                            : 'text-[#6F6164] hover:bg-[#FAF8F7]'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${photo.lovedByPartner ? 'fill-current' : ''}`} />
                      </button>
                      {photo.uploaderId === userProfile.uid && (
                        <button
                          type="button"
                          onClick={() => void handleDeletePhoto(photo.id)}
                          aria-label="Delete photo"
                          className="min-h-[40px] min-w-[40px] rounded-xl text-[#6F6164] hover:text-[#A82848] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            aria-label="Close photo viewer"
            className="absolute top-5 right-5 min-h-[44px] min-w-[44px] rounded-full bg-white/15 text-white hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-3xl w-full text-center">
            <img
              src={lightboxPhoto.imageData}
              alt={lightboxPhoto.caption}
              referrerPolicy="no-referrer"
              className="max-h-[78vh] w-auto mx-auto rounded-2xl object-contain"
            />
            <p className="font-editorial text-2xl text-white mt-4">{lightboxPhoto.caption}</p>
            <p className="text-xs text-white/70 mt-1">
              Uploaded by {lightboxPhoto.uploaderName} · {lightboxPhoto.memoryDate}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
