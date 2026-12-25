**Class Contest**  
  
**Activity Configuration Settings and Logic**  
  
**Master specification for the two activity families**  
  
Version: Corrected product structure  
  
  
  
**1. Purpose and product structure**  
  
Class Contest has **two main activity families only:**  
  
	1.	**Answer & Check** — quiz, question-and-answer, grammar and structured response activities.  
	2.	**Exchange & Interview** — communication, information exchange, interviews, role-play, discussion and collaborative decision-making activities.  
  
These are the only two top-level activity categories in the teacher portal and Activity Library. Do not create additional top-level categories for Discuss & Decide, Match & Build, Describe & Guess, or individual activity formats.  
  
Each family contains distinct activity formats. A format may have its own authoring workflow, configuration fields, learner interface, progression rules and completion criteria. Shared infrastructure should be reused where appropriate, but different formats must not be flattened into one generic editor.  
  
**1.1 Activity family hierarchy**  
  
**Family 1: Answer & Check**  
  
The supported question formats are:  
  
	1.	Multiple Choice  
	2.	Multiple Select  
	3.	True / False  
	4.	Short Answer  
	5.	Sentence Completion  
  
The teacher may combine different question formats in one activity when the activity configuration allows mixed question types. Each question retains its own response and validation rules.  
  
**Family 2: Exchange & Interview**  
  
This family contains communication and interaction formats:  
  
**Exchange and interview formats**  
  
	1.	Interview  
	2.	Questionnaire  
	3.	Information Gap  
	4.	Role-play  
	5.	Find Someone Who  
  
**Discuss and decide formats**  
6. Opinion Exchange  
7. Open Discussion  
8. Debate  
9. Advice Challenge  
10. Prediction Challenge  
11. Collaborative Decision  
  
Discuss & Decide is a set of formats inside Exchange & Interview. It is not a third top-level activity family.  
  
**1.2 Out-of-scope legacy concepts**  
  
Do not create Match & Build or Describe & Guess as top-level categories or add them to the two-family MVP unless the product owner explicitly approves a later scope change. Do not infer new activity formats from unrelated examples or manuals.  
  
  
  
**2. Core product principles**  
  
	1.	**Two top-level families:** the teacher must always choose Answer & Check or Exchange & Interview first.  
	2.	**Format-specific authoring:** after choosing a family, the teacher selects a format and sees only relevant fields and settings.  
	3.	**Separate authoring from live sessions:** saved activity templates and launched session instances are different records.  
	4.	**Mobile-first learner experience:** learner activities must be usable on phones. Drag-and-drop must never be the only interaction method.  
	5.	**Teacher control and learner clarity:** teacher controls belong in the teacher portal; learners see only the instructions, content, controls and information authorized for their role.  
	6.	**No false claims about communication:** oral activities happen through the external audio/video classroom. Class Contest does not detect, record or verify speech unless a separately approved feature explicitly implements that capability.  
	7.	**No fabricated results:** unanswered, unsubmitted, expired or unverified work must never be represented as completed or correct.  
	8.	**Preserve format differences:** opinions are not objectively correct or incorrect; a questionnaire is not an interview; an information gap is not a generic quiz.  
  
  
  
**3. Teacher navigation and creation workflow**  
  
The Activity Library must display two primary cards:  
  
	●	**Answer & Check** — quizzes and structured responses.  
	●	**Exchange & Interview** — speaking, interaction and collaborative tasks.  
  
Teacher workflow:  
  
**Activity Library → Select one of the two families → Select a format → Enter activity content → Configure format settings → Preview → Save.**  
  
For live use:  
  
**Create or open class session → Add saved activities → Configure session-wide settings → Review participants → Launch activity.**  
  
Do not confuse activity-template settings with live-session settings. The activity template stores reusable content and defaults. The session stores the launched copy, participant assignments, live progress, responses and results.  
  
**3.1 Common activity information**  
  
All formats use the following common fields where applicable.  
  
Required:  
  
	●	Activity title.  
	●	Student instructions.  
	●	Activity family and format, selected by the teacher and stored as stable identifiers.  
  
Optional or conditional:  
  
	●	Short description.  
	●	Subject or skill tag, using the existing platform taxonomy.  
	●	CEFR level: A1, A2, B1, B2, C1 or C2, where the activity is level-specific.  
	●	Learning objective.  
	●	Cover image or illustration.  
	●	Estimated duration.  
  
Do not require irrelevant metadata for a quick activity. Keep advanced settings collapsed until needed.  
  
**3.2 Common authoring operations**  
  
Where appropriate, every activity editor must support:  
  
	●	Create and save draft.  
	●	Reopen and edit a saved draft.  
	●	Duplicate an activity.  
	●	Delete with confirmation.  
	●	Preview the teacher configuration and learner experience.  
	●	Validate required fields before marking Ready.  
	●	Preserve entered content when validation fails.  
	●	Reorder content items where order is meaningful.  
  
Use stable IDs for activities, questions, prompts, roles, participants, groups, stages, task fields, responses and submissions. Never use array positions as permanent IDs.  
  
  
  
**PART I — ANSWER & CHECK**  
  
**4. Purpose and supported question formats**  
  
Answer & Check is used for quizzes, grammar exercises, vocabulary checks, sentence completion and structured responses. It is the competitive and answer-validation family.  
  
**4.1 Multiple Choice**  
  
Learner selects one answer from the available options.  
  
