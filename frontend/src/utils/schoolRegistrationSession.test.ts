import { describe, expect, it } from 'vitest';
import {
  parsePendingSchoolRegistration,
  serializePendingSchoolRegistration,
} from './schoolRegistrationSession';

describe('school registration session', () => {
  it('restores a valid pending OTP session without password fields', () => {
    const raw = JSON.stringify({
      verificationUserId: 'pending-user-123',
      form: { schoolName: 'Green Valley', adminEmail: 'owner@example.com', adminPassword: 'secret123' },
    });

    expect(parsePendingSchoolRegistration(raw)).toEqual({
      verificationUserId: 'pending-user-123',
      planKey: 'PROFESSIONAL',
      form: { schoolName: 'Green Valley', adminEmail: 'owner@example.com' },
    });
  });

  it('never serializes an administrator password', () => {
    const raw = serializePendingSchoolRegistration('pending-user-123', {
      schoolName: 'Green Valley',
      adminPassword: 'secret123',
    });

    expect(raw).not.toContain('secret123');
    expect(JSON.parse(raw).form).toEqual({ schoolName: 'Green Valley' });
  });

  it('rejects malformed or incomplete pending sessions', () => {
    expect(parsePendingSchoolRegistration('{broken')).toBeNull();
    expect(parsePendingSchoolRegistration(JSON.stringify({ form: {} }))).toBeNull();
    expect(parsePendingSchoolRegistration(null)).toBeNull();
  });
});
