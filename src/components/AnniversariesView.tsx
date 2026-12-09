import React, { useState } from 'react';
import { Calendar, Plus, Sparkles, Trash2 } from 'lucide-react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { getAnniversaryCountdown } from '../utils/timeTogether';
import {
  BLUEPRINT_LIMITS,
  type CuteAnniversary,
  type UserProfile,
} from '../types/couple';

interface AnniversariesViewProps {
  coupleId: string;
  userProfile: UserProfile;
  anniversaries: CuteAnniversary[];
}

const CUTE_SUGGESTIONS = [
  'First Time Holding Hands',
  'First Coffee Date',
  'First Midnight Walk',
  'Said I Love You',
  'First Road Trip',
];

export const AnniversariesView: React.FC<AnniversariesViewProps> = ({
  coupleId,
  userProfile,
  anniversaries,
}) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAddAnniversary = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || !date) return;

    setSaving(true);
    const path = `couples/${coupleId}/anniversaries`;
    try {
      await addDoc(collection(db, 'couples', coupleId, 'anniversaries'), {
        coupleId,
        authorId: userProfile.uid,
        title: cleanTitle.slice(0, BLUEPRINT_LIMITS.ANNIVERSARY_TITLE_MAX),
        date: date.slice(0, 20),
        note: note.trim().slice(0, BLUEPRINT_LIMITS.ANNIVERSARY_NOTE_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setDate('');
      setNote('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (anniversaryId: string) => {
    try {
      await deleteDoc(doc(db, 'couples', coupleId, 'anniversaries', anniversaryId));
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `couples/${coupleId}/anniversaries/${anniversaryId}`
      );
    }
  };

  const sorted = [...anniversaries]
    .map((item) => ({ item, countdown: getAnniversaryCountdown(item.date) }))
    .sort((a, b) => a.countdown.daysUntil - b.countdown.daysUntil);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#EAE2E0] pb-6">
        <p className="text-xs font-medium text-[#A82848] mb-1">
          Cute Anniversaries · {anniversaries.length} saved
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1D1718]">
          Little dates you never want to forget
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={(e) => void handleAddAnniversary(e)}
          className="lg:col-span-5 bg-white border border-[#EAE2E0] rounded-3xl p-6 space-y-4"
        >
          <h2 className="font-editorial text-2xl font-semibold text-[#1D1718]">
            Add a cute anniversary
          </h2>

          <div>
            <p className="text-xs text-[#6F6164] mb-2">Quick ideas:</p>
            <div className="flex flex-wrap gap-1.5">
              {CUTE_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTitle(s)}
                  className="px-2.5 py-1 rounded-lg border border-[#EAE2E0] bg-[#FAF8F7] hover:bg-[#FDF2F4] hover:border-[#F3D2DA] text-xs text-[#1D1718] transition-colors cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="anniv-title" className="block text-xs font-medium text-[#6F6164] mb-1.5">
              Milestone Name
            </label>
            <input
              id="anniv-title"
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.ANNIVERSARY_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. First rainy coffee date"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
            />
          </div>

          <div>
            <label htmlFor="anniv-date" className="block text-xs font-medium text-[#6F6164] mb-1.5">
              Date
            </label>
            <input
              id="anniv-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
            />
          </div>

          <div>
            <label htmlFor="anniv-note" className="block text-xs font-medium text-[#6F6164] mb-1.5">
              Sweet Memory
            </label>
            <textarea
              id="anniv-note"
              rows={3}
              maxLength={BLUEPRINT_LIMITS.ANNIVERSARY_NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="We talked for four hours and forgot to check the time."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Remember This Date'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {sorted.length === 0 ? (
            <div className="bg-white border border-[#EAE2E0] rounded-3xl p-10 text-center">
              <Sparkles className="w-8 h-8 text-[#A82848] mx-auto mb-3" />
              <p className="font-editorial text-2xl font-semibold text-[#1D1718] mb-1">
                No cute anniversaries added yet
              </p>
              <p className="text-sm text-[#6F6164] max-w-md mx-auto">
                Save your first kiss, her birthday, first trip, or little inside-joke dates and see live countdowns until the next celebration.
              </p>
            </div>
          ) : (
            sorted.map(({ item, countdown }) => (
              <div
                key={item.id}
                className="bg-white border border-[#EAE2E0] rounded-2xl p-5 flex items-start justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6F6164] mb-1">
                    <Calendar className="w-3.5 h-3.5 text-[#A82848]" />
                    <span className="tabular-nums">{countdown.formattedDate}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#A82848] font-medium tabular-nums">
                      {countdown.nextLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{countdown.milestoneLabel}</span>
                  </div>
                  <h3 className="font-editorial text-2xl font-semibold text-[#1D1718]">
                    {item.title}
                  </h3>
                  {item.note && (
                    <p className="text-sm text-[#6F6164] mt-1.5 leading-relaxed">{item.note}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  aria-label="Delete anniversary"
                  className="min-h-[40px] min-w-[40px] rounded-xl text-[#6F6164] hover:text-[#A82848] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
