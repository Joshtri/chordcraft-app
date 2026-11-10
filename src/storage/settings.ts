import { db, DEFAULT_SETTINGS, type Settings } from './db';

export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<void> {
  const changed = await db.settings.update('app', patch);
  if (!changed) await db.settings.put({ ...DEFAULT_SETTINGS, ...patch, id: 'app' });
}
