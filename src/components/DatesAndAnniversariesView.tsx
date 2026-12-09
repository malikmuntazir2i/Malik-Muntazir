import React, { useEffect, useState } from 'react';
import { CalendarHeart, Sparkles } from 'lucide-react';
import type { CuteAnniversary, RomanticDate, UserProfile } from '../types/couple';
import { DatesPlannerView } from './DatesPlannerView';
import { AnniversariesView } from './AnniversariesView';

interface DatesAndAnniversariesViewProps {
  coupleId: string;
  userProfile: UserProfile;
  dates: RomanticDate[];
  anniversaries: CuteAnniversary[];
  subTab: 'dates' | 'anniversaries';
  onChangeSubTab: (tab: 'dates' | 'anniversaries') => void;
}

export const DatesAndAnniversariesView: React.FC<DatesAndAnniversariesViewProps> = ({
  coupleId,
  userProfile,
  dates,
  anniversaries,
  subTab,
  onChangeSubTab,
}) => {
  const [activeSub, setActiveSub] = useState<'dates' | 'anniversaries'>(subTab);

  useEffect(() => {
    setActiveSub(subTab);
  }, [subTab]);

  const handleSelect = (next: 'dates' | 'anniversaries') => {
    setActiveSub(next);
    onChangeSubTab(next);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#F3EEED] rounded-xl">
          <button
            type="button"
            onClick={() => handleSelect('dates')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeSub === 'dates'
                ? 'bg-white text-[#1D1718] shadow-xs'
                : 'text-[#6F6164] hover:text-[#1D1718]'
            }`}
          >
            <CalendarHeart className="w-3.5 h-3.5 text-[#A82848]" />
            <span>Romantic Dates</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelect('anniversaries')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeSub === 'anniversaries'
                ? 'bg-white text-[#1D1718] shadow-xs'
                : 'text-[#6F6164] hover:text-[#1D1718]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#A82848]" />
            <span>Cute Anniversaries</span>
          </button>
        </div>
      </div>

      {activeSub === 'dates' ? (
        <DatesPlannerView coupleId={coupleId} userProfile={userProfile} dates={dates} />
      ) : (
        <AnniversariesView
          coupleId={coupleId}
          userProfile={userProfile}
          anniversaries={anniversaries}
        />
      )}
    </div>
  );
};
