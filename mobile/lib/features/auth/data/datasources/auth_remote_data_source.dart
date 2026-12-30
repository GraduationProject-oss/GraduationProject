import 'package:dio/dio.dart';
import 'package:pharmafinder/core/constants/api_endpoints.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/auth/data/models/auth_session_model.dart';
import 'package:pharmafinder/features/auth/data/models/user_model.dart';

class AuthRemoteDataSource {
  const AuthRemoteDataSource({required this._publicDio, required this._apiDio});

  final Dio _publicDio; // طلبات من غير token
  final Dio _apiDio; // طلبات بتحتاج تسجيل دخول

  Future<AuthSessionModel> register({
    required String fullName,
    required String password,
    String? phone,
    String? email,
  }) {
    return _session(ApiEndpoints.register, {
      'fullName': fullName,
      'phone': ?phone,
      'email': ?email,
      'password': password,
    });
  }

  // السيرفر بيقبل واحد بس: الموبايل أو الإيميل
  Future<AuthSessionModel> login({
    required String password,
    String? phone,
    String? email,
  }) {
    return _session(ApiEndpoints.login, {
      'phone': ?phone,
      'email': ?email,
      'password': password,
    });
  }

  // أول مرة بيعمل حساب جديد، وبعد كده بيدخل عليه
  Future<AuthSessionModel> loginWithGoogle(String idToken) {
    return _session(ApiEndpoints.google, {
      'googleIdToken': idToken,
      'platform': 'ANDROID',
    });
  }

  Future<AuthSessionModel> refresh(String refreshToken) {
    return _session(ApiEndpoints.refresh, {'refreshToken': refreshToken});
  }

  Future<void> logout(String refreshToken) {
    return _guard(
      () => _publicDio.post<void>(
        ApiEndpoints.logout,
        data: {'refreshToken': refreshToken},
      ),
    );
  }

  // السيرفر بيرد بنجاح دايمًا، حتى لو الإيميل مش مسجل
  Future<void> requestRecovery(String email) {
    return _guard(
      () =>
          _publicDio.post<void>(ApiEndpoints.recovery, data: {'email': email}),
    );
  }

  Future<void> confirmRecovery({
    required String email,
    required String code,
    required String password,
  }) {
    return _guard(
      () => _publicDio.post<void>(
        ApiEndpoints.recoveryConfirm,
        data: {'email': email, 'token': code, 'password': password},
      ),
    );
  }

  Future<UserModel> getCurrentUser() {
    return _guard(() async {
      final response = await _apiDio.get<Map<String, dynamic>>(
        ApiEndpoints.session,
      );
      return UserModel.fromJson(response.data!);
    });
  }

  Future<AuthSessionModel> _session(String path, Map<String, dynamic> body) {
    return _guard(() async {
      final response = await _publicDio.post<Map<String, dynamic>>(
        path,
        data: body,
      );
      return AuthSessionModel.fromJson(response.data!);
    });
  }

  Future<T> _guard<T>(Future<T> Function() request) async {
    try {
      return await request();
    } on DioException catch (error) {
      throw ApiException.fromDio(error);
    }
  }
}
