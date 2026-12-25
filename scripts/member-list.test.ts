import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesMemberSearch, newestMembersFirst } from '../src/lib/memberList.ts';
import type { Member } from '../src/types.ts';

const member = { id: 'MEM-0001', name: 'Kailash', phone: '9876543210', aadhaar: '123456789012', address: 'Khurja' } as Member;

test('text searches only match the requested member', () => {
  assert.equal(matchesMemberSearch(member, '  KAILASH  '), true);
  assert.equal(matchesMemberSearch(member, 'Anil'), false);
  assert.equal(matchesMemberSearch(member, 'khurja'), true);
  assert.equal(matchesMemberSearch(member, 'MEM-0001'), true);
  assert.equal(matchesMemberSearch(member, 'no match'), false);
});

test('numeric searches match phone and Aadhaar without matching blank fields', () => {
  assert.equal(matchesMemberSearch(member, '98765 43210'), true);
  assert.equal(matchesMemberSearch(member, '34567890'), true);
  assert.equal(matchesMemberSearch({ ...member, aadhaar: '', phone: '' }, '123'), false);
  assert.equal(matchesMemberSearch(member, '---'), false);
});

test('newest created member comes first with a stable ID tie break', () => {
  const a = { ...member, createdAt: '2026-01-01T00:00:00Z' };
  const b = { ...member, id: 'MEM-0002', createdAt: '2026-02-01T00:00:00Z' };
  const c = { ...member, id: 'MEM-0010', createdAt: b.createdAt };
  assert.deepEqual([a, b, c].sort(newestMembersFirst).map(m => m.id), ['MEM-0010', 'MEM-0002', 'MEM-0001']);
});
