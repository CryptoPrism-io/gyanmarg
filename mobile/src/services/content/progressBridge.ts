// Completion bridge between the content reader (owned by Opencode) and the
// progress/XP stores (owned by Antigravity in mobile/src/services/sync/).
//
// The reader never imports store internals directly. Antigravity registers a
// handler once its store is ready; until then completion is a safe no-op so the
// reader still works.

export interface LessonCompletionPayload {
  lessonId: string;
  moduleId: string;
  levelId: string;
  lessonTitle: string;
  xpEarned: number;
  completedAt: string;
}

export type LessonCompletionHandler = (
  payload: LessonCompletionPayload,
) => void | Promise<void>;

let completionHandler: LessonCompletionHandler | null = null;

export function registerLessonCompletionHandler(
  handler: LessonCompletionHandler | null,
): void {
  completionHandler = handler;
}

export async function notifyLessonCompleted(
  payload: LessonCompletionPayload,
): Promise<void> {
  if (!completionHandler) return;
  try {
    await completionHandler(payload);
  } catch (error) {
    console.warn('[content] lesson completion handler failed', error);
  }
}
