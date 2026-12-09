import { formatCnic, maskCnic, normalizeCnic } from './cnic.util';

describe('CNIC utilities', () => {
  it('normalizes a valid dashed or un-dashed CNIC', () => {
    expect(normalizeCnic('35202-1234567-1')).toBe('3520212345671');
    expect(normalizeCnic('3520212345671')).toBe('3520212345671');
  });

  it('rejects partial and malformed CNIC values', () => {
    expect(normalizeCnic('12345')).toBeNull();
    expect(normalizeCnic('')).toBeNull();
    expect(normalizeCnic(null)).toBeNull();
  });

  it('masks and formats only valid CNIC values', () => {
    expect(maskCnic('35202-1234567-1')).toBe('*****-*******-1');
    expect(formatCnic('3520212345671')).toBe('35202-1234567-1');
    expect(maskCnic('123')).toBeNull();
  });
});
