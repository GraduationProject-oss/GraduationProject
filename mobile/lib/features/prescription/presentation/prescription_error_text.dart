import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/core/services/image_picker_service.dart';
import 'package:pharmafinder/features/auth/presentation/auth_error_text.dart';

// كود فشل قراءة الروشتة ← رسالة عربي
String prescriptionErrorText(String code) => switch (code) {
  ApiException.fileTooLarge => 'الصورة أكبر من ٨ ميجا. اختار صورة تانية.',
  ApiException.unsupportedMediaType =>
    'نوع الصورة مش مدعوم. اختار صورة JPEG أو PNG.',
  ApiException.imageMissing => ImageFailureReason.unknown.message,
  _ => authErrorText(
    code,
    fallback: 'مقدرناش نقرا الصورة دلوقتي. حاول تاني أو اكتب الاسم بنفسك.',
  ),
};

// المشكلة في الصورة نفسها، فإعادة رفعها مش هتفيد
bool needsAnotherImage(String code) => const {
  ApiException.fileTooLarge,
  ApiException.unsupportedMediaType,
  ApiException.imageMissing,
}.contains(code);
