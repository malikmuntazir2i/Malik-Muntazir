import React, { useState } from 'react';
import { CalendarHeart, Check, Heart, MapPin, Plus, Trash2 } from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  type DateVibe,
  type RomanticDate,
  type UserProfile,
} from '../types/couple';

interface DatesPlannerViewProps {
  coupleId: string;
  userProfile: UserProfile;
  dates: RomanticDate[];
}

const DATE_VIBES: DateVibe[] = [
  'Candlelit Dinner',
  'Stargazing',
  'Picnic',
  'Coffee Walk',
  'Movie Night',
  'Surprise',
];

function getVibeBanner(vibe: DateVibe): string {
  if (vibe === 'Stargazing' || vibe === 'Picnic') {
    return '/src/assets/images/date_stargazing_picnic_1796844999294.jpg';
  }
  if (vibe === 'Coffee Walk') {
    return '/src/assets/images/memory_polaroid_coffee_1796844998768.jpg';
  }
  return '/src/assets/images/date_candlelight_dinner_1796844998338.jpg';
}

export const DatesPlannerView: React.FC<DatesPlannerViewProps> = ({
  coupleId,
  userProfile,
  dates,
}) => {
  const [filter, setFilter] = useState<'upcoming' | 'completed'>('upcoming');
  const [title, setTitle] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [location, setLocation] = useState('');
  const [vibe, setVibe] = useState<DateVibe>('Candlelit Dinner');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAddDate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || !dateTime) return;

    setSaving(true);
    const path = `couples/${coupleId}/dates`;
    try {
      await addDoc(collection(db, 'couples', coupleId, 'dates'), {
        coupleId,
        plannerId: userProfile.uid,
        plannerName: userProfile.displayName,
        title: cleanTitle.slice(0, BLUEPRINT_LIMITS.DATE_TITLE_MAX),
        dateTime: dateTime.slice(0, 40),
        location: location.trim().slice(0, BLUEPRINT_LIMITS.DATE_LOCATION_MAX),
        vibe,
        notes: notes.trim().slice(0, BLUEPRINT_LIMITS.DATE_NOTES_MAX),
        partnerExcited: false,
        completed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setDateTime('');
      setLocation('');
      setNotes('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleExcited = async (d: RomanticDate) => {
    try {
      await updateDoc(doc(db, 'couples', coupleId, 'dates', d.id), {
        partnerExcited: !d.partnerExcited,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${coupleId}/dates/${d.id}`);
    }
  };

  const handleToggleCompleted = async (d: RomanticDate) => {
    try {
      await updateDoc(doc(db, 'couples', coupleId, 'dates', d.id), {
        completed: !d.completed,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${coupleId}/dates/${d.id}`);
    }
  };

  const handleDelete = async (dateId: string) => {
    try {
      await deleteDoc(doc(db, 'couples', coupleId, 'dates', dateId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `couples/${coupleId}/dates/${dateId}`);
    }
  };

  const filteredDates = dates.filter((d) => (filter === 'upcoming' ? !d.completed : d.completed));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EAE2E0] pb-6">
        <div>
          <p className="text-xs font-medium text-[#A82848] mb-1">Romantic Date Planner</p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1D1718]">
            Plan moments worth dressing up for
          </h1>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#F3EEED] rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setFilter('upcoming')}
            className={`min-h-[38px] px-4 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              filter === 'upcoming'
                ? 'bg-white text-[#1D1718] shadow-xs'
                : 'text-[#6F6164] hover:text-[#1D1718]'
            }`}
          >
            Upcoming ({dates.filter((d) => !d.completed).length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('completed')}
            className={`min-h-[38px] px-4 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              filter === 'completed'
                ? 'bg-white text-[#1D1718] shadow-xs'
                : 'text-[#6F6164] hover:text-[#1D1718]'
            }`}
          >
            Memories ({dates.filter((d) => d.completed).length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form */}
        <form
          onSubmit={(e) => void handleAddDate(e)}
          className="lg:col-span-5 bg-white border border-[#EAE2E0] rounded-3xl p-6 space-y-4"
        >
          <h2 className="font-editorial text-2xl font-semibold text-[#1D1718]">
            Plan a romantic date
          </h2>

          <div>
            <label htmlFor="date-title" className="block text-xs font-medium text-[#6F6164] mb-1.5">
              Date Title
            </label>
            <input
              id="date-title"
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.DATE_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Rooftop pasta & sunset walk"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="date-when" className="block text-xs font-medium text-[#6F6164] mb-1.5">
                Date &amp; Time
              </label>
              <input
                id="date-when"
                type="datetime-local"
                required
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
              />
            </div>

            <div>
              <label htmlFor="date-vibe" className="block text-xs font-medium text-[#6F6164] mb-1.5">
                Mood / Vibe
              </label>
              <select
                id="date-vibe"
                value={vibe}
                onChange={(e) => setVibe(e.target.value as DateVibe)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
              >
                {DATE_VIBES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="date-location" className="block text-xs font-medium text-[#6F6164] mb-1.5">
              Spot / Location
            </label>
            <input
              id="date-location"
              type="text"
              maxLength={BLUEPRINT_LIMITS.DATE_LOCATION_MAX}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Botanical garden terrace"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
            />
          </div>

          <div>
            <label htmlFor="date-notes" className="block text-xs font-medium text-[#6F6164] mb-1.5">
              Sweet Details &amp; Outfit Note
            </label>
            <textarea
              id="date-notes"
              rows={3}
              maxLength={BLUEPRINT_LIMITS.DATE_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Picking you up at 7pm — bringing your favorite flowers."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Saving date...' : 'Add Date Plan'}</span>
          </button>
        </form>

        {/* List */}
        <div className="lg:col-span-7 space-y-4">
          {filteredDates.length === 0 ? (
            <div className="bg-white border border-[#EAE2E0] rounded-3xl overflow-hidden">
              <div className="h-52 bg-[#F3EEED] relative">
                <img
                  src="/src/assets/images/date_candlelight_dinner_1796844998338.jpg"
                  alt="Candlelit romantic table for two"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <div className="absolute bottom-5 left-6 right-6 text-white">
                  <p className="font-editorial text-2xl font-semibold">
                    {filter === 'upcoming'
                      ? 'Your next romantic evening starts here'
                      : 'No completed date memories yet'}
                  </p>
                </div>
              </div>
              <div className="p-6 text-sm text-[#6F6164]">
                {filter === 'upcoming'
                  ? 'Add a candlelit dinner, stargazing picnic, or surprise coffee walk on the left so both of you can count down to it.'
                  : 'Once you check off an upcoming date, it lives here in your shared memory log.'}
              </div>
            </div>
          ) : (
            filteredDates.map((d) => {
              const formattedWhen = new Date(d.dateTime).toLocaleString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              });
              return (
                <article
                  key={d.id}
                  className="bg-white border border-[#EAE2E0] rounded-3xl overflow-hidden grid grid-cols-1 sm:grid-cols-12"
                >
                  <div className="sm:col-span-4 h-44 sm:h-auto bg-[#F3EEED]">
                    <img
                      src={getVibeBanner(d.vibe)}
                      alt={d.vibe}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#6F6164] mb-1">
                        {d.vibe} · Planned by {d.plannerName}
                      </p>
                      <h3 className="font-editorial text-2xl font-semibold text-[#1D1718]">
                        {d.title}
                      </h3>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6F6164]">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarHeart className="w-3.5 h-3.5 text-[#A82848]" />
                          <span className="tabular-nums">{formattedWhen}</span>
                        </span>
                        {d.location && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#A82848]" />
                            <span>{d.location}</span>
                          </span>
                        )}
                      </div>
                      {d.notes && (
                        <p className="text-sm text-[#1D1718]/85 mt-3 leading-relaxed">
                          {d.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EAE2E0]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleToggleExcited(d)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            d.partnerExcited
                              ? 'border-[#F3D2DA] bg-[#FDF2F4] text-[#A82848]'
                              : 'border-[#EAE2E0] text-[#6F6164] hover:text-[#1D1718]'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${d.partnerExcited ? 'fill-current' : ''}`} />
                          <span>{d.partnerExcited ? "Can't Wait!" : "Can't Wait"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleToggleCompleted(d)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            d.completed
                              ? 'border-[#1D1718] bg-[#1D1718] text-white'
                              : 'border-[#EAE2E0] text-[#1D1718] hover:bg-[#FAF8F7]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{d.completed ? 'Completed' : 'Mark Done'}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleDelete(d.id)}
                        aria-label="Delete date plan"
                        className="min-h-[38px] min-w-[38px] rounded-xl text-[#6F6164] hover:text-[#A82848] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
