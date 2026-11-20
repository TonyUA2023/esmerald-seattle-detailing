import { adminHandler, json, parseBody } from '@/lib/server/http';
import { getSettings, saveSettings } from '@/lib/server/settings';
import { settingsSchema } from '@/lib/server/validation';

export const GET = adminHandler(async () => json({ settings: await getSettings() }));

export const PUT = adminHandler(async (request) => {
  const data = await parseBody(request, settingsSchema);
  await saveSettings(data);
  return json({ settings: await getSettings() });
});
