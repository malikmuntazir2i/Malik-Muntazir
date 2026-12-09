export interface TimeTogetherBreakdown {
  months: number;
  weeks: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  milliseconds: number;
  totalDays: number;
  totalMilliseconds: number;
  totalSeconds: number;
  totalMinutes: number;
  totalHours: number;
  totalWeeksExact: number;
  totalMonthsExact: number;
  isFuture: boolean;
}

/**
 * Computes both:
 * 1) Calendar-accurate Months, remaining Weeks, remaining Days, Hours, Minutes, Seconds, Milliseconds
 * 2) Cumulative totals lived together since `startIso` (milliseconds, seconds, minutes, hours, days, weeks, months)
 */
export function calculateTimeTogether(startIso: string, nowMs: number): TimeTogetherBreakdown {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) {
    return {
      months: 0,
      weeks: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      milliseconds: 0,
      totalDays: 0,
      totalMilliseconds: 0,
      totalSeconds: 0,
      totalMinutes: 0,
      totalHours: 0,
      totalWeeksExact: 0,
      totalMonthsExact: 0,
      isFuture: false,
    };
  }

  const now = new Date(nowMs);
  if (now.getTime() < start.getTime()) {
    return {
      months: 0,
      weeks: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      milliseconds: 0,
      totalDays: 0,
      totalMilliseconds: 0,
      totalSeconds: 0,
      totalMinutes: 0,
      totalHours: 0,
      totalWeeksExact: 0,
      totalMonthsExact: 0,
      isFuture: true,
    };
  }

  // Exact calendar months elapsed
  let months =
    (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());

  let anchor = new Date(start.getTime());
  anchor.setMonth(start.getMonth() + months);

  if (anchor.getTime() > now.getTime()) {
    months = Math.max(0, months - 1);
    anchor = new Date(start.getTime());
    anchor.setMonth(start.getMonth() + months);
  }

  const diffAfterMonthsMs = Math.max(0, now.getTime() - anchor.getTime());
  const totalRemDays = Math.floor(diffAfterMonthsMs / 86400000);
  const weeks = Math.floor(totalRemDays / 7);
  const days = totalRemDays % 7;

  const remAfterDaysMs = diffAfterMonthsMs - totalRemDays * 86400000;
  const hours = Math.floor(remAfterDaysMs / 3600000);
  const minutes = Math.floor((remAfterDaysMs % 3600000) / 60000);
  const seconds = Math.floor((remAfterDaysMs % 60000) / 1000);
  const milliseconds = remAfterDaysMs % 1000;

  const totalMilliseconds = Math.max(0, now.getTime() - start.getTime());
  const totalSeconds = Math.floor(totalMilliseconds / 1000);
  const totalMinutes = Math.floor(totalMilliseconds / 60000);
  const totalHours = Math.floor(totalMilliseconds / 3600000);
  const totalDays = Math.floor(totalMilliseconds / 86400000);
  const totalWeeksExact = totalMilliseconds / (86400000 * 7);
  const totalMonthsExact = months + diffAfterMonthsMs / (86400000 * 30.436875);

  return {
    months,
    weeks,
    days,
    hours,
    minutes,
    seconds,
    milliseconds,
    totalDays,
    totalMilliseconds,
    totalSeconds,
    totalMinutes,
    totalHours,
    totalWeeksExact,
    totalMonthsExact,
    isFuture: false,
  };
}

export interface AnniversaryCountdown {
  daysUntil: number;
  nextLabel: string;
  milestoneLabel: string;
  formattedDate: string;
}

export function getAnniversaryCountdown(dateStr: string): AnniversaryCountdown {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return {
      daysUntil: 0,
      nextLabel: 'Date set',
      milestoneLabel: 'Special day',
      formattedDate: dateStr,
    };
  }

  const [year, month, day] = parts;
  const original = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let next = new Date(today.getFullYear(), month - 1, day);
  if (next.getTime() < today.getTime()) {
    next = new Date(today.getFullYear() + 1, month - 1, day);
  }

  const daysUntil = Math.round((next.getTime() - today.getTime()) / 86400000);
  const yearsAtNext = next.getFullYear() - year;

  const formattedDate = original.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  let nextLabel = `In ${daysUntil} days`;
  if (daysUntil === 0) nextLabel = 'Today!';
  else if (daysUntil === 1) nextLabel = 'Tomorrow';

  const milestoneLabel =
    yearsAtNext <= 0
      ? 'Upcoming milestone'
      : yearsAtNext === 1
      ? '1st anniversary'
      : `${yearsAtNext} years together`;

  return {
    daysUntil,
    nextLabel,
    milestoneLabel,
    formattedDate,
  };
}

export function formatShortTimestamp(ms?: number): string {
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
