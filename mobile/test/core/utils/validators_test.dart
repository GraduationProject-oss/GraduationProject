import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/core/utils/validators.dart';

void main() {
  test('كل أشكال الرقم المصري بترجع نفس الرقم', () {
    for (final input in [
      '01000000001',
      '1000000001', // بعد +20 الثابتة
      '100 000 0001',
      '+201000000001',
      '00201000000001',
      '٠١٠٠٠٠٠٠٠٠١',
      '(010) 0000-0001',
    ]) {
      expect(Validators.normalizePhone(input), '+201000000001', reason: input);
    }
  });

  test('الرقم الدولي بيتقبل، والغلط بيترفض', () {
    expect(Validators.normalizePhone('+966 50 000 0000'), '+966500000000');
    for (final input in ['', '123', 'abc', '966500000000', '+0100000000']) {
      expect(Validators.normalizePhone(input), isNull, reason: input);
    }
  });

  test('الإيميل', () {
    expect(Validators.normalizeEmail(' Mona@Example.com '), 'mona@example.com');
    for (final input in ['', 'mona', 'mona@example', 'a b@example.com']) {
      expect(Validators.normalizeEmail(input), isNull, reason: input);
    }
  });

  test('كلمة المرور: 8 أحرف على الأقل و72 byte على الأكثر', () {
    expect(Validators.passwordProblem('1234567'), isNotNull);
    expect(Validators.passwordProblem('12345678'), isNull);
    expect(Validators.passwordProblem('a' * 72), isNull);
    expect(Validators.passwordProblem('ع' * 37), isNotNull); // 74 byte
  });
}