Teacher configuration:  
  
	●	Question prompt.  
	●	Two or more answer options; normally four where appropriate.  
	●	Exactly one correct option.  
	●	Optional image or supporting media if the current platform supports it.  
	●	Optional explanation shown after the answer or at the configured feedback stage.  
	●	Optional points value if per-question points are supported.  
  
Validation:  
  
	●	Prompt is required.  
	●	At least two non-empty options are required.  
	●	Exactly one option must be marked correct.  
	●	Duplicate empty options are not allowed.  
  
**4.2 Multiple Select**  
  
Learner selects all correct answers. More than one option may be correct.  
  
Teacher configuration:  
  
	●	Question prompt.  
	●	Answer options.  
	●	One or more correct options.  
	●	Optional explanation.  
	●	Scoring rule: all-or-nothing by default. Partial credit may be enabled only when the teacher explicitly selects and configures it.  
  
Validation:  
  
	●	At least two non-empty options.  
	●	At least one correct option.  
	●	The UI must clearly tell learners whether they should select one or several answers.  
  
**4.3 True / False**  
  
Learner chooses True or False.  
  
Teacher configuration:  
  
	●	Statement or question prompt.  
	●	Correct value: True or False.  
	●	Optional explanation.  
  
Validation:  
  
	●	Prompt is required.  
	●	Exactly one correct value is stored.  
  
**4.4 Short Answer**  
  
Learner enters a short text response.  
  
Teacher configuration:  
  
	●	Prompt.  
	●	One or more accepted answers, or teacher-review mode.  
	●	Optional case sensitivity setting.  
	●	Optional whitespace/punctuation normalization setting.  
	●	Optional explanation or feedback.  
  
Validation and marking:  
  
	●	Automatic marking is permitted only when accepted answers and comparison rules are explicitly configured.  
	●	If no reliable answer key exists, set evaluation to teacher review. Do not guess whether a free-text answer is correct.  
	●	Do not use fuzzy semantic matching unless a separately approved evaluation service is implemented and its use is disclosed.  
  
**4.5 Sentence Completion**  
  
Learner completes one or more blanks in a sentence or short text.  
  
Teacher configuration:  
  
	●	Sentence or text containing clearly defined blank(s).  
	●	Expected answer for each blank.  
	●	Optional accepted alternatives for each blank.  
	●	Optional explanation or hint.  
	●	Optional case sensitivity and normalization settings.  
  
Validation:  
  
	●	At least one blank is required.  
	●	Every required blank must have an expected answer or be explicitly assigned to teacher review.  
	●	Multiple blanks must have stable identifiers and unambiguous answer mapping.  
  
**4.6 Open-ended written or spoken responses**  
  
The existing concept material also describes open-ended responses such as describing a holiday. These should be configured as a teacher-reviewed response task within Answer & Check, not automatically marked as objectively correct.  
  
Teacher configuration may include:  
  
	●	Prompt.  
	●	Response mode: written, spoken task completed in the external meeting, or either.  
	●	Expected length or completion guidance.  
	●	Optional rubric or checklist.  
	●	Review owner: teacher by default.  
	●	Feedback visibility and release timing.  
  
Class Contest must not imply that it listens to the external meeting or verifies that a learner spoke. If the learner is asked to type notes or submit a written response, the interface must state that clearly.  
  
  
  
**5. Answer & Check shared settings**  
  
Show only settings relevant to the selected question types and activity design.  
  
|Setting            |Supported choices / behaviour                                         |  
|-------------------|----------------------------------------------------------------------|  
|Question order     |Fixed / randomized                                                    |  
|Answer option order|Fixed / randomized where option order does not carry meaning          |  
|Attempts           |One / multiple, with a configured maximum if required                 |  
|Feedback timing    |Immediately / after question or round / teacher-controlled            |  
|Evaluation         |Answer key / accepted answers / teacher review                        |  
|Timer              |Off / per question / whole activity                                   |  
|Points             |Per question or activity total, where enabled                         |  
|Speed bonus        |Optional and only for objective, automatically scored questions       |  
|Retry behaviour    |Allow retry / lock after final attempt / reveal after configured stage|  
|Results visibility |Learner-private / group / class / teacher-controlled                  |  
  
Do not show speed bonuses for essays, open-ended speaking tasks or teacher-reviewed responses. Do not show accepted-answer settings for a True/False question. Do not expose irrelevant settings merely because they exist elsewhere in the application.  
  
**5.1 Competition modes**  
  
The existing Answer & Check prototype includes these competition modes:  
  
	●	**Speed:** learners answer within the configured time; speed may contribute to ranking when enabled.  
	●	**First 3:** the first three eligible correct submissions receive the configured recognition or bonus.  
	●	**Timed Quiz:** a timer governs the quiz or configured question scope.  
	●	**Free Quiz:** learners progress without a competitive time pressure.  
  
The teacher must be able to select a mode only when its rules make sense for the activity. The mode must not override question correctness, attempt limits or feedback settings.  
  
**5.2 Scoring and penalties**  
  
The teacher may configure:  
  
	●	Base points for a correct answer.  
	●	Optional partial credit for Multiple Select, if enabled.  
	●	Optional speed bonus for eligible objective questions.  
	●	Optional incorrect-answer penalty.  
	●	Optional retry penalty.  
	●	Optional completion bonus.  
  
All point rules must be visible to the teacher before launch. Learners should receive a clear indication of points earned when the feedback stage is reached. Prevent duplicate point awards after refresh, reconnection or repeated submission.  
  
**5.3 Question-level and activity-level timers**  
  
