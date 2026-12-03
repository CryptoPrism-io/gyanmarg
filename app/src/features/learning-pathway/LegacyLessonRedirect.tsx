import { Navigate, useParams } from 'react-router-dom';
import { pathwayIndex } from '@/data/pathway-index.generated';

// Old /lab/:mode/:moduleId/:lessonId and /preview/:moduleId/:lessonId links carry no level id.
export function LegacyLessonRedirect() {
  const { moduleId, lessonId } = useParams();
  const levels = moduleId ? pathwayIndex[moduleId] : undefined;
  if (!moduleId || !levels) return <Navigate to="/" replace />;
  const level = levels.find((l) => l.lessons.some((lesson) => lesson.id === lessonId));
  const target = level ? `/pathway/${moduleId}/${level.id}/${lessonId}` : `/pathway/${moduleId}`;
  return <Navigate to={target} replace />;
}
