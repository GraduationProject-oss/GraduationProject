import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/core/network/auth_interceptor.dart';
import 'package:pharmafinder/core/services/google_sign_in_service.dart';
import 'package:pharmafinder/core/storage/secure_storage.dart';
import 'package:pharmafinder/features/auth/data/datasources/auth_remote_data_source.dart';
import 'package:pharmafinder/features/auth/data/repositories/auth_repository_impl.dart';

// سيرفر وهمي: بيقبل آخر access token بس، وبيغير الـ refresh token كل مرة
class _FakeServer implements HttpClientAdapter {
  int version = 1;
  String role = 'PATIENT';
  bool offline = false;
  bool offlineRefresh = false;
  (int, String)? refreshError;
  Map<String, dynamic>? authError;
  final calls = <String>[];
  final bodies = <String, dynamic>{};

  Map<String, dynamic> get user => {
    'id': 'user-1',
    'role': role,
    'fullName': 'مريض تجريبي',
    'email': null,
    'phone': '+201000000001',
  };

  Map<String, dynamic> get session => {
    'accessToken': 'access-$version',
    'refreshToken': 'refresh-$version',
    'expiresIn': 900,
    'refreshExpiresIn': 2592000,
    'user': user,
  };

  ResponseBody _json(int status, [Object? body]) => ResponseBody.fromString(
    body == null ? '' : jsonEncode(body),
    status,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );

  ResponseBody _error(int status, String code) => _json(status, {
    'error': {'code': code, 'message': '', 'requestId': 'req'},
  });

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final path = options.path.split('/').last;
    calls.add(path);
    bodies[path] = options.data;
    await Future<void>.delayed(const Duration(milliseconds: 5));

    if (offline || (offlineRefresh && path == 'refresh')) {
      throw DioException.connectionError(
        requestOptions: options,
        reason: 'offline',
      );
    }
    switch (path) {
      case 'login' || 'register' || 'google':
        return authError == null ? _json(200, session) : _json(409, authError);
      case 'refresh':
        if (refreshError case (final status, final code)) {
          return _error(status, code);
        }
        if ((options.data as Map)['refreshToken'] != 'refresh-$version') {
          return _error(401, 'UNAUTHORIZED');
        }
        version++;
        return _json(200, session);
      case 'recovery':
        return _json(202);
      case 'logout' || 'confirm':
        return _json(204);
      default:
        return options.headers['Authorization'] == 'Bearer access-$version'
            ? _json(200, user)
            : _error(401, 'TOKEN_EXPIRED');
    }
  }

  @override
  void close({bool force = false}) {}
}

class _FakeGoogle implements GoogleSignInService {
  String? idToken = 'google-token';
  int signOuts = 0;

  @override
  Future<String?> getIdToken() async => idToken;

  @override
  Future<void> signOut() async => signOuts++;
}