Timer scope must be explicit:  
  
	●	Whole activity timer.  
	●	Per-question timer.  
	●	No timer.  
  
When time expires:  
  
	●	Preserve all saved responses.  
	●	Mark unanswered items as unanswered or incomplete.  
	●	Do not invent a response.  
	●	Apply the configured close/review rule.  
	●	Do not automatically mark an unanswered question incorrect unless the scoring rule explicitly defines unanswered as zero points.  
  
**5.4 Answer & Check learner flow**  
  
A typical learner flow:  
  
	1.	Activity introduction and instructions.  
	2.	Question screen with progress and optional points/timer.  
	3.	Learner selects or enters an answer.  
	4.	Learner submits or advances according to the configured mode.  
	5.	Feedback appears at the configured time.  
	6.	Learner continues until all questions are completed or the activity ends.  
	7.	Results or completion screen appears according to visibility settings.  
  
The mobile interface must use large touch targets, readable text, visible progress and clear selected/submitted states. Do not rely on hover.  
  
  
  
**PART II — EXCHANGE & INTERVIEW**  
  
**6. Purpose and format families**  
  
Exchange & Interview is the communication and collaboration family. It contains two related groups of formats, but they remain under one top-level family in the Activity Library.  
  
**6.1 Exchange and interview formats**  
  
|Format          |Purpose                                                          |Core learner action                         |Typical output                                   |  
|----------------|-----------------------------------------------------------------|--------------------------------------------|-------------------------------------------------|  
|Interview       |Learn about a person through structured conversation             |Ask and answer questions                    |Notes or partner profile, if configured          |  
|Questionnaire   |Collect comparable responses from several respondents            |Ask a shared question set and record answers|Response set, comparison or survey summary       |  
|Information Gap |Complete a shared task using information distributed across roles|Ask, explain and combine private information|Completed shared workspace or solution           |  
|Role-play       |Communicate within a scenario while acting as assigned characters|Improvise toward role and shared objectives |Outcome, decision or reflection                  |  
|Find Someone Who|Discover classmates who match specified criteria                 |Ask classmates and record valid matches     |Completed discovery missions and optional summary|  
  
**6.2 Discuss and decide formats**  
  
|Format                |Purpose                                          |Core learner action                                      |Typical output                                 |  
|----------------------|-------------------------------------------------|---------------------------------------------------------|-----------------------------------------------|  
|Opinion Exchange      |Compare positions and support opinions           |State an opinion, give reasons and respond               |Individual or group position                   |  
|Open Discussion       |Explore a topic without requiring a winner       |Discuss prompts and follow-ups                           |Notes, summary or reflection                   |  
|Debate                |Defend a position and respond to counterarguments|Present claims, rebut and conclude                       |Debate contributions and optional audience vote|  
|Advice Challenge      |Suggest and evaluate solutions to a problem      |Offer advice and select or justify useful advice         |Selected advice and reasoning                  |  
|Prediction Challenge  |Predict an outcome and explain reasoning         |Make a prediction and compare when an outcome is revealed|Prediction, reasoning and later comparison     |  
|Collaborative Decision|Negotiate and reach a group decision             |Compare options and agree or record no agreement         |Decision and justification                     |  
  
Do not make these formats quiz-like by forcing a correct answer key. Their evaluation is based on completion, contribution, teacher rubric, peer feedback, vote or group outcome as configured.  
  
  
  
**7. Shared Exchange & Interview authoring fields**  
  
Common fields:  
  
	●	Activity title and student instructions.  
	●	Topic, scenario or shared task.  
	●	Learning objective.  
	●	Optional context, image, document, map, table or other supporting material.  
	●	Optional useful expressions, vocabulary, sentence starters or hints.  
	●	Participation structure.  
	●	Roles and role instructions, where relevant.  
	●	Completion criteria.  
	●	Optional timer and progression mode.  
	●	Optional learner output or submission.  
	●	Optional scoring and feedback.  
  
The editor must be conditional. For example, a simple Interview should not show debate-side settings; an Open Discussion should not require a correct answer; a Questionnaire must distinguish respondents from question owners.  
  
  
  
**8. Participation, grouping and role assignment**  
  
Grouping is format-dependent. Do not expose one generic grouping setup that creates invalid roles or respondent relationships.  
  
|Format                |Default structure                                     |Other supported structures                                                     |  
|----------------------|------------------------------------------------------|-------------------------------------------------------------------------------|  
|Interview             |Pairs                                                 |Small groups with defined roles; multiple partner rounds                       |  
|Questionnaire         |Individual learner surveying several respondents      |Pair or small-group survey with explicit contribution rules                    |  
|Information Gap       |Pairs                                                 |Groups of three or four, each with useful information-bearing role             |  
|Role-play             |Pairs                                                 |Groups of three or four; optional observer only with a defined observation task|  
|Find Someone Who      |Individual challenge                                  |Pair or group challenge; respondent pool configured separately                 |  
|Opinion Exchange      |Pairs or small groups                                 |Whole-class contribution                                                       |  
|Open Discussion       |Small groups or whole class                           |Pairs, teacher-led or learner-led                                              |  
|Debate                |Two sides for formal debate                           |Multiple positions or open debate                                              |  
|Advice Challenge      |Small group with problem owner and advice contributors|Individual response followed by peer review                                    |  
|Prediction Challenge  |Individual prediction, then class/group comparison    |Pairs or small groups                                                          |  
|Collaborative Decision|Small groups                                          |Whole-class decision with explicit decision rule                               |  
  
