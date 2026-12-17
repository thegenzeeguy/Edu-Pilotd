import React, { useState } from 'react';
import { Bell, Check, HelpCircle, LogOut, Moon, Shield, Sun, Trash2, Volume2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  BECE_SUBJECTS,
  WASSCE_CORE_SUBJECTS,
  WASSCE_PROGRAMMES,
  getElectivesForProgramme,
} from '../data/curriculum';
import { ExamType, ThemePreference } from '../types';

export const SettingsView: React.FC<{
  onNavigateTab: (tab: 'offline' | 'subscription') => void;
}> = ({ onNavigateTab }) => {
  const { user, profile, theme, setTheme, saveProfile, logout, deleteAccount } = useAuth();

  const [fullName, setFullName] = useState(profile?.fullName || user?.displayName || '');
  const [schoolName, setSchoolName] = useState(profile?.schoolName || '');
  const [examCategory, setExamCategory] = useState<ExamType>(profile?.examCategory || 'WASSCE');
  const [classLevel, setClassLevel] = useState(profile?.classLevel || 'SHS 3');
  const [programmeId, setProgrammeId] = useState(profile?.programmeId || 'general-science');
  const [selectedCore, setSelectedCore] = useState<string[]>(
    profile?.selectedCoreSubjects || WASSCE_CORE_SUBJECTS.map((s) => s.id)
  );
  const [selectedElectives, setSelectedElectives] = useState<string[]>(
    profile?.selectedElectiveSubjects || []
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(profile?.soundEnabled ?? true);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(
    profile?.notificationsEnabled ?? true
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [policyModal, setPolicyModal] = useState<'privacy' | 'terms' | 'help' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  const toggleItem = (list: string[], id: string, setter: (v: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    await saveProfile({
      fullName: fullName.trim() || 'Student',
      schoolName: schoolName.trim(),
      examCategory,
      educationalLevel: examCategory === 'BECE' ? 'JHS' : 'SHS',
      classLevel,
      programmeId: examCategory === 'WASSCE' ? programmeId : '',
      selectedCoreSubjects: selectedCore,
      selectedElectiveSubjects: examCategory === 'WASSCE' ? selectedElectives : [],
      soundEnabled,
      notificationsEnabled,
    });
    setSavedMsg('Your profile and subject selections have been saved to the cloud.');
    setTimeout(() => setSavedMsg(null), 4000);
  };

  const handleDeleteAccount = async () => {
    setDeleteErr(null);
    try {
      await deleteAccount();
    } catch (err: unknown) {
      setDeleteErr(
        err instanceof Error
          ? err.message
          : 'Please sign out and sign back in recently before deleting your account.'
      );
    }
  };

  const programmeElectives = getElectivesForProgramme(programmeId);

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Theme Selector */}
      <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-[#102A43] dark:text-white">
          Appearance & Sound
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Choose Light Mode, Dark Mode, or follow your device settings.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-3">
          {(
            [
              { id: 'light', label: 'Light Mode', icon: Sun },
              { id: 'dark', label: 'Dark Mode', icon: Moon },
              { id: 'system', label: 'System Default', icon: Shield },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTheme(id as ThemePreference)}
              className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl border text-xs sm:text-sm font-semibold transition-colors ${
                theme === id
                  ? 'border-[#1261B5] bg-[#EAF3FF] dark:bg-[#1261B5]/30 text-[#1261B5] dark:text-[#FFC928]'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="whitespace-nowrap">{label}</span>
            </button>
          ))}
        </div>

        <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] cursor-pointer">
            <span className="flex items-center gap-2.5 text-sm font-semibold">
              <Volume2 className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928]" />
              Practice Sound Effects
            </span>
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => {
                setSoundEnabled(e.target.checked);
                if (user) saveProfile({ soundEnabled: e.target.checked }).catch(() => {});
              }}
              className="w-4 h-4 rounded"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#F4F6F9] dark:bg-[#0B192C] cursor-pointer">
            <span className="flex items-center gap-2.5 text-sm font-semibold">
              <Bell className="w-4 h-4 text-[#1261B5] dark:text-[#FFC928]" />
              Study & Revision Reminders
            </span>
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => {
                setNotificationsEnabled(e.target.checked);
                if (user) saveProfile({ notificationsEnabled: e.target.checked }).catch(() => {});
              }}
              className="w-4 h-4 rounded"
            />
          </label>
        </div>
      </section>

      {/* Profile, Examination & My Subjects */}
      {user && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-[#102A43] dark:text-white">
              Profile & Examination Preferences
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Update your school, examination track, and My Subjects list.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">School Name</label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Examination</label>
              <select
                value={examCategory}
                onChange={(e) => {
                  const next = e.target.value as ExamType;
                  setExamCategory(next);
                  setClassLevel(next === 'BECE' ? 'JHS 3' : 'SHS 3');
                }}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2 text-sm"
              >
                <option value="BECE">BECE (JHS)</option>
                <option value="WASSCE">WASSCE (SHS)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Class / Level</label>
              <input
                type="text"
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {examCategory === 'WASSCE' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">SHS Programme</label>
                <select
                  value={programmeId}
                  onChange={(e) => {
                    setProgrammeId(e.target.value);
                    setSelectedElectives(
                      getElectivesForProgramme(e.target.value).slice(0, 4).map((s) => s.id)
                    );
                  }}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B192C] px-3.5 py-2 text-sm"
                >
                  {WASSCE_PROGRAMMES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <p className="text-xs font-semibold mb-2">My Elective Subjects</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {programmeElectives.map((s) => {
                    const checked = selectedElectives.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleItem(selectedElectives, s.id, setSelectedElectives)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-xs font-medium ${
                          checked
                            ? 'border-[#1261B5] bg-[#EAF3FF] dark:bg-[#1261B5]/25'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Check className={`w-3.5 h-3.5 ${checked ? 'opacity-100 text-[#1261B5]' : 'opacity-20'}`} />
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold mb-2">My BECE Subjects</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {BECE_SUBJECTS.map((s) => {
                  const checked = selectedCore.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleItem(selectedCore, s.id, setSelectedCore)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-xs font-medium ${
                        checked
                          ? 'border-[#1261B5] bg-[#EAF3FF] dark:bg-[#1261B5]/25'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Check className={`w-3.5 h-3.5 ${checked ? 'opacity-100 text-[#1261B5]' : 'opacity-20'}`} />
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {savedMsg && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {savedMsg}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#1261B5] hover:bg-[#0F4F94] text-white text-xs font-bold"
            >
              Save Changes
            </button>
          </div>
        </form>
      )}

      {/* Shortcuts, Support & Account */}
      <section className="rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigateTab('offline')}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold"
          >
            Download Management
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('subscription')}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold"
          >
            Subscription Management
          </button>
          <button
            type="button"
            onClick={() => setPolicyModal('help')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold"
          >
            <HelpCircle className="w-3.5 h-3.5" /> Help & Support
          </button>
          <button
            type="button"
            onClick={() => setPolicyModal('privacy')}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => setPolicyModal('terms')}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold"
          >
            Terms & Conditions
          </button>
        </div>

        {user && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold hover:bg-[#F4F6F9] dark:hover:bg-[#0B192C]"
            >
              <LogOut className="w-4 h-4" /> Log Out
            </button>

            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 text-xs font-bold hover:bg-red-50 dark:hover:bg-red-950/40"
            >
              <Trash2 className="w-4 h-4" /> Delete Account
            </button>
          </div>
        )}
      </section>

      {policyModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-700 p-6 space-y-3 shadow-xl">
            <h3 className="text-lg font-bold capitalize">{policyModal} Information</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {policyModal === 'privacy' &&
                'ExamPilot protects student data with strict role-based cloud access rules. Your practice history, bookmarks, and profile are stored privately in the cloud database—never in Gmail—and only used to personalise your BECE or WASSCE revision.'}
              {policyModal === 'terms' &&
                'Verified past questions and teacher-created practice materials on ExamPilot are licensed strictly for individual student exam preparation. Practice rubrics and AI explanations do not constitute official WAEC grades.'}
              {policyModal === 'help' &&
                'Need assistance with your BECE/WASSCE subjects, Mobile Money Pro subscription, or offline packs? Use the Report button on any question or contact ExamPilot academic support.'}
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="px-4 py-2 rounded-xl bg-[#1261B5] text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-red-600">Delete ExamPilot Account?</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              This permanently deletes your profile, practice scores, bookmarks, and local offline packs. This action cannot be undone.
            </p>
            {deleteErr && <p className="text-xs text-red-600">{deleteErr}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
