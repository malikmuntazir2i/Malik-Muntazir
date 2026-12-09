import React, { useEffect, useState } from 'react';
import { Calendar, Check, Edit3, X } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { calculateTimeTogether } from '../utils/timeTogether';

interface LiveTogetherTimerProps {
  coupleId: string;
  anniversaryDate: string;
}

function toLocalDateTimeInput(isoStr: string): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const LiveTogetherTimer: React.FC<LiveTogetherTimerProps> = ({
  coupleId,
  anniversaryDate,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [editing, setEditing] = useState(false);
  const [dateInput, setDateInput] = useState(() => toLocalDateTimeInput(anniversaryDate));
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setDateInput(toLocalDateTimeInput(anniversaryDate));
  }, [anniversaryDate]);

  useEffect(() => {
    if (!anniversaryDate) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
      return () => window.clearInterval(interval);
    }

    let frameId = 0;
    const tick = () => {
      setNowMs(Date.now());
      frameId = window.requestAnimationFrame(tick);
    };
    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [anniversaryDate]);

  const handleSaveDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateInput) {
      setErrorMsg('Please select your anniversary date and time.');
      return;
    }

    const parsed = new Date(dateInput);
    if (Number.isNaN(parsed.getTime())) {
      setErrorMsg('Please enter a valid date.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      await updateDoc(doc(db, 'couples', coupleId), {
        anniversaryDate: parsed.toISOString(),
        updatedAt: serverTimestamp(),
      });
      setEditing(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${coupleId}`);
    } finally {
      setSaving(false);
    }
  };

  if (!anniversaryDate || editing) {
    return (
      <section className="bg-white border border-[#EAE2E0] rounded-3xl p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <p className="text-xs font-medium text-[#A82848] mb-1">
              Relationship Clock
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1D1718]">
              {anniversaryDate ? 'Update your anniversary date' : 'Upload your anniversary date'}
            </h2>
          </div>
          {anniversaryDate && (
            <button
              type="button"
              onClick={() => setEditing(false)}
              aria-label="Cancel date edit"
              className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[#6F6164] hover:bg-[#F3EEED] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <p className="text-sm text-[#6F6164] mb-5 max-w-xl">
          Set the moment your story began so your home screen counts every month, week, day, hour, minute, second, and millisecond you&apos;ve lived together.
        </p>

        <form onSubmit={(e) => void handleSaveDate(e)} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label htmlFor="home-anniv-input" className="block text-xs font-medium text-[#6F6164] mb-1.5">
              Anniversary Date &amp; Time
            </label>
            <input
              id="home-anniv-input"
              type="datetime-local"
              required
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Start Live Clock'}</span>
          </button>
        </form>
        {errorMsg && <p className="text-xs text-[#A82848] mt-3">{errorMsg}</p>}
      </section>
    );
  }

  const breakdown = calculateTimeTogether(anniversaryDate, nowMs);
  const formattedStart = new Date(anniversaryDate).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const units = [
    { label: 'Months', value: String(breakdown.months) },
    { label: 'Weeks', value: String(breakdown.weeks) },
    { label: 'Days', value: String(breakdown.days) },
    { label: 'Hours', value: String(breakdown.hours).padStart(2, '0') },
    { label: 'Minutes', value: String(breakdown.minutes).padStart(2, '0') },
    { label: 'Seconds', value: String(breakdown.seconds).padStart(2, '0') },
    { label: 'Millisec', value: String(breakdown.milliseconds).padStart(3, '0') },
  ];

  const cumulativeTotals = [
    { label: 'Total Milliseconds', value: breakdown.totalMilliseconds.toLocaleString() },
    { label: 'Total Seconds', value: breakdown.totalSeconds.toLocaleString() },
    { label: 'Total Minutes', value: breakdown.totalMinutes.toLocaleString() },
    { label: 'Total Hours', value: breakdown.totalHours.toLocaleString() },
    { label: 'Total Days', value: breakdown.totalDays.toLocaleString() },
    { label: 'Total Weeks', value: breakdown.totalWeeksExact.toFixed(1) },
    { label: 'Total Months', value: breakdown.totalMonthsExact.toFixed(1) },
  ];

  return (
    <section className="bg-white border border-[#EAE2E0] rounded-3xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#A82848] mb-1">
            Together Since {formattedStart}
          </p>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1D1718]">
            {breakdown.isFuture ? 'Counting down to day one' : 'Time lived together'}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setEditing(true)}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#EAE2E0] text-xs font-medium text-[#6F6164] hover:text-[#1D1718] hover:bg-[#FAF8F7] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Edit Date</span>
          <Edit3 className="w-3 h-3 opacity-60" />
        </button>
      </div>

      {/* Exact Elapsed Calendar Breakdown */}
      <div>
        <p className="text-xs text-[#6F6164] mb-2.5">Live breakdown</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {units.map((unit, idx) => (
            <div
              key={unit.label}
              className={`rounded-2xl border px-3.5 py-4 text-center ${
                idx === units.length - 1
                  ? 'col-span-2 sm:col-span-1 border-[#F3D2DA] bg-[#FDF2F4]'
                  : 'border-[#EAE2E0] bg-[#FAF8F7]'
              }`}
            >
              <div
                className={`font-mono tabular-nums text-2xl sm:text-3xl font-semibold tracking-tight ${
                  idx === units.length - 1 ? 'text-[#A82848]' : 'text-[#1D1718]'
                }`}
              >
                {unit.value}
              </div>
              <div className="text-xs text-[#6F6164] mt-1">{unit.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Cumulative Totals Lived Together From Anniversary Date */}
      <div className="pt-5 border-t border-[#EAE2E0]">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <p className="text-xs font-medium text-[#6F6164]">
            Cumulative time lived together from anniversary date
          </p>
          <p className="font-mono tabular-nums text-xs font-semibold text-[#A82848]">
            {breakdown.totalMilliseconds.toLocaleString()} ms total
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {cumulativeTotals.map((item, idx) => (
            <div
              key={item.label}
              className={`rounded-xl border px-3 py-2.5 ${
                idx === 0
                  ? 'col-span-2 sm:col-span-2 lg:col-span-1 border-[#F3D2DA] bg-[#FDF2F4]/60'
                  : 'border-[#EAE2E0] bg-[#FAF8F7]/70'
              }`}
            >
              <div className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#1D1718] truncate">
                {item.value}
              </div>
              <div className="text-[11px] text-[#6F6164] mt-0.5 truncate">{item.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
