import type { Settings } from './types';

/** Expand only the explicitly supported public editorial placeholders. */
export function expandTokens<T>(value: T, settings: Settings): T {
  if (typeof value === 'string') {
    const substitutions: Record<string,string> = {
      email: settings.contactEmail || '', location: settings.location || '',
      bookingStatus: settings.bookingStatus || '', instagramUrl: settings.instagramUrl || '', linkedinUrl: settings.linkedinUrl || '',
    };
    return value.replace(/\{\{(email|location|bookingStatus|instagramUrl|linkedinUrl)\}\}/g, (_match,key:string) => substitutions[key]) as T;
  }
  if (Array.isArray(value)) return value.map(item => expandTokens(item,settings)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key,item]) => [key,expandTokens(item,settings)])) as T;
  return value;
}
