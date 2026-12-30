import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/core/network/auth_interceptor.dart';
import 'package:pharmafinder/core/storage/secure_storage.dart';
import 'package:pharmafinder/features/prescription/data/datasources/ocr_remote_data_source.dart';
import 'package:pharmafinder/features/prescription/data/repositories/prescription_repository_impl.dart';
import 'package:pharmafinder/features/prescription/domain/entities/ocr_result.dart';
import 'package:pharmafinder/features/prescription/presentation/cubit/prescription_cubit.dart';
import 'package:pharmafinder/features/prescription/presentation/cubit/prescription_state.dart';

import 'fake_prescription_repository.dart';

class _FakeServer implements HttpClientAdapter {
  int status = 200;
  Map<String, dynamic> reply = {};
  String? acceptedToken; // لو متحدد: أي token تاني بيرجع 401
  final List<RequestOptions> requests = [];
  final List<String> bodies = [];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    final bytes = await requestStream!.expand((chunk) => chunk).toList();
    bodies.add(latin1.decode(bytes));
    final expired =
        acceptedToken != null &&
        options.headers['Authorization'] != 'Bearer $acceptedToken';
    return ResponseBody.fromString(
      jsonEncode(
        expired
            ? {
                'error': {'code': 'UNAUTHORIZED'},
              }
            : reply,
      ),
      expired ? 401 : status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

const _reply = {
  'text': 'Panadol Extra 1x3',
  'suggestions': [
    {
      'drugId': 'drug-1',
      'displayName': 'Panadol Extra',
      'normalizedName': 'panadol extra',
      'score': 0.94,
    },
  ],
  'imageUrl': 'https://images.test/1',
  'imagePublicId': 'prescriptions/1',
  'warning': null,
  'latencyMs': 1200,
};

Matcher _fails(String code) =>
    throwsA(isA<ApiException>().having((e) => e.code, 'code', code));

void main() {
  group('السيرفر', () {
    late Directory folder;
    late String image;
    late _FakeServer server;
    late Dio dio;
    late PrescriptionRepositoryImpl repository;

    setUp(() {
      folder = Directory.systemTemp.createTempSync('prescription_test');
      image = '${folder.path}/patient-name.jpg';
      // بداية JPEG وبعدها كلام: مش روشتة حقيقية
      File(image).writeAsStringSync('\xFF\xD8\xFFFAKE-IMAGE', encoding: latin1);
      server = _FakeServer()..reply = _reply;
      dio = Dio(BaseOptions(baseUrl: 'https://api.test'))
        ..httpClientAdapter = server;
      repository = PrescriptionRepositoryImpl(OcrRemoteDataSource(dio));
    });
    tearDown(() => folder.deleteSync(recursive: true));

    test('الصورة بتترفع والنتيجة بترجع', () async {
      final result = await repository.read(image);
      final request = server.requests.single;
      expect(request.method, 'POST');
      expect(request.path, '/api/ocr');
      expect(request.contentType, startsWith('multipart/form-data'));
      expect(request.receiveTimeout, const Duration(seconds: 75));
      expect(server.bodies.single, contains('name="image"'));
      expect(server.bodies.single, contains('FAKE-IMAGE'));
      expect(server.bodies.single, isNot(contains('patient-name')));

      expect(result.text, 'Panadol Extra 1x3');
      expect(result.suggestions.single.name, 'Panadol Extra');
      expect(result.isReadable, isTrue);
      expect(result.isImageSaved, isTrue);
    });

    test('صورة مش واضحة وما اتحفظتش: مش فشل', () async {
      server.reply = {
        'text': ' ',
        'suggestions': <Object>[],
        'imageUrl': null,
        'imagePublicId': null,
        'warning': 'unclear',
      };
      final result = await repository.read(image);
      expect(result.isReadable, isFalse);
      expect(result.isImageSaved, isFalse);
    });

    test('الصورة محفوظة من غير لينك، زي السيرفر المحلي', () async {
      server.reply = {..._reply, 'imageUrl': null};
      expect((await repository.read(image)).isImageSaved, isTrue);
    });

    test('أكبر من ٨ ميجا: مش بتترفع أصلًا', () async {
      File(
        image,
      ).writeAsBytesSync(Uint8List(OcrRemoteDataSource.maxImageBytes + 1));
      await expectLater(
        repository.read(image),
        _fails(ApiException.fileTooLarge),
      );
      expect(server.requests, isEmpty);
    });

    for (final (type, start, supported) in [
      ('PNG', '\x89PNG\r\n\x1A\n', true),
      ('HEIC', '\x00\x00\x00\x18ftypheic', true),
      ('MP4', '\x00\x00\x00\x18ftypisom', false),
      ('GIF', 'GIF89a-and-more', false),
      ('ملف فاضي', '', false),
    ]) {
      test('نوع الصورة: $type', () async {
        File(image).writeAsStringSync(start, encoding: latin1);
        if (supported) {
          await repository.read(image);
        } else {
          await expectLater(
            repository.read(image),
            _fails(ApiException.unsupportedMediaType),
          );
        }
        expect(server.requests, hasLength(supported ? 1 : 0));
      });
    }

    test('الصورة اتمسحت من الموبايل', () async {
      await expectLater(
        repository.read('${folder.path}/missing.jpg'),
        _fails(ApiException.imageMissing),
      );
      expect(server.requests, isEmpty);
    });

    for (final (status, code) in [
      (413, ApiException.fileTooLarge),
      (415, ApiException.unsupportedMediaType),
      (429, ApiException.rateLimited),
      (503, ApiException.aiUnavailable),
    ]) {
      test('السيرفر رد بـ $status', () async {
        server
          ..status = status
          ..reply = {
            'error': {'code': code},
          };
        await expectLater(repository.read(image), _fails(code));
      });
    }

    test('الجلسة خلصت وقت الرفع: بتتجدد والصورة بتتبعت تاني', () async {
      FlutterSecureStorage.setMockInitialValues({});
      const storage = SessionStorage();
      await storage.save(
        const SessionTokens(accessToken: 'old', refreshToken: 'r1'),
      );
      server.acceptedToken = 'new';
      dio.interceptors.add(
        AuthInterceptor(
          storage: storage,
          refresh: (_) async =>
              const SessionTokens(accessToken: 'new', refreshToken: 'r2'),
          retryDio: Dio(BaseOptions(baseUrl: 'https://api.test'))
            ..httpClientAdapter = server,
        ),
      );

      final result = await repository.read(image);
      expect(result.text, 'Panadol Extra 1x3');
      expect(server.bodies, hasLength(2));
      expect(server.bodies.last, contains('FAKE-IMAGE'));
      // الفاصل اللي في الـ header لازم يبقى هو اللي في الطلب، وإلا السيرفر مش هيقراه
      final type = server.requests.last.headers['content-type'] as String;
      expect(
        server.bodies.last,
        startsWith('--${type.split('boundary=').last}'),
      );
    });
  });

  group('PrescriptionCubit', () {
    const first = OcrResult(text: 'first', suggestions: []);
    const second = OcrResult(text: 'second', suggestions: []);
    late FakePrescriptionRepository repository;
    late PrescriptionCubit cubit;

    setUp(() {
      repository = FakePrescriptionRepository()
        ..results = {'1.jpg': first, '2.jpg': second};
      cubit = PrescriptionCubit(repository);
    });
    tearDown(() => cubit.close());

    test('بيقرا وبعدين يعرض النتيجة', () async {
      final reading = cubit.read('1.jpg');
      expect(cubit.state, isA<PrescriptionReading>());
      await reading;
      expect((cubit.state as PrescriptionRead).result, first);
    });

    test('فشل، وبعدين المحاولة التانية نجحت', () async {
      repository.error = const ApiException(ApiException.aiUnavailable);
      await cubit.read('1.jpg');
      expect(
        (cubit.state as PrescriptionFailed).code,
        ApiException.aiUnavailable,
      );

      repository.error = null;
      await cubit.read('1.jpg');
      expect((cubit.state as PrescriptionRead).result, first);
    });

    test('نتيجة الصورة القديمة وصلت متأخر: بتتجاهل', () async {
      final hold = repository.hold['1.jpg'] = Completer();
      final old = cubit.read('1.jpg');
      await cubit.read('2.jpg');
      hold.complete();
      await old;
      expect((cubit.state as PrescriptionRead).result, second);
    });

    test('قفل الشاشة والرد لسه ما وصلش: مفيش crash', () async {
      final hold = repository.hold['1.jpg'] = Completer();
      final reading = cubit.read('1.jpg');
      await cubit.close();
      hold.complete();
      await reading;
    });
  });
}
