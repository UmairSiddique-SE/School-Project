import { describe, expect, it } from 'vitest';
import {
  isEmailLikeAddress,
  parsePendingSchoolRegistration,
  sanitizeRegistrationForm,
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

  it('strips autofilled email addresses from the school address field', () => {
    expect(isEmailLikeAddress('owner@gmail.com')).toBe(true);
    expect(isEmailLikeAddress('12 Main Boulevard, Gulberg')).toBe(false);

    const cleaned = sanitizeRegistrationForm({
      schoolName: 'Green Valley',
      address: 'owner@gmail.com',
      adminEmail: 'owner@gmail.com',
    });

    expect(cleaned).toEqual({
      schoolName: 'Green Valley',
      address: '',
      adminEmail: 'owner@gmail.com',
    });
  });

  it('rejects malformed or incomplete pending sessions', () => {
    expect(parsePendingSchoolRegistration('{broken')).toBeNull();
    expect(parsePendingSchoolRegistration(JSON.stringify({ form: {} }))).toBeNull();
    expect(parsePendingSchoolRegistration(null)).toBeNull();
  });
});
