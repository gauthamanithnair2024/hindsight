
import { format } from 'date-fns';

export const getUserTimezone = (): string => {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
};

export const getTimezoneAbbreviation = (timezone?: string): string => {
  const tz = timezone || getUserTimezone();
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en', {
    timeZone: tz,
    timeZoneName: 'short'
  });
  
  const parts = formatter.formatToParts(now);
  const timeZoneName = parts.find(part => part.type === 'timeZoneName');
  return timeZoneName?.value || 'Local Time';
};

export const convertUTCHourToLocalHour = (utcHour: number, timezone?: string): number => {
  const tz = timezone || getUserTimezone();
  
  // Create a date object for today at the given UTC hour
  const today = new Date();
  const utcDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), utcHour, 0, 0));
  
  // Format in the target timezone and extract the hour
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric',
    hour12: false
  });
  
  const localHour = parseInt(formatter.format(utcDate));
  return localHour;
};

export const formatHourWithTimezone = (hour: number, timezone?: string): string => {
  const tz = timezone || getUserTimezone();
  const tzAbbr = getTimezoneAbbreviation(tz);
  
  // Convert 24-hour format to 12-hour format for display
  const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  const ampm = hour < 12 ? 'AM' : 'PM';
  
  return `${hour12}:00 ${ampm} (${tzAbbr})`;
};
