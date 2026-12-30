import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

// عنوان السيرفر بيتحدد وقت التشغيل:
// flutter run --dart-define=API_BASE_URL=https://...
const String _apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://localhost:3000', // السيرفر المحلي في openapi.yaml
);

Dio createDio({String baseUrl = _apiBaseUrl, bool isRelease = kReleaseMode}) {
  // أمان: كلمات المرور والـ tokens ما تتبعتش من غير تشفير في نسخة الـ release
  if (isRelease && !baseUrl.startsWith('https://')) {
    throw StateError('API_BASE_URL لازم يبدأ بـ https في نسخة الـ release');
  }
  return Dio(
    BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 15),
    ),
  );
}
