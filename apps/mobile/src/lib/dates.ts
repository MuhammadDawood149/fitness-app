import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

// "Today" is the phone's local date as YYYY-MM-DD (D-12). Built from local date parts, never
// from toISOString(), which is in UTC and would be yesterday before 5 am in Pakistan.
export function localToday(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Today's date, also after the app was left open overnight and is opened again. */
export function useToday(): string {
  const [today, setToday] = useState(() => localToday());
  useEffect(() => {
    const listener = AppState.addEventListener('change', () => setToday(localToday()));
    return () => listener.remove();
  }, []);
  return today;
}
