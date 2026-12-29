import { Navigate, Route, Routes } from 'react-router-dom';
import { configured } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { SetupScreen } from '../features/shared/SetupScreen';
import { LoginPage } from '../features/teacher/LoginPage';
import { TeacherHome } from '../features/teacher/TeacherHome';
import { QuizEditor } from '../features/teacher/QuizEditor';
import { InterviewEditor } from '../features/teacher/InterviewEditor';
import { RoleplayEditor } from '../features/teacher/RoleplayEditor';
import { MatchBuildEditor } from '../features/teacher/MatchBuildEditor';
import { ResultsPage } from '../features/teacher/ResultsPage';
import { LessonsPage } from '../features/lessons/LessonsPage';
import { LessonEditor } from '../features/lessons/LessonEditor';
import { LessonRun } from '../features/lessons/LessonRun';
import { InfogapEditor } from '../features/teacher/InfogapEditor';
import { FswEditor } from '../features/teacher/FswEditor';
import { QuestionnaireEditor } from '../features/teacher/QuestionnaireEditor';
import { BoardEditor } from '../features/teacher/BoardEditor';
import { TeacherLayout } from '../features/teacher/TeacherLayout';
import { LiveSession } from '../features/teacher/LiveSession';
import { JoinPage } from '../features/learner/JoinPage';
import { PlayPage } from '../features/learner/PlayPage';

export function App() {
  const { session, loading, isTeacher } = useAuth();
  if (!configured) return <SetupScreen />;
  if (loading) return <div className="center">Loading…</div>;
  const teacher = !!session && isTeacher;
  return (
    <Routes>
      <Route path="/" element={<Navigate to={teacher ? '/teacher' : new URLSearchParams(location.search).has('teacher') ? '/login' : '/join'} replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/join" element={<JoinPage />} />
      <Route path="/play/:sessionId" element={<PlayPage />} />
      <Route path="/teacher" element={teacher ? <TeacherLayout><TeacherHome /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/activity/:id" element={teacher ? <TeacherLayout><QuizEditor /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/lessons" element={teacher ? <TeacherLayout><LessonsPage /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/lessons/:id" element={teacher ? <TeacherLayout><LessonEditor /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/lessons/:id/run" element={teacher ? <TeacherLayout><LessonRun /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/mb/:format/:id" element={teacher ? <TeacherLayout><MatchBuildEditor /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/roleplay/:id" element={teacher ? <TeacherLayout><RoleplayEditor /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/infogap/:id" element={teacher ? <TeacherLayout><InfogapEditor /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/fsw/:id" element={teacher ? <TeacherLayout><FswEditor /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/questionnaire/:id" element={teacher ? <TeacherLayout><QuestionnaireEditor /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/interview/:id" element={teacher ? <TeacherLayout><InterviewEditor /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/board/:id" element={teacher ? <TeacherLayout><BoardEditor /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/results" element={teacher ? <TeacherLayout><ResultsPage /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="/teacher/session/:id" element={teacher ? <TeacherLayout><LiveSession /></TeacherLayout> : <Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
