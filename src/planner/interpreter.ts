// Component 1+2 (baseline): Lesson Plan Interpreter and Instruction Decomposer, rule-based.
// IMPORTANT: this is NOT an LLM. It is a deterministic baseline so the pipeline, audits and simulation can be tested offline.
// A real provider (see provider.ts) replaces interpret()/classify() with model calls but must return the same JSON contracts.
import { AtomicAction, Needs, Participation, SourceStep } from './types';
const OPTIONAL = /\b(optional|if (you have )?time|early finishers|extension|extra practice|for homework|if (the )?students? (finish|are ready))\b/i;
export function splitSteps(text: string): SourceStep[] {
  const steps: SourceStep[] = []; let section: string | undefined;
  const lines = text.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
  for (const raw of lines) {
    const head = raw.match(/^(?:#+\s*|stage\s*\d+\s*[:.-]\s*|step\s*\d+\s*[:.-]\s*)(.+)$/i);
    if (head && !/[.?!]$/.test(head[1])) { section = head[1].trim(); continue; }
    const body = raw.replace(/^(?:\d+[.)]|[-*•])\s+/, '');
    // keep option lines and "Answer:" lines attached to the previous step
    if (steps.length && /^(?:[a-d][.)]\s|\(?[a-d]\)\s|answer\s*[:=]|key\s*[:=]|student [ab]\s*[:(])/i.test(body)) { steps[steps.length - 1].text += '\n' + body; continue; }
    for (const s of body.split(/(?<=[.!])\s+(?=[A-Z“"'])/)) {
      const t = s.trim(); if (!t) continue;
      steps.push({ id: 'S' + (steps.length + 1), order: steps.length + 1, text: t, optional: OPTIONAL.test(t) || (section ? OPTIONAL.test(section) : false), section });
    }
  }
  return steps;
}
const T = (re: RegExp, s: string) => re.test(s);
export function classify(text: string): Needs {
  const s = text.toLowerCase();
  let participation: Participation = 'whole_class', explicit = true;
  if (T(/\bteams?\b/, s)) participation = 'teams';
  else if (T(/\bin pairs?\b|\bwith a partner\b|\byour partner\b|\bpair ?work\b|\bstudent a\b|\bstudents? work in pairs\b/, s)) participation = 'pairwork';
  else if (T(/\bin (small )?groups?\b|\bgroups? of\b|\bgroup ?work\b/, s)) participation = 'small_groups';
  else if (T(/\bindividually\b|\bon their own\b|\balone\b|\bsilently\b|\bwrite (down )?(their|your) own\b/, s)) participation = 'individual';
  else explicit = false;
  const teacherVerb = /^(write|draw|explain|tell|show|read|play|model|demonstrate|introduce|present|give (feedback|an example)|check|monitor|point|say|remind|set|review|correct|praise)\b/.test(s);
  let kind = 'unknown';
  if (T(/\bdescribe\b.*\bguess|\bguess\b.*(word|picture|who|what)|\bmime\b|\bguessing game\b/, s)) kind = 'describe_guess';
  else if (T(/\bdebate\b|\bdiscuss\b|\bdiscussion\b|\bgive (their|your) opinions?\b|\bdecide (together|as a group)\b|\bagree on\b/, s)) kind = 'discussion';
  else if (T(/\binformation gap\b|\bdifferent information\b|\bstudent a\b.*\bstudent b\b|\bhas (some )?information (that )?(the )?(other|partner)\b|\bsecret\b|\bhidden\b/, s)) kind = 'infogap';
  else if (T(/\brole[- ]?play\b|\brole cards?\b/, s)) kind = 'roleplay';
  else if (T(/\bfind someone who\b|\bmingle\b|\bwalk around\b/, s)) kind = 'fsw';
  else if (T(/\bquestionnaire\b|\bsurvey\b/, s)) kind = 'questionnaire';
  else if (T(/\binterview\b|\bask and answer\b|\bask (your )?partner\b|\bask each other\b|\bask (the class|the students|students)\b/, s)) kind = 'interview';
  else if (T(/\bmultiple[- ]choice\b|\bchoose the correct\b|\bcircle the correct\b|\btrue or false\b|\bquiz\b|\b[a-d]\)\s.*\b[a-d]\)\s/s, s)) kind = 'quiz';
  else if (T(/\bmatch\b|\bconnect\b|\bput the words in order\b|\bput .* in (the correct )?order\b|\bsort into\b|\bsort the\b|\bmemory game\b|\bdominoes?\b/, s)) kind = 'match';
  else if (T(/\bboard\b|\bmind ?map\b|\bword cloud\b|\bbrainstorm\b|\belicit\b|\bcollect (ideas|words|phrases)\b/, s)) kind = 'board';
  else if (T(/\b(make|write|say|produce|create) (true )?sentences?\b|\bchange (them|it) to (the )?(negative|question)\b|\bnegative sentences?\b|\btrue for you\b|\bare (they|these) true\b/, s)) kind = 'sentence_production';
  else if (teacherVerb) kind = 'teacher_led';
  if (kind === 'match' && !explicit) participation = 'individual';
  const hidden = kind === 'infogap' || kind === 'roleplay' || kind === 'describe_guess';
  const sharedWorkspace = kind === 'board' || (kind === 'sentence_production' && participation === 'whole_class');
  const teacherLed = kind === 'teacher_led';
  const selection: Needs['selection'] = T(/\brandom(ly)?\b|\bpick (a|one) student\b|\bchoose (a|one) student at random\b/, s) ? 'random' : T(/\bnominate\b|\bcall on\b|\bteacher (chooses|selects)\b/, s) ? 'teacher_selected' : T(/\bvolunteers?\b/, s) ? 'volunteer' : 'none';
  const interaction: string[] = [];
  if (kind === 'board') interaction.push('shared_workspace', 'collaborative_construction');
  if (kind === 'quiz') interaction.push('question_and_answer');
  if (kind === 'interview' || kind === 'questionnaire' || kind === 'fsw') interaction.push('information_exchange');
  if (hidden) interaction.push('hidden_information');
  if (kind === 'sentence_production') interaction.push(participation === 'whole_class' ? 'turn_based_contribution' : 'individual_submissions');
  if (selection !== 'none') interaction.push('turn_based_contribution');
  const cooperation = kind === 'board' || (kind === 'sentence_production' && participation === 'whole_class') ? ['cooperative_contribution', 'collaborative_production'] : participation === 'teams' ? ['competition'] : participation === 'individual' ? ['individual_performance'] : kind === 'quiz' ? ['individual_performance'] : ['mixed_participation'];
  return { participation: teacherLed ? 'teacher_led' : (kind === 'sentence_production' && participation === 'whole_class' ? 'whole_class' : participation), cooperation, interaction, workspace: sharedWorkspace ? ['shared_class'] : hidden ? ['private_role'] : participation === 'pairwork' ? ['pair'] : participation === 'small_groups' ? ['group'] : ['individual'], teacher: teacherLed ? ['explains'] : selection !== 'none' ? ['selects_participants', 'facilitates'] : ['facilitates'], selection, hiddenInformation: hidden, answerKey: kind === 'quiz' || kind === 'match' || kind === 'infogap', sharedWorkspace, kind };
}
export function decompose(steps: SourceStep[]): AtomicAction[] {
  return steps.map(st => ({ id: 'A' + st.order, stepId: st.id, text: st.text, needs: classify(st.text), optional: st.optional }));
}
