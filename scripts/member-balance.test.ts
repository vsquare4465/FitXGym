import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memberOutstandingBalance, paymentMembership, reconciledMemberships } from '../server/lib/memberBalance.ts';
const membership = { id: 'ms-1', memberId: 'member-1', amount: 1799, paidAmount: 1200 };
const unpaid = { memberId: 'member-1', membershipId: 'ms-1', status: 'Pending', amount: 0, expectedAmount: 1799 };
test('old unpaid record cannot override a later partial payment', () => {
  assert.equal(memberOutstandingBalance([membership], [unpaid], 'member-1'), 599);
});
test('multiple pending snapshots of one membership do not duplicate debt', () => {
  assert.equal(memberOutstandingBalance([membership], [unpaid, { ...unpaid, amount: 500 }], 'member-1'), 599);
});
test('fully paid and overpaid memberships have no remaining debt', () => {
  for (const paidAmount of [1799, 2000]) assert.equal(memberOutstandingBalance([{ ...membership, paidAmount }], [unpaid], 'member-1'), 0);
});
test('other membership debt and standalone pending charges remain visible', () => {
  assert.equal(memberOutstandingBalance([membership, { ...membership, id: 'ms-2', amount: 1000, paidAmount: 700 }], [unpaid, { ...unpaid, membershipId: null, amount: 100, expectedAmount: 150 }], 'member-1'), 949);
  assert.equal(memberOutstandingBalance([membership], [unpaid], 'other-member'), 0);
});
test('failed standalone records and settled expected amounts add no debt', () => {
  assert.equal(memberOutstandingBalance([], [{ ...unpaid, membershipId: null, status: 'Failed' }, { ...unpaid, membershipId: null, amount: 1799 }], 'member-1'), 0);
});

test('unlinked membership receipts reduce the matching period without duplicating stored payments', () => {
  const period = { ...membership, startDate: '2026-01-01', endDate: '2026-01-31' };
  const receipt = { memberId: 'member-1', status: 'Completed', amount: 1200, category: 'Partial Payment', date: '2026-01-15' };
  assert.equal(memberOutstandingBalance([period], [receipt, { ...unpaid, membershipId: null, category: 'New Membership', date: '2026-01-01' }], 'member-1'), 599);
  assert.equal(reconciledMemberships([{ ...period, paidAmount: 1200 }], [receipt])[0].paidAmount, 1200);
  assert.equal(memberOutstandingBalance([{ ...period, paidAmount: 0 }], [receipt], 'member-1'), 599);
});

test('unrelated, failed, and out-of-period receipts do not reduce a membership', () => {
  const period = { ...membership, startDate: '2026-01-01', endDate: '2026-01-31' };
  const receipt = { memberId: 'member-1', status: 'Completed', amount: 500, category: 'Product Sales', date: '2026-01-15' };
  assert.equal(paymentMembership(receipt, [period]), undefined);
  assert.equal(paymentMembership({ ...receipt, category: 'Partial Payment', date: '2026-02-01' }, [period]), undefined);
  assert.equal(memberOutstandingBalance([period], [{ ...receipt, category: 'Partial Payment', status: 'Failed' }], 'member-1'), 599);
});
