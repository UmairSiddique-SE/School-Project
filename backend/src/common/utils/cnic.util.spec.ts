/// <reference types="jest" />
import { maskCnic, normalizeCnic } from './cnic.util';

describe('cnic.util', () => {
  it('normalizes formatted CNIC to 13 digits', () => {
    expect(normalizeCnic('35202-1234567-1')).toBe('3520212345671');
    expect(normalizeCnic(' 35202 1234567 1 ')).toBe('3520212345671');
    expect(normalizeCnic('')).toBeNull();
    expect(normalizeCnic(null)).toBeNull();
  });

  it('masks 13-digit CNIC safely', () => {
    expect(maskCnic('35202-1234567-1')).toBe('*****-*******-1');
    expect(maskCnic('3520212345679')).toBe('*****-*******-9');
    expect(maskCnic(null)).toBeNull();
  });
});
