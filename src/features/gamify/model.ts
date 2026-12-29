// Levels and badges. The database derives them from the learner's recorded points and answers (my_progression, migration 0016); this file only names and describes them.
export const LEVELS = ['Rookie', 'Explorer', 'Challenger', 'Contender', 'Specialist', 'Veteran', 'Expert', 'Master', 'Champion', 'Legend'];
export const BADGES: { id: string; name: string; how: string; icon: string }[] = [
  { id: 'first_challenge', name: 'First Challenge', how: 'Finish your first activity', icon: '🏁' },
  { id: 'regular_player', name: 'Regular Player', how: 'Finish 10 activities', icon: '📅' },
  { id: 'dedicated_player', name: 'Dedicated Player', how: 'Finish 50 activities', icon: '💪' },
  { id: 'first_success', name: 'First Success', how: 'Get your first answer right', icon: '✅' },
  { id: 'sharp_mind', name: 'Sharp Mind', how: 'Get 10 answers right', icon: '🧠' },
  { id: 'precision', name: 'Precision', how: 'Get 50 answers right', icon: '🎯' },
  { id: 'on_a_roll', name: 'On a Roll', how: '3 right answers in a row', icon: '🔥' },
  { id: 'unstoppable', name: 'Unstoppable', how: '5 right answers in a row', icon: '⚡' },
  { id: 'perfect_round', name: 'Perfect Round', how: 'Answer every question of a quiz correctly', icon: '💯' },
  { id: 'team_player', name: 'Team Player', how: 'Finish an activity in a pair or team', icon: '🤝' },
  { id: 'team_champion', name: 'Team Champion', how: 'Not available yet: no activity names a winning team', icon: '🏆' },
];
export interface Progression { lifetime: number; balance: number; level: number; level_name: string; next_at: number | null; this_at: number; done: number; correct: number; wrong: number; best_streak: number; badges: string[] }
export const levelPercent = (p: Progression) => p.next_at === null ? 100 : Math.max(0, Math.min(100, Math.round(((p.lifetime - p.this_at) / (p.next_at - p.this_at)) * 100)));
/** What is new since the last time this device looked: a level-up and/or newly earned badges. The first look only records a baseline. */
export function whatsNew(prev: { level: number; badges: string[] } | null, now: Progression) {
  if (!prev) return { levelUp: false, badges: [] as string[] };
  return { levelUp: now.level > prev.level, badges: now.badges.filter(b => !prev.badges.includes(b)) };
}
export const AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐙', '🦄', '🐢', '🐧', '🦉', '🐬', '🦋', '🐝', '🐳', '🦒', '🐨', '🐰', '🦖', '🐞', '🦜', '🐻', '🐮', '🐵', '🦈'];
export const POSITIVE = ['Great job!', 'Well said!', 'Nice effort!', 'Good question!', 'Excellent pronunciation!'];
export const CORRECTIVE = ['Check the verb ending', 'Try again, slowly', 'Look at the spelling', 'Use a full sentence', 'Listen to your partner first'];
