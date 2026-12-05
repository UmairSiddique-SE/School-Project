import { validateSync } from 'class-validator';
import { LoginOtpDto } from './auth.dto';

describe('LoginOtpDto', () => {
  it('accepts exactly six numeric digits', () => {
    const dto = Object.assign(new LoginOtpDto(), {
      challengeId: 'challenge-1',
      otp: '123456',
    });

    expect(validateSync(dto)).toHaveLength(0);
  });

  it.each(['12345', '1234567', '12a456', 'abcdef'])(
    'rejects invalid OTP value %s',
    (otp) => {
      const dto = Object.assign(new LoginOtpDto(), {
        challengeId: 'challenge-1',
        otp,
      });

      expect(validateSync(dto).some((error) => error.property === 'otp')).toBe(true);
    },
  );
});
