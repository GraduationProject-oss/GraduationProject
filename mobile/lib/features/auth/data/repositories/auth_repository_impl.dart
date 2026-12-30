import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/core/network/auth_interceptor.dart';
import 'package:pharmafinder/core/services/google_sign_in_service.dart';
import 'package:pharmafinder/core/storage/secure_storage.dart';
import 'package:pharmafinder/features/auth/data/datasources/auth_remote_data_source.dart';
import 'package:pharmafinder/features/auth/data/models/auth_session_model.dart';
import 'package:pharmafinder/features/auth/domain/entities/user.dart';
import 'package:pharmafinder/features/auth/domain/repositories/auth_repository.dart';

class AuthRepositoryImpl implements AuthRepository {
  const AuthRepositoryImpl({
    required this._remote,
    required this._storage,
    required this._interceptor,
    required this._google,
  });

  final AuthRemoteDataSource _remote;
  final SessionStorage _storage;
  final AuthInterceptor _interceptor;
  final GoogleSignInService _google;

  @override
  Stream<String> get sessionEnded => _interceptor.sessionEnded;

  @override
  Future<User> register({
    required String fullName,
    required String password,
    String? phone,
    String? email,
  }) async {
    return _start(
      await _remote.register(
        fullName: fullName,
        password: password,
        phone: phone,
        email: email,
      ),
    );
  }

  @override
  Future<User> login({
    required String password,
    String? phone,
    String? email,
  }) async {
    return _start(
      await _remote.login(password: password, phone: phone, email: email),
    );
  }

  @override
  Future<User?> loginWithGoogle() async {
    final idToken = await _google.getIdToken();
    if (idToken == null) return null;
    try {
      return await _start(await _remote.loginWithGoogle(idToken));
    } on ApiException {
      // السيرفر رفض: نسيبه يختار حساب تاني
      await _google.signOut();
      rethrow;
    }
  }

  @override
  Future<void> requestRecovery(String email) => _remote.requestRecovery(email);

  @override
  Future<void> confirmRecovery({
    required String email,
    required String code,
    required String password,
  }) => _remote.confirmRecovery(email: email, code: code, password: password);

  @override
  Future<User?> restoreSession() async {
    if (await _storage.read() == null) return null;
    try {
      return await _remote.getCurrentUser();
    } on ApiException {
      // السيرفر رفض الجلسة واتمسحت. أي خطأ تاني (زي النت) يوصل للشاشة
      if (await _storage.read() == null) return null;
      rethrow;
    }
  }

  @override
  Future<void> logout() async {
    await _interceptor.waitForRenewal();
    final tokens = await _storage.read();
    await _storage.clear();
    if (tokens != null) await _revoke(tokens);
    await _google.signOut();
  }

  Future<User> _start(AuthSessionModel session) async {
    // التطبيق للمرضى بس، زي ما لوحة الويب بترفض المرضى
    if (!session.isPatient) {
      await _revoke(session.tokens);
      throw const ApiException(ApiException.notPatient);
    }
    await _storage.save(session.tokens);
    return session.user;
  }

  // لو مفيش نت المريض بيخرج برضه، والجلسة بتنتهي على السيرفر لوحدها
  Future<void> _revoke(SessionTokens tokens) async {
    try {
      await _remote.logout(tokens.refreshToken);
    } on ApiException {
      return;
    }
  }
}
