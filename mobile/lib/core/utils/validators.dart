import 'dart:convert';

// نفس قواعد السيرفر (backend/src/modules/auth/identity.ts)
class Validators {
  Validators._();

  // بيرجع الرقم بالشكل الدولي، أو null لو مش صحيح.
  // بيقبل 0100… و 100… (بعد +20 الثابتة) و +20… و 0020… وأي رقم دولي
  static String? normalizePhone(String input) {
    var phone = input
        .replaceAllMapped(
          RegExp('[٠-٩۰-۹]'),
          (digit) => '${digit[0]!.codeUnitAt(0) & 15}',
        )
        .replaceAll(RegExp(r'[\s().-]'), '');

    if (phone.startsWith('00')) {
      phone = '+${phone.substring(2)}';
    } else if (phone.startsWith('0')) {
      phone = '+20${phone.substring(1)}';
    } else if (RegExp(r'^1\d{9}$').hasMatch(phone)) {
      phone = '+20$phone';
    }
    return RegExp(r'^\+[1-9]\d{7,14}$').hasMatch(phone) ? phone : null;
  }

  static String? normalizeEmail(String input) {
    final email = input.trim().toLowerCase();
    return RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(email) ? email : null;
  }

  // مشكلة كلمة المرور الجديدة، أو null لو سليمة
  static String? passwordProblem(String password) {
    if (password.length < 8) return '٨ أحرف على الأقل';
    if (utf8.encode(password).length > 72) {
      return 'كلمة المرور طويلة. استخدم كلمة أقصر.';
    }
    return null;
  }
}
