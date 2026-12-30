import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/medication_search/data/datasources/drug_remote_data_source.dart';
import 'package:pharmafinder/features/medication_search/data/repositories/drug_repository_impl.dart';
import 'package:pharmafinder/features/medication_search/domain/entities/suggestion.dart';
import 'package:pharmafinder/features/medication_search/presentation/cubit/search_cubit.dart';

import 'fake_drug_repository.dart';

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

const _extra = Suggestion(id: 'drug-1', name: 'Panadol Extra', score: 0.94);
const _extraJson = {
  'drugId': 'drug-1',
  'displayName': 'Panadol Extra',
  'normalizedName': 'panadol extra',
  'score': 0.94,
};

void main() {
  group('السيرفر', () {
    late _FakeServer server;
    late DrugRepositoryImpl repository;

    setUp(() {
      server = _FakeServer();
      final dio = Dio(BaseOptions(baseUrl: 'https://api.test'))
        ..httpClientAdapter = server;
      repository = DrugRepositoryImpl(DrugRemoteDataSource(dio));
    });

    test('البحث', () async {
      server.reply = {
        'data': [_extraJson],
        'pageInfo': {'nextCursor': null, 'hasMore': false},
      };
      final result = await repository.search('Cold & Flu');
      expect(server.request!.method, 'GET');
      expect(server.request!.uri.path, '/api/drugs/search');
      expect(server.request!.uri.queryParameters, {'q': 'Cold & Flu'});
      expect(result.single.name, 'Panadol Extra');
    });

    test('التصحيح', () async {
      server.reply = {
        'input': 'Panadol Exrta',
        'suggestions': [_extraJson],
      };
      final result = await repository.correct('Panadol Exrta');
      expect(server.request!.method, 'POST');
      expect(server.request!.path, '/api/drugs/correct');
      expect(server.request!.data, {'drugName': 'Panadol Exrta'});
      expect(result.single.name, 'Panadol Extra');
    });

    test('خدمة الـ AI واقفة', () async {
      server
        ..status = 503
        ..reply = {
          'error': {'code': 'AI_UNAVAILABLE'},
        };
      await expectLater(
        repository.correct('Panadol Exrta'),
        throwsA(
          isA<ApiException>().having((e) => e.code, 'code', 'AI_UNAVAILABLE'),
        ),
      );
    });
  });

  // testWidgets عشان نتحكم في الوقت بـ pump
  group('SearchCubit', () {
    late FakeDrugRepository repository;
    late SearchCubit cubit;

    setUp(() {
      repository = FakeDrugRepository();
      cubit = SearchCubit(repository);
    });
    tearDown(() => cubit.close());

    Future<void> type(WidgetTester tester, String text) async {
      cubit.queryChanged(text);
      await tester.pump(SearchCubit.typingPause);
    }

    Iterable<String> names() => cubit.state.suggestions.map((s) => s.name);

    testWidgets('أقل من حرفين: الاقتراحات بتتمسح من غير طلب', (tester) async {
      repository.matches = {
        'Pa': [_extra],
      };
      await type(tester, 'Pa');
      expect(names(), ['Panadol Extra']);

      cubit.queryChanged(' P ');
      expect(names(), isEmpty); // فورًا، من غير انتظار
      await tester.pump(SearchCubit.typingPause);
      expect(repository.calls, ['search Pa']);
    });

    testWidgets('كتابة سريعة: طلب واحد بآخر كلمة', (tester) async {
      repository.matches = {
        'Pana': [_extra],
      };
      cubit.queryChanged('Pa');
      await tester.pump(const Duration(milliseconds: 100));
      cubit.queryChanged('Pan');
      await tester.pump(const Duration(milliseconds: 100));
      await type(tester, 'Pana');
      expect(repository.calls, ['search Pana']);
      expect(cubit.state.corrected, isFalse);
    });

    testWidgets('Panadol Exrta بيقترح Panadol Extra', (tester) async {
      repository.corrections = {
        'Panadol Exrta': [_extra],
      };
      await type(tester, 'Panadol Exrta');
      expect(repository.calls, [
        'search Panadol Exrta',
        'correct Panadol Exrta',
      ]);
      expect(names(), ['Panadol Extra']);
      expect(cubit.state.corrected, isTrue);
    });

    testWidgets('رد قديم وصل متأخر: بيتجاهل', (tester) async {
      const brufen = Suggestion(id: 'drug-2', name: 'Brufen 400mg', score: 1);
      repository
        ..matches = {
          'Pana': [_extra],
          'Bruf': [brufen],
        }
        ..hold = {'Pana': Completer()};
      await type(tester, 'Pana');
      await type(tester, 'Bruf');
      expect(names(), ['Brufen 400mg']);

      repository.hold['Pana']!.complete();
      await tester.pump();
      expect(names(), ['Brufen 400mg']);
    });

    testWidgets('اسم مش معروف: مفيش اقتراحات، ومش فشل', (tester) async {
      await type(tester, 'Zzzz');
      expect(names(), isEmpty);
      expect(cubit.state.corrected, isFalse);
      expect(cubit.state.failed, isFalse);
    });

    testWidgets('البحث أو التصحيح فشل، وبعدين رجع', (tester) async {
      const error = ApiException(ApiException.noConnection);
      repository.searchError = error;
      await type(tester, 'Pana');
      expect(cubit.state.failed, isTrue);

      repository
        ..searchError = null
        ..correctError = error;
      await type(tester, 'Panax');
      expect(cubit.state.failed, isTrue);

      repository.matches = {
        'Pana': [_extra],
      };
      await type(tester, 'Pana');
      expect(cubit.state.failed, isFalse);
      expect(names(), ['Panadol Extra']);
    });

    testWidgets('أطول من ٦٠ حرف: التصحيح على طول', (tester) async {
      final long = 'a' * 61;
      await type(tester, long);
      expect(repository.calls, ['correct $long']);
    });

    // بالوقت الحقيقي: close() مش بيكمّل في الوقت الوهمي
    test('قفل الشاشة والرد لسه ما وصلش: مفيش crash', () async {
      final hold = Completer<void>();
      repository.hold = {'Pana': hold};
      cubit.queryChanged('Pana');
      await Future<void>.delayed(SearchCubit.typingPause * 1.5);
      expect(repository.calls, ['search Pana']);
      await cubit.close();
      hold.complete();
      await pumpEventQueue();
    });
  });
}
