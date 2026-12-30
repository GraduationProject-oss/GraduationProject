import 'dart:async';

import 'package:dio/dio.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/core/storage/secure_storage.dart';

// بيقف بين التطبيق والسيرفر: يحط الـ token على كل طلب،
// ولو خلصت مدته يجدده ويعيد الطلب من غير ما المريض يحس
class AuthInterceptor extends Interceptor {
  AuthInterceptor({
    required this._storage,
    required this._refresh,
    required this._retryDio,
  });

  final SessionStorage _storage;
  final Future<SessionTokens> Function(String refreshToken) _refresh;
  final Dio _retryDio; // من غير interceptor عشان الإعادة تبقى مرة واحدة

  final _sessionEnded = StreamController<String>.broadcast();
  Future<SessionTokens>? _renewing;

  // بيبعت كود السبب لما السيرفر يرفض تجديد الجلسة
  Stream<String> get sessionEnded => _sessionEnded.stream;

  // الخروج بيستنى أي تجديد شغال، عشان ما تتحفظش جلسة جديدة بعده
  Future<void> waitForRenewal() async {
    try {
      await _renewing;
    } on ApiException {
      // نتيجة التجديد مش مهمة هنا
    }
  }

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final tokens = await _storage.read();
    if (tokens != null) {
      options.headers['Authorization'] = 'Bearer ${tokens.accessToken}';
    }
    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final options = err.requestOptions;
    final sent = options.headers['Authorization'];
    if (err.response?.statusCode != 401 || sent == null) {
      return handler.next(err);
    }

    try {
      final tokens = await _validTokens(sent as String);
      if (tokens == null) return handler.next(err);
      options.headers['Authorization'] = 'Bearer ${tokens.accessToken}';
      // طلب رفع الصورة بيتبعت مرة واحدة بس، فالإعادة محتاجة نسخة جديدة منه
      final data = options.data;
      if (data is FormData) options.data = data.clone();
      handler.resolve(await _retryDio.fetch<dynamic>(options));
    } on ApiException catch (error) {
      handler.next(DioException(requestOptions: options, error: error));
    } on DioException catch (error) {
      handler.next(error);
    }
  }

  Future<SessionTokens?> _validTokens(String sent) async {
    // طلب تاني بيجدد دلوقتي: نستنى نتيجته بدل ما نجدد مرتين
    if (_renewing != null) return _renewing;

    final current = await _storage.read();
    if (current == null) return null;
    // طلب تاني جدد خلاص: نستخدم الجديد
    if ('Bearer ${current.accessToken}' != sent) return current;

    return _renewing ??= _renew(
      current.refreshToken,
    ).whenComplete(() => _renewing = null);
  }

  Future<SessionTokens> _renew(String refreshToken) async {
    try {
      final tokens = await _refresh(refreshToken);
      await _storage.save(tokens);
      return tokens;
    } on ApiException catch (error) {
      // السيرفر رفض: الجلسة انتهت. لو المشكلة في النت، الجلسة تفضل محفوظة
      if (error.code == ApiException.unauthorized ||
          error.code == ApiException.accountSuspended) {
        await _storage.clear();
        _sessionEnded.add(error.code);
      }
      rethrow;
    }
  }
}