void main() {
  const storage = SessionStorage();
  late _FakeServer server;
  late _FakeGoogle google;
  late Dio api;
  late AuthRepositoryImpl repository;

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
    server = _FakeServer();
    google = _FakeGoogle();
    final options = BaseOptions(baseUrl: 'https://api.test');
    final public = Dio(options)..httpClientAdapter = server;
    api = Dio(options)..httpClientAdapter = server;
    final remote = AuthRemoteDataSource(publicDio: public, apiDio: api);
    final interceptor = AuthInterceptor(
      storage: storage,
      refresh: (token) async => (await remote.refresh(token)).tokens,
      retryDio: public,
    );
    api.interceptors.add(interceptor);
    repository = AuthRepositoryImpl(
      google: google,
      remote: remote,
      storage: storage,
      interceptor: interceptor,
    );
  });

  Future<void> signIn() =>
      repository.login(phone: '+201000000001', password: 'password1');

  Matcher failsWith(String code) =>
      throwsA(isA<ApiException>().having((e) => e.code, 'code', code));

  // الـ access token خلصت مدته، والـ refresh لسه شغال
  Future<void> expireAccess() => storage.save(
    SessionTokens(
      accessToken: 'expired',
      refreshToken: 'refresh-${server.version}',
    ),
  );

  test('الدخول: بيبعت الموبايل بس وبيحفظ الجلسة', () async {
    final user = await repository.login(
      phone: '+201000000001',
      password: 'password1',
    );

    expect(user.fullName, 'مريض تجريبي');
    expect(server.bodies['login'], {
      'phone': '+201000000001',
      'password': 'password1',
    });
    expect((await storage.read())?.accessToken, 'access-1');
  });

  test('التسجيل: رقم مكرر بيرجع بالخانة ومفيش جلسة', () async {
    server.authError = {
      'error': {
        'code': 'DUPLICATE_IDENTIFIER',
        'details': [
          {'field': 'phone', 'message': ''},
        ],
      },
    };

    await expectLater(
      repository.register(
        fullName: 'مريض',
        phone: '+201000000001',
        password: 'password1',
      ),
      throwsA(isA<ApiException>().having((e) => e.fields, 'fields', {'phone'})),
    );
    expect(await storage.read(), isNull);
  });

  test('صيدلية أو admin: مرفوض وجلسته بتتلغي', () async {
    server.role = 'PHARMACY';

    await expectLater(signIn(), failsWith(ApiException.notPatient));
    expect(await storage.read(), isNull);
    expect(server.bodies['logout'], {'refreshToken': 'refresh-1'});
  });

  test('Google: بيبعت التصريح للسيرفر ويحفظ الجلسة', () async {
    expect((await repository.loginWithGoogle())?.id, 'user-1');
    expect(server.bodies['google'], {
      'googleIdToken': 'google-token',
      'platform': 'ANDROID',
    });
    expect(await storage.read(), isNotNull);

    await repository.logout();
    expect(google.signOuts, 1); // المرة الجاية يختار الحساب
  });

  test('Google: لغى، فمفيش طلب ولا جلسة', () async {
    google.idToken = null;
    expect(await repository.loginWithGoogle(), isNull);
    expect(server.calls, isEmpty);
    expect(await storage.read(), isNull);
  });

  test('Google: السيرفر رفض، يقدر يختار حساب تاني', () async {
    server.authError = {
      'error': {'code': 'DUPLICATE_IDENTIFIER'},
    };
    await expectLater(
      repository.loginWithGoogle(),
      failsWith(ApiException.duplicateIdentifier),
    );
    expect(google.signOuts, 1);
    expect(await storage.read(), isNull);
  });

  test('استرجاع كلمة المرور: بيبعت اللي السيرفر محتاجه', () async {
    await repository.requestRecovery('a@example.com');
    expect(server.bodies['recovery'], {'email': 'a@example.com'});

    await repository.confirmRecovery(
      email: 'a@example.com',
      code: 'c0de',
      password: 'password1',
    );
    expect(server.bodies['confirm'], {
      'email': 'a@example.com',
      'token': 'c0de',
      'password': 'password1',
    });
  });

  test('الجلسة بترجع لما التطبيق يفتح', () async {
    expect(await repository.restoreSession(), isNull);
    await signIn();
    expect((await repository.restoreSession())?.id, 'user-1');
  });

  test('3 طلبات والـ token منتهي: تجديد واحد وكلهم ينجحوا', () async {
    await signIn();
    await expireAccess();

    final results = await Future.wait([
      for (var i = 0; i < 3; i++) repository.restoreSession(),
    ]);

    expect(results.every((user) => user?.id == 'user-1'), isTrue);
    expect(server.calls.where((call) => call == 'refresh'), hasLength(1));
    expect((await storage.read())?.refreshToken, 'refresh-2');
  });

  for (final (status, code) in [
    (401, 'UNAUTHORIZED'),
    (403, 'ACCOUNT_SUSPENDED'),
  ]) {
    test('السيرفر رفض التجديد ($code): الجلسة تتمسح ويوصل السبب', () async {
      await signIn();
      await expireAccess();
      server.refreshError = (status, code);
      final reason = repository.sessionEnded.first;

      expect(await repository.restoreSession(), isNull);
      expect(await reason, code);
      expect(await storage.read(), isNull);
    });
  }

  test('النت قطع أثناء التجديد: الجلسة تفضل محفوظة', () async {
    await signIn();
    await expireAccess();
    server.offlineRefresh = true;

    await expectLater(
      repository.restoreSession(),
      failsWith(ApiException.noConnection),
    );
    expect(await storage.read(), isNotNull);
  });

  test('الخروج: بيلغي الجلسة ويمسحها، حتى من غير نت', () async {
    await signIn();
    await repository.logout();
    expect(server.bodies['logout'], {'refreshToken': 'refresh-1'});
    expect(await storage.read(), isNull);

    await signIn();
    server.offline = true;
    await repository.logout();
    expect(await storage.read(), isNull);
  });

  test('الخروج أثناء التجديد: ما ترجعش جلسة بعده', () async {
    await signIn();
    await expireAccess();

    final request = repository.restoreSession();
    while (!server.calls.contains('refresh')) {
      await Future<void>.delayed(const Duration(milliseconds: 1));
    }
    await repository.logout();
    await request.catchError((_) => null);

    expect(await storage.read(), isNull);
    expect(server.bodies['logout'], {'refreshToken': 'refresh-2'});
  });
}