**8.1 Automatic and manual assignment**  
  
Where applicable, support:  
  
	●	Automatic pairing/grouping.  
	●	Manual grouping.  
	●	Manual role assignment.  
	●	Preview of all groups, participants and roles before launch.  
	●	Reassignment before launch.  
  
Every learner must have a valid assignment when the selected format requires one. Never silently omit a learner.  
  
**8.2 Odd participant counts**  
  
Resolve odd class sizes according to the selected format:  
  
	●	Use a group of three if the format supports three active participants.  
	●	Use an observer only if observer instructions and an observation task are configured.  
	●	Allow teacher reassignment.  
	●	Allow a learner to join an existing group only if its roles and task can support another participant.  
  
Do not invent an undefined role or silently convert an observer into a speaker.  
  
**8.3 Role privacy and reassignment**  
  
Before launch, teachers may edit group and role assignments. During a live session, only the teacher may change them.  
  
When a role changes:  
  
	●	Update the learner’s authorized content immediately.  
	●	Remove access to private information belonging to the former role.  
	●	Give the learner the correct information for the new role.  
	●	Preserve prior progress and round history.  
	●	Make the change clear to affected learners.  
  
  
  
**9. Format-specific configuration and logic**  
  
**9.1 Interview**  
  
The editor must support:  
  
	●	One-way and reciprocal interview modes.  
	●	Same question set, different question sets or custom question sets.  
	●	Question-set ownership based on who is asking, not who is answering.  
	●	Different question counts in each direction.  
	●	Role names, descriptions, objectives and optional instructions.  
	●	Multiple partners and partner rotation.  
	●	Fixed or random question order, stable during the live round.  
	●	Optional follow-up questions, expressions, vocabulary and images.  
	●	Question advancement by answer-received confirmation, optional notes or completion without notes.  
	●	No written output, interview notes or completed partner profile.  
  
For reciprocal interviews, track both directions independently and show an explicit role-switch transition. Do not assume both question sets are identical.  
  
**9.2 Questionnaire**  
  
The editor must support:  
  
	●	One shared core question set repeated across respondents.  
	●	Up to 20 questions as specified in the detailed Questionnaire manual.  
	●	Response types: short text, long text, single choice, multiple choice, number and Yes/No.  
	●	Optional follow-up questions, expressions, vocabulary, instructions and images.  
	●	Respondent count and assignment: automatic, manual or free selection.  
	●	Individual, pair and small-group survey structures.  
	●	Oral, written or mixed response collection.  
	●	Separate response ownership: who asks, who answers and who records.  
	●	Respondent-first or question-first progression.  
	●	Final outputs such as collected responses, comparison, written summary, presentation or custom output.  
	●	Aggregated results for supported structured response types.  
  
Do not show learners a giant respondent-by-question matrix. Present one respondent or one question at a time according to the configured progression.  
  
**9.3 Information Gap**  
  
The editor must support:  
  
	●	A shared task and workspace type: missing-information table, schedule, form/profile, map/directions, picture comparison, sequence/story reconstruction, clue-based problem solving or custom workspace.  
	●	Two or more roles with private information, instructions, information to communicate and information to discover.  
	●	A common objective and separate teacher-only answer key.  
	●	Explicit visibility: shared, private to role or teacher-only.  
	●	Source mapping for every required missing field.  
	●	Solvability validation so the task genuinely requires information exchange.  
	●	Information cards, images, tables, mixed information and optional face-down card-stack reveal.  
	●	Shared or individual workspace, edit permissions, confirmation rules and conflict handling.  
	●	Automatic checking for supported structured inputs and teacher review for open-ended answers.  
	●	Group completion and optional individual summary or output.  
  
Every role must contribute useful information. A learner must not be able to complete the shared task independently using only their own information.  
  
**9.4 Role-play**  
  
The editor must support:  
  
	●	Scenario, setting, background, starting situation and optional central problem.  
	●	Shared scenario objective.  
	●	Two or more roles, with role-specific character background, motivation, private information, objectives and constraints.  
	●	Information to reveal and information to discover, where relevant.  
	●	Role relationships and optional authority/dependency rules.  
	●	Optional observer role with an observation checklist.  
	●	Useful expressions, vocabulary, sentence starters and hints by role.  
	●	Single-scene or multi-stage role-play.  
	●	Optional teacher-revealed scenario events.  
	●	One round, swapped roles, new partner or scenario variations.  
	●	Optional preparation time and private notes.  
	●	Individual objectives and shared outcomes.  
	●	Optional output: no submission, outcome summary, group decision, reflection, teacher observation or custom output.  
	●	Optional teacher-created assessment rubric; no automatic speaking assessment by default.  
  
Role-play must support improvisation. Do not require an exact dialogue or automatically declare success when the timer ends.  
  
**9.5 Find Someone Who**  
  
The editor must support:  
  
	●	Discovery missions with statements, suggested questions and matching conditions.  
	●	Up to 30 missions as specified in the detailed manual.  
	●	One or more matches required per mission.  
	●	Reuse rules: reuse allowed, different person per mission or limited reuse.  
	●	Participant pool: entire class, assigned group, teacher-selected or custom pool.  
	●	Exclude-self rule.  
	●	Respondent participation: searching, answering or both.  
	●	Optional follow-up questions and recording requirements.  
	●	Confirmation methods: learner record, respondent confirmation or teacher confirmation.  
	●	Fixed or random mission order.  
	●	Skip, unavailable, pending, rejected and incomplete states.  
	●	Final discovery summary, class report, oral presentation, reflection or custom output.  
	●	Optional mission-based points, valid-match points and unique-person bonus.  
  
