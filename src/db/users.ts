import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

const ADMIN_EMAILS = new Set(['samehelsayed974@gmail.com']);

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
) {
  const isDefaultAdmin = ADMIN_EMAILS.has(email.toLowerCase());
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      const nextRole = isDefaultAdmin ? 'admin' : current.role;
      const nextName = current.displayName || displayName || email.split('@')[0];
      if (current.role !== nextRole || current.displayName !== nextName || current.email !== email) {
        const updated = await db
          .update(users)
          .set({
            email,
            displayName: nextName,
            role: nextRole,
          })
          .where(eq(users.uid, uid))
          .returning();
        return updated[0];
      }
      return current;
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || email.split('@')[0],
        role: isDefaultAdmin ? 'admin' : 'student',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user profile.', { cause: error });
  }
}

export async function updateUserProfile(
  uid: string,
  data: { displayName?: string; phone?: string }
) {
  try {
    const updated = await db
      .update(users)
      .set({
        ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
      })
      .where(eq(users.uid, uid))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database user profile update failed:', error);
    throw new Error('Failed to update user profile.', { cause: error });
  }
}
