import type { Member } from '../types';
import { digitsOnly } from './validation';

export function matchesMemberSearch(member: Member, search: string): boolean {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  if ([member.name, member.id, member.phone, member.whatsapp, member.address]
    .some(value => value?.toLowerCase().includes(query))) return true;
  const digits = /^[\d\s+-]+$/.test(query) ? digitsOnly(query) : '';
  return !!digits && [member.phone, member.whatsapp, member.aadhaar]
    .some(value => digitsOnly(value || '').includes(digits));
}

export function newestMembersFirst(a: Member, b: Member): number {
  const aTime = Date.parse(a.createdAt || '');
  const bTime = Date.parse(b.createdAt || '');
  const timeDiff = (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
  return timeDiff || b.id.localeCompare(a.id, undefined, { numeric: true });
}
