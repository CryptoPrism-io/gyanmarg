import { useLayoutEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { analytics } from '@/lib/analytics';
import { STARTER, isReadable, lessonPath, locate, moduleById } from '@/lib/catalog';
import { firstName, parseInvite, setLanding, type Invite as InviteData } from '@/share/invite';
import { useProgress } from '@/state/progress';

/** The module that holds a lesson: the one the invite names, else any readable module (lesson ids are unique). */
function moduleOfLesson(lessonId: string, hint?: string): string | null {
  if (hint && isReadable(hint) && locate(hint, lessonId)) return hint;
  for (const id of moduleById.keys()) if (isReadable(id) && locate(id, lessonId)) return id;
  return null;
}

/** Where an invite opens: a cliffhanger's own lesson, else the starter lesson. A lesson that is gone falls back to the starter. */
function target(invite: InviteData | null): { moduleId: string; lessonId: string; invite: InviteData | null } | null {
  if (invite?.kind === 'quote' && invite.lessonId) {
    const moduleId = moduleOfLesson(invite.lessonId, invite.moduleId);
    if (moduleId) return { moduleId, lessonId: invite.lessonId, invite: { ...invite, moduleId } };
  }
  const rest = invite && { ...invite, lessonId: undefined };
  return locate(STARTER.moduleId, STARTER.lessonId) ? { ...STARTER, invite: rest } : null;
}

/** A reader with anything on record is returning: the banner then skips "Day 1 starts now". */
function isReturning(): boolean {
  const p = useProgress.getState();
  return p.completed.length > 0 || p.lastRead !== null || p.readingLog.sessions.length > 0;
}

/**
 * `/invite?k=…` (forwarded by a share page) and `/r/<name>` (the printed address): opens the lesson straight away,
 * with no sign-in or prompt in between, and leaves the banner for the reader to show.
 */
export function Invite() {
  const { search } = useLocation();
  const { name } = useParams();
  const navigate = useNavigate();

  useLayoutEffect(() => {
    const parsed = name !== undefined ? { kind: 'badge' as const, name: firstName(name), facts: {}, ref: 'address' } : parseInvite(search);
    const to = target(parsed);
    if (!to) {
      navigate('/', { replace: true });
      return;
    }
    if (to.invite) {
      setLanding({ invite: to.invite, moduleId: to.moduleId, lessonId: to.lessonId, returning: isReturning() });
      // Tracked before leaving this URL, so the first-touch ref is read from it.
      analytics.track('invite_opened', { kind: to.invite.kind });
    }
    navigate(lessonPath(to.moduleId, to.lessonId), { replace: true });
  }, [name, search, navigate]);

  return null;
}
