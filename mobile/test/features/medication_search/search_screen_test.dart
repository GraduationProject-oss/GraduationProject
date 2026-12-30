import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/core/services/image_picker_service.dart';
import 'package:pharmafinder/core/theme/app_theme.dart';
import 'package:pharmafinder/features/medication_search/domain/entities/suggestion.dart';
import 'package:pharmafinder/features/medication_search/domain/repositories/drug_repository.dart';
import 'package:pharmafinder/features/medication_search/presentation/screens/search_screen.dart';
import 'package:pharmafinder/features/medication_search/presentation/widgets/final_name_field.dart';
import 'package:pharmafinder/features/medication_search/presentation/widgets/suggestion_tile.dart';

import 'fake_drug_repository.dart';

class _NoImages implements ImagePickerService {
  @override
  Future<ImageSuccess?> retrieveLostImage() async => null;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Suggestion _drug(String name) => Suggestion(id: name, name: name, score: 0.9);

void main() {
  late FakeDrugRepository drugs;

  setUp(() {
    drugs = FakeDrugRepository()
      ..corrections = {
        'Panadol Exrta': [_drug('Panadol Extra'), _drug('Panadol Advance')],
      }
      ..matches = {
        'Pana': [
          _drug('Panadol Extra'),
          _drug('Panadol Advance'),
          _drug('Panadol Cold & Flu'),
          _drug('Panadol Night'),
        ],
      };
  });

  final typedField = find.byType(TextField).first;

  Future<void> open(WidgetTester tester, {double textScale = 1}) async {
    await tester.pumpWidget(
      RepositoryProvider<DrugRepository>.value(
        value: drugs,
        child: MaterialApp(
          theme: AppTheme.light,
          restorationScopeId: 'app',
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(
              context,
            ).copyWith(textScaler: TextScaler.linear(textScale)),
            child: Directionality(
              textDirection: TextDirection.rtl,
              child: child!,
            ),
          ),
          home: SearchScreen(images: _NoImages()),
        ),
      ),
    );
  }

  Future<void> type(WidgetTester tester, String text) async {
    await tester.enterText(typedField, text);
    await tester.pumpAndSettle(const Duration(milliseconds: 500));
  }

  Future<void> tap(WidgetTester tester, Finder finder) async {
    if (finder.evaluate().isEmpty) {
      await tester.drag(find.byType(ListView), const Offset(0, -300));
      await tester.pump();
    }
    await tester.ensureVisible(finder);
    await tester.pump();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  void expectTyped(String name) => expect(
    (typedField.evaluate().single.widget as TextField).controller!.text,
    name,
  );

  void expectFinal(String name) => expect(
    find.descendant(of: find.byType(FinalNameField), matching: find.text(name)),
    findsOneWidget,
  );

  testWidgets('Panadol Exrta: بيسأل، وما يغيّرش الاسم لوحده', (tester) async {
    await open(tester);
    expect(find.byType(FinalNameField), findsNothing);

    await type(tester, 'Panadol Exrta');
    expect(find.text('هل تقصد Panadol Extra؟'), findsOneWidget);
    expectFinal('Panadol Exrta');

    await tap(tester, find.text('استخدمه'));
    expectFinal('Panadol Extra');
    expectTyped('Panadol Exrta');
    expect(find.text('استخدمه'), findsNothing);
    expect(find.byIcon(Icons.check_box), findsOneWidget);
  });

  testWidgets('الكيبورد ما يصححش اسم الدواء لوحده', (tester) async {
    await open(tester);
    await type(tester, 'Panadol Exrta');
    await tap(tester, find.text('تعديل'));
    final fields = tester.widgetList<TextField>(find.byType(TextField));
    expect(fields.map((field) => field.autocorrect), [false, false]);
  });

  testWidgets('اختيار من القايمة: أول ٣ بس، ومن غير سؤال', (tester) async {
    await open(tester);
    await type(tester, 'Pana');
    expect(find.byType(SuggestionTile), findsNWidgets(3));
    expect(find.text('استخدمه'), findsNothing);

    await tap(tester, find.text('Panadol Cold & Flu'));
    expectFinal('Panadol Cold & Flu');
    expectTyped('Pana');
  });

  testWidgets('تعديل الاسم اللي هيتبعت، والمكتوب ما يتغيرش', (tester) async {
    await open(tester);
    await type(tester, 'Panadol Exrta');
    await tap(tester, find.text('استخدمه'));

    await tap(tester, find.text('تعديل'));
    await tester.enterText(find.byType(TextField).last, 'Panadol Extra 24');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expectFinal('Panadol Extra 24');
    expectTyped('Panadol Exrta');

    // مسح الاسم كله: بيرجع للمكتوب
    await tap(tester, find.text('تعديل'));
    await tester.enterText(find.byType(TextField).last, ' ');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expectFinal('Panadol Exrta');
  });

  testWidgets('كلمة جديدة بتلغي الاختيار القديم، والمسح بيفضّي', (
    tester,
  ) async {
    await open(tester);
    await type(tester, 'Panadol Exrta');
    await tap(tester, find.text('استخدمه'));

    await type(tester, 'Brufen');
    expectFinal('Brufen');
    expect(find.byType(SuggestionTile), findsNothing);

    await tap(tester, find.byTooltip('مسح'));
    expectTyped('');
    expect(find.byType(FinalNameField), findsNothing);
  });

  testWidgets('الاقتراحات فشلت: يكمّل بالاسم اللي كتبه', (tester) async {
    drugs.searchError = const ApiException(ApiException.noConnection);
    await open(tester);
    await type(tester, 'Panadol');
    expect(
      find.text('تعذّر تحميل الاقتراحات. تقدر تكمّل بالاسم اللي كتبته.'),
      findsOneWidget,
    );
    expectFinal('Panadol');
  });

  testWidgets('Android قفل التطبيق: المكتوب والمختار يرجعوا', (tester) async {
    await open(tester);
    await type(tester, 'Panadol Exrta');
    await tap(tester, find.text('استخدمه'));

    await tester.restartAndRestore();
    await tester.pumpAndSettle(const Duration(milliseconds: 500));
    expectTyped('Panadol Exrta');
    expectFinal('Panadol Extra');
    expect(find.byIcon(Icons.check_box), findsOneWidget);
  });

  testWidgets('شاشة صغيرة وخط كبير: مفيش كلام بيخرج بره', (tester) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await open(tester, textScale: 2);
    await type(tester, 'Panadol Exrta');
    expect(tester.takeException(), isNull);
    await tap(tester, find.text('استخدمه'));
    await tap(tester, find.text('تعديل'));
    expect(tester.takeException(), isNull);
  });
}
