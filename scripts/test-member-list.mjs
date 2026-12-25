// Local integration test. Never points at production.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const base = 'http://127.0.0.1:8787/api';
const state = JSON.parse(fs.readFileSync('.wrangler/bootstrap-local.json', 'utf8'));
let token;
const created = [];
async function api(path, method = 'GET', body) {
  const response = await fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json();
  assert.equal(response.status, 200, method + ' ' + path + ': ' + JSON.stringify(result));
  return result;
}
try {
  token = (await api('/auth/login', 'POST', { email: state.email, password: state.password, loginType: 'admin' })).token;
  const plan = (await api('/plans')).find(p => p.price > 30);
  assert.ok(plan);
  const member = await api('/members', 'POST', { name: 'LOCAL balance regression', planId: plan.id, paidAmount: 10 });
  created.push(member.id);
  const payment = await api('/payments', 'POST', {
    memberId: member.id, amount: 20, category: 'Partial Payment', date: member.joinDate, status: 'Completed',
  });
  const profile = await api('/members/' + member.id + '/profile');
  assert.equal(payment.membershipId, profile.currentMembership.id);
  assert.equal(profile.pendingAmount, plan.price - 30);
  const list = await api('/members');
  assert.equal(list.find(m => m.id === member.id).pendingAmount, profile.pendingAmount);
  assert.equal(list.find(m => m.id === member.id).displayStatus, profile.displayStatus);
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].createdAt >= list[i].createdAt);
  const staff = await api('/members', 'POST', { name: 'LOCAL staff regression', membershipType: 'Staff', joinDate: '2020-01-01' });
  created.push(staff.id);
  const staffProfile = await api('/members/' + staff.id + '/profile');
  assert.equal(staffProfile.displayStatus, 'Active');
  assert.equal(staffProfile.pendingAmount, 0);
  assert.equal(staff.joinDate, '2020-01-01');
  console.log('PASS: creation ordering, payment linking, consistent balances, and staff without a plan.');
} finally {
  for (const id of created) await api('/members/' + id, 'DELETE');
}