A mission is complete only when its required valid matches, required follow-ups and configured confirmation are satisfied.  
  
**9.6 Opinion Exchange**  
  
Purpose: compare positions and support opinions without requiring a winner.  
  
Authoring fields:  
  
	●	Topic or statement.  
	●	Opening question.  
	●	Optional supporting prompts.  
	●	Optional opposing perspectives.  
	●	Required contribution: position, reason/example, peer response or question.  
	●	Optional final personal or group position.  
  
Participation: individual preparation, pairs, small groups or whole class. Completion may require a personal position, reason/example, peer response or short comparison. Opinions are never marked right or wrong.  
  
**9.7 Open Discussion**  
  
Purpose: explore a topic through opening questions, prompts and follow-ups without requiring a winner or consensus.  
  
Authoring fields:  
  
	●	Topic.  
	●	Opening question.  
	●	Optional prompt sequence and follow-up questions.  
	●	Optional teacher-provided stimulus.  
	●	Language support.  
	●	Optional roles such as facilitator, note-taker or reporter.  
	●	Optional final summary/reflection prompt.  
  
Interaction may be whole class, pairs, groups, prompt carousel, teacher-led or learner-led. Agreement is not required unless voting is explicitly enabled.  
  
**9.8 Debate**  
  
Purpose: defend a position, support claims, respond to counterarguments and optionally reach a final position.  
  
Authoring fields:  
  
	●	Motion and context.  
	●	Side structure: For/Against, multiple positions or open.  
	●	Teams/participants per side.  
	●	Side assignment: manual, random or learner choice.  
	●	Optional speaker roles.  
	●	Preparation prompts.  
	●	Argument/rebuttal structure.  
	●	Audience question/reflection.  
	●	Language support.  
  
For/Against is the default for a formal debate. Make clear that an assigned side is a debate role, not necessarily the learner’s personal belief.  
  
Optional stages: preparation, opening positions, arguments, questions/challenges, rebuttals, closing statements and audience vote/reflection. Teacher can disable stages.  
  
Evaluation options: teacher rubric, audience preference vote, peer feedback or no winner. Audience vote measures preference/persuasion, not objective truth. Rubrics assess observable criteria such as clarity, relevance, reasons/examples and response to counterarguments. No automatic speech grading.  
  
**9.9 Advice Challenge**  
  
Purpose: examine a problem, propose advice, evaluate suggestions and select the most useful advice.  
  
Authoring fields:  
  
	●	Problem title and description.  
	●	Optional character/context/constraints.  
	●	Language support for advice and consequences.  
	●	Follow-up questions.  
	●	Contribution type.  
	●	Selection method: problem owner, group agreement, vote or teacher.  
	●	Optional evaluation criteria.  
  
Flow: read problem → private preparation → submit/share advice → review suggestions → select/rank advice → explain selection.  
  
Support multiple problems assigned identically, differently, randomly or by rotation. Peer selection is not an objective answer key.  
  
**9.10 Prediction Challenge**  
  
Purpose: make predictions, explain reasoning and compare with an outcome when available.  
  
Authoring fields:  
  
	●	Question/scenario and optional stimulus.  
	●	Response type: open response, options, ranking, estimate or confidence.  
	●	Reasoning prompt.  
	●	Optional confidence scale.  
	●	Optional outcome content.  
	●	Reflection and language support.  
  
Outcome modes: prediction only; prediction plus teacher-provided reveal; prediction plus later follow-up. Never fabricate an outcome or mark a prediction wrong before the outcome is known.  
  
Store prediction, reasoning, confidence and outcome status. Statuses distinguish submitted, outcome pending, revealed, matched, not matched and indeterminate.  
  
**9.11 Collaborative Decision**  
  
Purpose: compare options, negotiate and reach a shared decision or explicitly record no agreement.  
  
Authoring fields:  
  
	●	Scenario and decision question.  
	●	At least two options with descriptions/details.  
	●	Optional images.  
	●	Constraints/criteria.  
	●	Language support.  
	●	Required output.  
	●	Decision rule and justification requirement.  
  
Decision rules:  
  
	●	Consensus: agreement recorded; allow no-consensus outcome or teacher-defined next step.  
	●	Majority vote: record votes and define tie handling.  
	●	Ranked choice: define aggregation method before launch.  
	●	Assigned decision-maker: decide after hearing group input.  
	●	Teacher-defined: specify the rule.  
  
Never label majority vote as consensus. Ties must follow an explicit rule: revote, discuss again, tied result or no decision. Completion requires the configured decision output and justification if required. No consensus may be a valid completed outcome.  
  
  
  
**10. Progression and timer defaults**  
  
**10.1 Progression**  
  
**Student-paced is the default progression for Exchange & Interview. Teacher-controlled progression is available where the format supports it.**  
  
|Format                |Default progression         |Teacher-controlled option                  |  
|----------------------|----------------------------|-------------------------------------------|  
|Interview             |Student-paced               |Yes, for stages or partner rounds          |  
|Questionnaire         |Student-paced               |Yes, for question or respondent progression|  
|Information Gap       |Student-paced               |Yes, for activity stages                   |  
|Role-play             |Student-paced               |Yes, for scene stages and start/end control|  
|Find Someone Who      |Student-paced               |Yes, for missions or rounds                |  
|Opinion Exchange      |Student-paced               |Yes, for prompt/stage release              |  
|Open Discussion       |Student-paced               |Yes, for prompt/stage release              |  
|Debate                |Student-paced within a stage|Yes, for formal stage advancement          |  
|Advice Challenge      |Student-paced               |Yes, for contribution and selection stages |  
|Prediction Challenge  |Student-paced               |Yes, for submission lock and outcome reveal|  
|Collaborative Decision|Student-paced               |Yes, for voting and decision stages        |  
  
