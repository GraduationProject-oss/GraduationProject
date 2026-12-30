import 'package:dio/dio.dart';

// أي فشل من السيرفر بشكل موحد: { error: { code, message, details } }
// الشاشة بتختار الرسالة العربي حسب code، ومش بتعرض message بتاعة السيرفر
class ApiException implements Exception {
  const ApiException(this.code, {this.status, this.fields = const {}});

  factory ApiException.fromDio(DioException exception) {
    final original = exception.error;
    if (original is ApiException) return original;

    final response = exception.response;
    if (response == null) return const ApiException(noConnection);

    final body = response.data;
    final error = body is Map ? body['error'] : null;
    final code = error is Map ? error['code'] : null;
    final status = response.statusCode;
    if (code is! String) return ApiException(internalError, status: status);

    final details = (error as Map)['details'];
    return ApiException(
      code,
      status: status,
      fields: {
        if (details is List)
          for (final detail in details)
            if (detail is Map && detail['field'] is String)
              detail['field'] as String,
      },
    );
  }

  // بيشغّل الطلب، وأي فشل من dio بيتحول لـ ApiException
  static Future<T> guard<T>(Future<T> Function() request) async {
    try {
      return await request();
    } on DioException catch (error) {
      throw ApiException.fromDio(error);
    }
  }

  // أكواد السيرفر اللي بنستخدمها (openapi.yaml)
  static const String unauthorized = 'UNAUTHORIZED';
  static const String accountSuspended = 'ACCOUNT_SUSPENDED';
  static const String internalError = 'INTERNAL_ERROR';
  static const String validationError = 'VALIDATION_ERROR';
  static const String duplicateIdentifier = 'DUPLICATE_IDENTIFIER';
  static const String rateLimited = 'RATE_LIMITED';
  static const String fileTooLarge = 'FILE_TOO_LARGE';
  static const String unsupportedMediaType = 'UNSUPPORTED_MEDIA_TYPE';
  static const String aiUnavailable = 'AI_UNAVAILABLE';

  // مش من السيرفر: الطلب ما وصلش، أو الحساب مش حساب مريض، أو مشكلة في Google،
  // أو الصورة اتمسحت من الموبايل
  static const String noConnection = 'NO_CONNECTION';
  static const String notPatient = 'NOT_PATIENT';
  static const String googleFailed = 'GOOGLE_FAILED';
  static const String imageMissing = 'IMAGE_MISSING';

  final String code;
  final int? status; // رقم HTTP، أو null لو السيرفر ما ردش

  // أسماء الخانات اللي فيها المشكلة، زي phone أو email
  final Set<String> fields;

  @override
  String toString() => 'ApiException($code)';
}
