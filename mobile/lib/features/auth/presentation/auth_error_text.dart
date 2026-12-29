import 'package:pharmafinder/core/network/api_exception.dart';

// كود الخطأ ← رسالة عربي. [fallback] لأي خطأ مش معروف
String authErrorText(String code, {required String fallback}) => switch (code) {
  ApiException.noConnection =>
    'مفيش اتصال بالإنترنت. اتأكد من النت وحاول تاني.',
  ApiException.rateLimited => 'محاولات كثيرة. جرّب مرة تانية بعد شوية.',
  ApiException.validationError => 'راجع البيانات وحاول مرة تانية.',
  ApiException.accountSuspended =>
    'الحساب ده موقوف مؤقتًا. تواصل مع إدارة Pharma Finder.',
  ApiException.notPatient => 'التطبيق ده للمرضى بس.',
  ApiException.duplicateIdentifier =>
    'البريد الإلكتروني أو رقم الهاتف مسجّل بالفعل.',
  _ => fallback,
};
