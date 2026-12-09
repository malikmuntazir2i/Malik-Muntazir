import React, { useState } from 'react';
import { Candy, Footprints } from 'lucide-react';
import type { CoupleSpace, UserProfile } from '../types/couple';
import { SweetCrushGame } from './SweetCrushGame';
import { ThiefChasersGame } from './ThiefChasersGame';

interface GamesHubViewProps {
  couple: CoupleSpace;
  userProfile: UserProfile;
}

export const GamesHubView: React.FC<GamesHubViewProps> = ({ couple, userProfile }) => {
  const [selectedGame, setSelectedGame] = useState<'sweet_crush' | 'thief_chasers'>('sweet_crush');

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#EAE2E0] pb-6">
        <div>
          <p className="text-xs font-medium text-[#A82848] mb-1">
            Couple Arcade · Team Up or Play Against Each Other
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1D1718]">
            Play together anytime
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F3EEED] rounded-xl self-start md:self-auto">
          <button
            type="button"
            onClick={() => setSelectedGame('sweet_crush')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              selectedGame === 'sweet_crush'
                ? 'bg-white text-[#1D1718] shadow-xs'
                : 'text-[#6F6164] hover:text-[#1D1718]'
            }`}
          >
            <Candy className="w-3.5 h-3.5 text-[#A82848]" />
            <span>Sweet Crush</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedGame('thief_chasers')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              selectedGame === 'thief_chasers'
                ? 'bg-white text-[#1D1718] shadow-xs'
                : 'text-[#6F6164] hover:text-[#1D1718]'
            }`}
          >
            <Footprints className="w-3.5 h-3.5 text-[#A82848]" />
            <span>Thief Chasers</span>
          </button>
        </div>
      </div>

      {selectedGame === 'sweet_crush' ? (
        <SweetCrushGame couple={couple} userProfile={userProfile} />
      ) : (
        <ThiefChasersGame couple={couple} userProfile={userProfile} />
      )}
    </div>
  );
};