**10.2 Suggested editable timer defaults**  
  
Timer defaults are suggestions, not mandatory fixed values. The teacher may disable or change them.  
  
|Format                |Suggested default|Scope                                                        |  
|----------------------|----------------:|-------------------------------------------------------------|  
|Interview             |5 minutes        |Whole interview or partner round; not per question by default|  
|Questionnaire         |No timer         |Whole questionnaire or respondent round                      |  
|Information Gap       |5 minutes        |Whole activity or configured stage                           |  
|Role-play             |5 minutes        |Whole role-play, round or stage                              |  
|Find Someone Who      |5 minutes        |Whole activity or round; not each mission by default         |  
|Opinion Exchange      |5 minutes        |Whole activity or configured stage                           |  
|Open Discussion       |8 minutes        |Whole activity or configured stage                           |  
|Debate                |10 minutes       |Whole activity or configured stage                           |  
|Advice Challenge      |5 minutes        |Whole activity or configured stage                           |  
|Prediction Challenge  |5 minutes        |Whole activity or configured stage                           |  
|Collaborative Decision|8 minutes        |Whole activity or configured stage                           |  
  
**10.3 Pause, resume and extension**  
  
Where a timer exists, the teacher may pause, resume or extend it. Timer state must be authoritative and synchronized across connected clients. On expiry, preserve work and mark unfinished items accurately. Do not fabricate completion.  
  
  
  
**11. Learner progress and lifecycle states**  
  
Track progress at the correct level. Do not reduce all formats to a generic question counter.  
  
|Format                |Required progress dimensions                                                                                            |  
|----------------------|------------------------------------------------------------------------------------------------------------------------|  
|Answer & Check        |Question, response, attempt count, correctness/review state, feedback state, points                                     |  
|Interview             |Direction/round, partner, question set, current question, required questions, notes/profile submission                  |  
|Questionnaire         |Respondent round, current question, saved response, respondent completion, final output                                 |  
|Information Gap       |Role, revealed personal information, task stage, shared workspace fields, group completion, submission                  |  
|Role-play             |Role, preparation state, current scene/stage, revealed events, role objectives, shared outcome, reflection/submission   |  
|Find Someone Who      |Current mission, required and recorded matches, follow-up answers, confirmation status, mission completion, final output|  
|Opinion Exchange      |Prompt, individual position, reason/example, peer response, summary state                                               |  
|Open Discussion       |Prompt/stage, contribution, notes or group summary, completion                                                          |  
|Debate                |Side/role, stage, argument/rebuttal contribution, vote/reflection state                                                 |  
|Advice Challenge      |Problem, preparation, advice contributions, selection and justification                                                 |  
|Prediction Challenge  |Prediction, reasoning, confidence, outcome status, reflection                                                           |  
|Collaborative Decision|Options, contributions, votes/rankings, decision/no-consensus outcome, justification                                    |  
  
Shared lifecycle states, used only where relevant:  
  
	●	Draft.  
	●	Ready.  
	●	Waiting to start.  
	●	Preparing.  
	●	In progress.  
	●	Paused.  
	●	Waiting for partner or group.  
	●	Waiting for confirmation or teacher review.  
	●	Ready to submit.  
	●	Submitted.  
	●	Completed.  
	●	Time expired.  
	●	Incomplete.  
  
A learner clicking “Answer received”, marking an objective or entering a discovery is a self-reported action unless a real confirmation mechanism or teacher review has been configured. Progress is not proof of speech.  
  
  
  
**12. Submission, review and feedback**  
  
Each format controls whether submission is required. Oral-only activities must be possible without forcing unnecessary typing.  
  
Where submission is enabled:  
  
	●	Show a review step before final submission.  
	●	Highlight missing required content.  
	●	Allow corrections before submission if the format permits them.  
	●	Save a durable submission record.  
	●	Show submitted, awaiting review, changes requested or reviewed status as appropriate.  
	●	Display teacher feedback to the correct learner or group.  
  
Structured fields may be checked automatically only when the format defines an answer key or deterministic validation rule. Open-ended language quality must be reviewed by the teacher unless a separately approved assessment service is implemented.  
  
  
  
**13. Scoring and competition rules**  
  
Scoring is optional. Do not turn every communication activity into a speed competition.  
  
|Format                |Permitted scoring basis                                                     |Default competitive behaviour              |  
|----------------------|----------------------------------------------------------------------------|-------------------------------------------|  
|Answer & Check        |Correct answers, configured partial credit, optional speed bonus, completion|Competition mode may be enabled            |  
|Interview             |Completion, teacher-awarded points                                          |No leaderboard by default                  |  
|Questionnaire         |Completed respondents/survey, teacher-awarded points                        |No leaderboard by default                  |  
|Information Gap       |Group completion, milestones, teacher-awarded points                        |No speed reward by default                 |  
|Role-play             |Completion, role objectives, teacher-awarded points                         |No automatic speaking score                |  
|Find Someone Who      |Completed missions, valid matches, optional unique-person bonus             |No speed competition by default            |  
|Opinion Exchange      |Participation/completion, teacher rubric                                    |No correctness ranking                     |  
|Open Discussion       |Participation/completion, teacher rubric                                    |No correctness ranking                     |  
|Debate                |Teacher rubric, optional audience preference vote                           |Vote is not objective truth                |  
|Advice Challenge      |Completion, teacher/peer selection if configured                            |Peer selection is not objective correctness|  
|Prediction Challenge  |Completion and later comparison when an outcome exists                      |Do not score before outcome is known       |  
|Collaborative Decision|Group completion, contribution, teacher rubric                              |Majority is not consensus                  |  
  
