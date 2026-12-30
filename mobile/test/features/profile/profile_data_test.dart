import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/auth/domain/entities/user.dart';
import 'package:pharmafinder/features/profile/data/datasources/profile_remote_data_source.dart';
import 'package:pharmafinder/features/profile/data/repositories/profile_repository_impl.dart';
import 'package:pharmafinder/features/profile/presentation/cubit/profile_cubit.dart';
import 'package:pharmafinder/features/profile/presentation/cubit/profile_state.dart';

import 'fake_profile_repository.dart';

class _FakeServer implements HttpClientAdapter {
  int status = 200;
  Map<String, dynamic> reply = {};
  RequestOptions? request;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    request = options;
    return ResponseBody.fromString(
      jsonEncode(reply),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

const _user = User(id: 'user-1', fullName: 'منى أحمد', phone: '+201000000001');

void main() {
  group('السيرفر', () {
    late _FakeServer server;
    late ProfileRepositoryImpl repository;

    setUp(() {
      server = _FakeServer()
        ..reply = {
          'id': 'user-1',
          'fullName': 'منى أحمد',
          'email': null,
          'phone': '+201000000001',
        };
      final dio = Dio(BaseOptions(baseUrl: 'https://api.test'))
        ..httpClientAdapter = server;
      repository = ProfileRepositoryImpl(ProfileRemoteDataSource(dio));
    });

    test('التحميل', () async {
      final user = await repository.getProfile();
      expect(server.request!.path, '/api/users/profile');
      expect(user.fullName, 'منى أحمد');
      expect(user.email, isNull);
    });

    test('الحفظ: PUT باللي اتغيّر بس، و null بيمسح القيمة', () async {
      final user = await repository.updateProfile(
        from: const User(
          id: 'user-1',
          fullName: 'منى',
          phone: '+201000000001',
          email: 'a@b.co',
        ),
        to: const User(
          id: 'user-1',
          fullName: 'منى علي',
          phone: '+201000000001',
        ),
      );
      expect(server.request!.method, 'PUT');
      expect(server.request!.data, {'fullName': 'منى علي', 'email': null});
      expect(user.fullName, 'منى أحمد'); // رد السيرفر، مش اللي اتكتب
    });

    test('إيميل مكرر: الخطأ بيوصل باسم الخانة', () async {
      server
        ..status = 409
        ..reply = {
          'error': {
            'code': 'DUPLICATE_IDENTIFIER',
            'details': [
              {'field': 'email', 'message': ''},
            ],
          },
        };
      await expectLater(
        repository.updateProfile(
          from: _user,
          to: const User(id: 'user-1', fullName: 'منى', email: 'a@b.co'),
        ),
        throwsA(
          isA<ApiException>()
              .having((e) => e.code, 'code', ApiException.duplicateIdentifier)
              .having((e) => e.fields, 'fields', {'email'}),
        ),
      );
    });
  });

  group('ProfileCubit', () {
    late FakeProfileRepository repository;
    late ProfileCubit cubit;

    setUp(() {
      repository = FakeProfileRepository(_user);
      cubit = ProfileCubit(repository);
    });

    Future<void> save(String name) =>
        cubit.save(fullName: name, phone: _user.phone, email: null);

    ProfileLoaded loaded() => cubit.state as ProfileLoaded;

    test('التحميل فشل، وبعدين نجح', () async {
      repository.error = const ApiException(ApiException.noConnection);
      await cubit.load();
      expect(
        cubit.state,
        isA<ProfileLoadFailed>().having(
          (s) => s.code,
          'code',
          ApiException.noConnection,
        ),
      );

      repository.error = null;
      await cubit.load();
      expect(loaded().user, _user);
    });

    test('الحفظ: طلب واحد بس حتى لو اتضغط مرتين', () async {
      await cubit.load();
      repository.hold = Completer();
      final first = save('منى علي');
      final second = save('منى علي');
      expect(loaded().saving, isTrue);

      repository.hold!.complete();
      await Future.wait([first, second]);
      expect(repository.updates, 1);
      expect(loaded().saving, isFalse);
      expect(loaded().user.fullName, 'منى علي');
    });

    test('الحفظ فشل: البيانات المؤكدة ما تتغيرش', () async {
      await cubit.load();
      repository.error = const ApiException(ApiException.noConnection);
      await expectLater(save('منى علي'), throwsA(isA<ApiException>()));
      expect(loaded().saving, isFalse);
      expect(loaded().user.fullName, 'منى أحمد');
    });

    test('خرج من الحساب والحفظ لسه شغال: مفيش crash', () async {
      await cubit.load();
      repository.hold = Completer();
      final saving = save('منى علي');
      await cubit.close();
      repository.hold!.complete();
      await saving;
    });
  });
}
