import React, { useState } from 'react';
import { Check, Plus, Target, Trash2 } from 'lucide-react';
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
  type GoalCategory,
  type SharedGoal,
  type UserProfile,
} from '../types/couple';

interface GoalsViewProps {
  coupleId: string;
  userProfile: UserProfile;
  goals: SharedGoal[];
}

const CATEGORIES: GoalCategory[] = ['Travel', 'Cozy', 'Milestones', 'Dreams'];

export const GoalsView: React.FC<GoalsViewProps> = ({ coupleId, userProfile, goals }) => {
  const [filter, setFilter] = useState<'All' | GoalCategory>('All');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>('Dreams');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    setSaving(true);
    const path = `couples/${coupleId}/goals`;
    try {
      await addDoc(collection(db, 'couples', coupleId, 'goals'), {
        coupleId,
        authorId: userProfile.uid,
        authorName: userProfile.displayName,
        title: cleanTitle.slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX),
        category,
        notes: notes.trim().slice(0, BLUEPRINT_LIMITS.GOAL_NOTES_MAX),
        targetDate: targetDate.slice(0, 30),
        achieved: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setTargetDate('');
      setNotes('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAchieved = async (goal: SharedGoal) => {
    try {
      await updateDoc(doc(db, 'couples', coupleId, 'goals', goal.id), {
        achieved: !goal.achieved,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${coupleId}/goals/${goal.id}`);
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    try {
      await deleteDoc(doc(db, 'couples', coupleId, 'goals', goalId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `couples/${coupleId}/goals/${goalId}`);
    }
  };

  const visibleGoals = filter === 'All' ? goals : goals.filter((g) => g.category === filter);
  const completedCount = goals.filter((g) => g.achieved).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#EAE2E0] pb-6">
        <div>
          <p className="text-xs font-medium text-[#A82848] mb-1">
            Shared Bucket List · {completedCount} of {goals.length} achieved
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1D1718]">
            Dreams &amp; goals you&apos;re building together
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3EEED] rounded-xl self-start md:self-auto">
          {(['All', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                filter === cat
                  ? 'bg-white text-[#1D1718] shadow-xs'
                  : 'text-[#6F6164] hover:text-[#1D1718]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={(e) => void handleAddGoal(e)}
          className="lg:col-span-5 bg-white border border-[#EAE2E0] rounded-3xl p-6 space-y-4"
        >
          <h2 className="font-editorial text-2xl font-semibold text-[#1D1718]">
            Add a shared goal
          </h2>

          <div>
            <label htmlFor="goal-title" className="block text-xs font-medium text-[#6F6164] mb-1.5">
              Goal Title
            </label>
            <input
              id="goal-title"
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.GOAL_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Watch sunrise by the ocean together"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="goal-cat" className="block text-xs font-medium text-[#6F6164] mb-1.5">
                Category
              </label>
              <select
                id="goal-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as GoalCategory)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="goal-target" className="block text-xs font-medium text-[#6F6164] mb-1.5">
                Target Date (Optional)
              </label>
              <input
                id="goal-target"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="goal-notes" className="block text-xs font-medium text-[#6F6164] mb-1.5">
              Notes &amp; First Step
            </label>
            <textarea
              id="goal-notes"
              rows={3}
              maxLength={BLUEPRINT_LIMITS.GOAL_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Save a little each week and book a cozy cabin by spring."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Adding...' : 'Add Shared Goal'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {visibleGoals.length === 0 ? (
            <div className="bg-white border border-[#EAE2E0] rounded-3xl p-10 text-center">
              <Target className="w-8 h-8 text-[#A82848] mx-auto mb-3" />
              <p className="font-editorial text-2xl font-semibold text-[#1D1718] mb-1">
                No goals in this view yet
              </p>
              <p className="text-sm text-[#6F6164] max-w-md mx-auto">
                Add trips to take, cozy nights to host, or milestones you want to reach side by side.
              </p>
            </div>
          ) : (
            visibleGoals.map((goal) => (
              <div
                key={goal.id}
                className={`bg-white border rounded-2xl p-5 flex items-start gap-4 transition-colors ${
                  goal.achieved ? 'border-[#EAE2E0] bg-[#FAF8F7]' : 'border-[#EAE2E0]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleToggleAchieved(goal)}
                  aria-label={goal.achieved ? 'Mark goal active' : 'Mark goal achieved'}
                  className={`mt-0.5 min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    goal.achieved
                      ? 'bg-[#A82848] border-[#A82848] text-white'
                      : 'bg-[#FAF8F7] border-[#D8CCCA] text-transparent hover:border-[#A82848]'
                  }`}
                >
                  <Check className="w-4 h-4" />
                </button>

                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[#6F6164] mb-1">
                    {goal.category} · Added by {goal.authorName}
                    {goal.targetDate ? ` · Target ${goal.targetDate}` : ''}
                  </p>
                  <h3
                    className={`font-editorial text-xl font-semibold ${
                      goal.achieved ? 'line-through text-[#6F6164]' : 'text-[#1D1718]'
                    }`}
                  >
                    {goal.title}
                  </h3>
                  {goal.notes && (
                    <p className="text-sm text-[#6F6164] mt-1.5 leading-relaxed">{goal.notes}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleDeleteGoal(goal.id)}
                  aria-label="Delete shared goal"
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
