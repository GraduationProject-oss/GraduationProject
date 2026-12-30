import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

// العقد اللي الشاشات بتكلّمه — مش بيعرف حاجة عن url_launcher
abstract class LauncherService {
  // بيفتح شاشة الاتصال والرقم مكتوب، والمريض هو اللي بيدوس اتصال
  Future<LaunchResult> call(String phone);

  Future<LaunchResult> openWhatsApp(String phone);
}

// النتيجة: يا LaunchSuccess يا LaunchFailure
sealed class LaunchResult {
  const LaunchResult();
}

class LaunchSuccess extends LaunchResult {
  const LaunchSuccess();
}

class LaunchFailure extends LaunchResult {
  const LaunchFailure(this.reason);

  final LaunchFailureReason reason;
}

enum LaunchFailureReason {
  whatsAppMissing('واتساب مش متسطب على الموبايل ده.'),
  // نص مؤقت: مش موجود في التصميم
  unknown('مقدرناش نوصّلك بالصيدلية. حاول تاني.');

  const LaunchFailureReason(this.message);

  final String message;
}

// التنفيذ الحقيقي باستخدام url_launcher
class UrlLauncherService implements LauncherService {
  // launch بيتبعت من بره في الاختبارات بس
  UrlLauncherService({this._launch = launchUrl});

  final Future<bool> Function(Uri uri) _launch;

  // نفس صيغة الرقم في الـ Backend: + وبعدها كود الدولة والرقم
  static final RegExp _validPhone = RegExp(r'^\+[1-9]\d{7,14}$');

  @override
  Future<LaunchResult> call(String phone) {
    return _open(
      phone,
      Uri(scheme: 'tel', path: phone),
      ifNoApp: LaunchFailureReason.unknown,
    );
  }

  @override
  Future<LaunchResult> openWhatsApp(String phone) {
    // واتساب بياخد الرقم من غير +
    final number = phone.replaceFirst('+', '');
    return _open(
      phone,
      Uri.parse('whatsapp://send?phone=$number'),
      ifNoApp: LaunchFailureReason.whatsAppMissing,
    );
  }

  Future<LaunchResult> _open(
    String phone,
    Uri uri, {
    required LaunchFailureReason ifNoApp,
  }) async {
    if (!_validPhone.hasMatch(phone)) {
      return const LaunchFailure(LaunchFailureReason.unknown);
    }
    try {
      // iPhone بيرجع false لو التطبيق مش موجود
      return await _launch(uri) ? const LaunchSuccess() : LaunchFailure(ifNoApp);
    } on PlatformException catch (error) {
      // Android بيرمي ACTIVITY_NOT_FOUND لو التطبيق مش موجود
      return LaunchFailure(
        error.code == 'ACTIVITY_NOT_FOUND'
            ? ifNoApp
            : LaunchFailureReason.unknown,
      );
    }
  }
}
