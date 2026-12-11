import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireSupabase } from '../lib/supabase';
const KEY = 'sslr.language';
export async function loadLanguage() { return (await AsyncStorage.getItem(KEY)) || 'en'; }
export async function setLanguage(language) {
  await AsyncStorage.setItem(KEY, language);
  try {
    const { data: { user } } = await requireSupabase().auth.getUser();
    if (user) await requireSupabase().from('profiles').update({ preferred_language: language }).eq('id', user.id);
  } catch (_) { /* local preference remains available when backend is not configured */ }
}
export async function resetLanguage() {
  await AsyncStorage.setItem(KEY, 'en');
  try {
    const { data: { user } } = await requireSupabase().auth.getUser();
    if (user) await requireSupabase().from('profiles').update({ preferred_language: 'en' }).eq('id', user.id);
  } catch (_) { /* English remains the local default */ }
}
