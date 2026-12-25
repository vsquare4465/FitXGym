interface BalanceMembership {
  id: string;
  memberId: string;
  amount: number;
  paidAmount: number;
  startDate?: string;
  endDate?: string;
}
interface BalancePayment {
  memberId: string;
  membershipId?: string | null;
  status: string;
  amount: number;
  expectedAmount?: number | null;
  category?: string;
  date?: string;
}

const membershipCategories = new Set([
  'Membership', 'Registration', 'New Membership', 'Renewal', 'Partial Payment', 'Advance Payment',
]);

/** Match old unlinked membership receipts only within a recorded membership period. */
export function paymentMembership<T extends BalanceMembership>(payment: BalancePayment, memberships: T[]): T | undefined {
  const candidates = memberships.filter(m => m.memberId === payment.memberId);
  if (payment.membershipId) return candidates.find(m => m.id === payment.membershipId);
  if (!membershipCategories.has(payment.category || '') || !payment.date) return undefined;
  return candidates.filter(m => m.startDate && m.endDate && m.startDate <= payment.date! && payment.date! <= m.endDate)
    .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || '') || b.id.localeCompare(a.id))[0];
}

/** Keep stored opening balances and count recorded receipts without counting them twice. */
export function reconciledMemberships<T extends BalanceMembership>(memberships: T[], payments: BalancePayment[]): T[] {
  const received = new Map<string, number>();
  for (const payment of payments) {
    if (payment.status === 'Failed' || payment.amount <= 0) continue;
    const membership = paymentMembership(payment, memberships);
    if (membership) received.set(membership.id, (received.get(membership.id) || 0) + payment.amount);
  }
  return memberships.map(m => ({ ...m, paidAmount: Math.max(m.paidAmount, received.get(m.id) || 0) }));
}

export function memberOutstandingBalance(
  memberships: BalanceMembership[], payments: BalancePayment[], memberId: string,
): number {
  const memberMemberships = memberships.filter(m => m.memberId === memberId);
  const memberPayments = payments.filter(p => p.memberId === memberId);
  const membershipDue = reconciledMemberships(memberMemberships, memberPayments)
    .reduce((sum, m) => sum + Math.max(0, m.amount - m.paidAmount), 0);
  const standaloneDue = memberPayments.filter(p => p.status === 'Pending' && !paymentMembership(p, memberMemberships))
    .reduce((sum, p) => sum + Math.max(0, p.expectedAmount != null ? p.expectedAmount - p.amount : p.amount), 0);
  return membershipDue + standaloneDue;
}