Rules:  
  
	●	Points must be based on valid recorded actions or teacher decisions.  
	●	Do not award points for pending, rejected or incomplete work.  
	●	Prevent duplicate awards on refresh, reconnection or repeated submission.  
	●	For group points, state whether points go to the group, every member or individually.  
	●	Do not infer equal contribution merely from group membership.  
	●	No default speed scoring for discussion and communication formats.  
  
  
  
**14. Teacher live-class controls**  
  
The teacher live view must adapt to the selected activity format.  
  
Common controls, where applicable:  
  
	●	Start, pause, resume, extend and end.  
	●	View participants, groups, roles and progress.  
	●	Inspect authorized work and private role content.  
	●	Reassign a participant or role.  
	●	Review submissions.  
	●	Mark completion or request correction.  
	●	Provide feedback and award points.  
	●	Reveal results, answers or aggregate data when configured.  
  
Format-specific controls:  
  
	●	Answer & Check: next question, reveal answer, pause timer, close submissions, show leaderboard/results.  
	●	Interview: advance round/stage, inspect partner rounds, review notes/profile.  
	●	Questionnaire: reassign respondents, inspect collected responses, reveal aggregate results.  
	●	Information Gap: inspect role cards and shared workspace, correct fields, reveal answer key.  
	●	Role-play: advance stages, reveal scenario events, swap roles, review objectives and outcomes.  
	●	Find Someone Who: inspect matches, resolve pending/rejected confirmations, mark unavailable, review mission results.  
	●	Opinion Exchange: reveal prompt, advance prompt, collect summaries.  
	●	Open Discussion: advance prompt/stage, collect summaries.  
	●	Debate: advance stage, manage sides/roles, open/close audience vote, reveal vote.  
	●	Advice Challenge: reveal problem, open/close advice, open selection, reveal selected advice.  
	●	Prediction Challenge: open predictions, lock submissions, reveal distribution/outcome.  
	●	Collaborative Decision: reveal options, open/close vote, show results, record decision/no consensus.  
  
Do not create fake audio monitoring or a false indicator that learners are speaking.  
  
  
  
**15. External classroom and audio/video boundary**  
  
Class Contest is the activity platform. The teacher uses BigBlueButton, Google Meet or another external meeting provider for live classroom audio/video.  
  
Class Contest must not implement its own audio/video classroom, WebRTC transport, LiveKit media infrastructure, microphone streaming or meeting-room audio recording as part of this activity specification.  
  
The session may store:  
  
	●	External meeting provider label.  
	●	External meeting URL.  
	●	Optional teacher-facing note.  
  
The teacher and learners can open the external meeting separately. A Class Contest join code grants access to the Class Contest session only; it does not automatically grant access to the external meeting unless a later explicit integration is designed.  
  
For pair/group activities, Class Contest assigns groups and provides instructions. In the first implementation, the teacher manages external breakout rooms separately. Do not claim that Class Contest automatically creates or controls external breakout rooms.  
  
Oral responses may be discussed in the external meeting. Class Contest may store learner-entered notes, self-reported completion or teacher feedback. It must not claim to have heard, transcribed or assessed the conversation.  
  
  
  
**16. Privacy and authorization**  
  
Privacy is a functional requirement.  
  
	●	Shared content is visible to authorized members of the group/session.  
	●	Private role information is visible only to the assigned learner(s) and teacher.  
	●	Teacher-only answer keys and evaluation notes are never sent to learner clients before reveal.  
	●	A learner cannot change another learner’s response, role, points or completion state.  
	●	A learner cannot submit as another participant.  
	●	Group workspace permissions must be explicit.  
	●	Enforce authorization on the server/database, not only by hiding UI elements.  
	●	Do not expose private information in client payloads and rely on CSS to hide it.  
  
  
  
**17. Persistence, synchronization and recovery**  
  
The production application must persist activity templates, live sessions, participants, assignments, progress, responses, submissions, feedback and scores in the backend.  
  
	●	Saved templates and live session snapshots are separate.  
	●	Editing a template must not unexpectedly alter an active session.  
	●	Live events such as activity start, question change, submissions, timer changes, reveal and completion must synchronize across teacher and learner clients.  
	●	Reconnection must restore the learner’s authorized current state and saved work.  
	●	Duplicate submissions and score awards must be prevented.  
	●	Use server-authoritative timing and scoring for competitive modes.  
	●	Do not use browser local storage as the source of truth for shared class state. It may store local preferences only.  
  
  
  
**18. Preview and validation**  
  
**18.1 Family and format validation**  
  
	●	Every activity belongs to exactly one of the two families.  
	●	Every activity has exactly one supported format identifier.  
	●	The Activity Library displays only the two top-level families.  
	●	Discuss & Decide formats appear inside Exchange & Interview.  
	●	No third top-level category is created.  
  
**18.2 Answer & Check validation**  
  
	●	Required prompt/content exists.  
	●	Question type has the correct required fields.  
	●	Correct answer configuration is valid.  
	●	Multiple Select has at least one correct option.  
	●	Short Answer and Sentence Completion have accepted answers or are explicitly teacher-reviewed.  
	●	Timer, attempts, scoring and feedback settings are internally consistent.  
  
**18.3 Exchange & Interview validation**  
  
	●	Required topic, task, prompt or scenario exists.  
	●	Role structures are valid for the selected format.  
	●	Every required private information field has a valid role/source mapping.  
	●	Grouping and participant assignment are valid.  
	●	Completion criteria are defined.  
	●	Decision rules and tie handling are defined when relevant.  
	●	Visibility and privacy settings are valid.  
	●	Timer and progression settings are consistent.  
  
Drafts may be incomplete. Ready validation errors must appear beside the relevant field and explain how to fix them.  
  
**18.4 Preview requirements**  
  
Preview the correct learner flow for each format, including:  
  
	●	Introduction and instructions.  
	●	Question or prompt screen.  
	●	Role-specific screen where relevant.  
	●	Private and shared content visibility.  
	●	Progress and timer states.  
	●	Submission, feedback and completion.  
	●	Results and leaderboard only where enabled.  
  
For role-based formats, preview each role separately. Preview data must never be mixed with real session submissions.  
  
  
  
**19. Acceptance tests**  
  
**19.1 Product hierarchy**  
  
	1.	The teacher dashboard and Activity Library show exactly two main activity families: Answer & Check and Exchange & Interview.  
	2.	Selecting Answer & Check reveals its five question formats.  
	3.	Selecting Exchange & Interview reveals the five exchange/interview formats and six Discuss & Decide formats.  
	4.	Discuss & Decide does not appear as a third top-level family.  
	5.	Match & Build and Describe & Guess are not added as extra top-level categories.  
  
**19.2 Answer & Check**  
  
	6.	Create, edit, duplicate and delete activities with all five question types.  
	7.	Validate one correct answer for Multiple Choice and one or more for Multiple Select.  
	8.	Validate True/False configuration.  
	9.	Short Answer supports accepted answers or teacher review.  
	10.	Sentence Completion supports multiple blanks with stable answer mapping.  
	11.	Attempts, feedback timing, timers, points and question order behave as configured.  
	12.	Speed bonuses are unavailable for teacher-reviewed open-ended responses.  
	13.	Refresh/reconnect does not duplicate submissions or points.  
  
**19.3 Exchange & Interview**  
  
	14.	Create, edit, duplicate and validate each of the eleven formats.  
	15.	Automatic/manual grouping and odd class sizes are handled without unassigned learners.  
	16.	Role-specific private information is visible only to authorized learners and the teacher.  
	17.	Interview question sets and reciprocal directions are tracked independently.  
	18.	Questionnaire repeats the same core question set across respondents.  
	19.	Information Gap cannot be solved using only one role’s private information.  
	20.	Role-play supports improvisation and does not require a fixed dialogue.  
	21.	Find Someone Who validates matches and confirmation requirements.  
	22.	Discussion formats do not force objective answer keys.  
	23.	Debate sides are not represented as personal beliefs.  
	24.	Prediction outcomes are not fabricated or judged before reveal.  
	25.	Collaborative Decision distinguishes consensus, majority vote and no-consensus outcomes.  
  
**19.4 Live class and infrastructure**  
  
	26.	Teacher and learners see synchronized live state on separate devices.  
	27.	Timer pause, resume and extension synchronize correctly.  
	28.	Reconnection restores authorized progress and work.  
	29.	No learner can access another learner’s private role information or alter their score.  
	30.	Class Contest does not claim to create external breakout rooms or monitor external meeting audio.  
	31.	Learner screens work on common mobile screen sizes and teacher screens work on desktop.  
  
  
  
**20. Implementation hierarchy and authority**  
  
This document is the master specification for the **two-family product hierarchy and shared activity configuration rules.**  
  
Use the detailed manuals as format-level specifications:  
  
	●	Class Contest Exchange & Interview.md for Information Gap and its detailed authoring, privacy, workspace and learner behaviour.  
	●	Interview .md for Interview-specific authoring and learner behaviour.  
	●	Questionaire.md for Questionnaire-specific authoring and learner behaviour.  
	●	Information gap.md for Information Gap-specific authoring and learner behaviour.  
	●	Role play .md for Role-play-specific authoring and learner behaviour.  
	●	Find someone who.md for Find Someone Who-specific authoring and learner behaviour.  
	●	Class Contest - Discuss and Decide - Activity Configuration Settings and Logic.md for the six Discuss & Decide formats.  
	●	Class Contest - Learner Mobile Experience Visual Identity and Gamification.md for shared learner visual design and gamification behaviour.  
	●	The existing class-contest.html prototype for current Answer & Check interaction patterns and its five supported question types.  
  
If a detailed format manual defines a format-specific field, special rule or exceptional behaviour, preserve it within that format. If a detailed manual appears to suggest a separate top-level family, apply the two-family hierarchy in this master document: the six Discuss & Decide formats belong inside Exchange & Interview.  
  
Do not silently invent missing rules. If a required implementation decision is not defined by the master or detailed format manuals, keep the simplest safe behaviour, make the setting explicit where practical, and flag the unresolved decision for the product owner.  
  
## The implementation must preserve the two-family navigation, format-specific authoring, learner experience, privacy, real-time session behaviour and external-meeting boundary defined here.  
