import 'dart:async';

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
import 'package:pharmafinder/features/prescription/domain/entities/ocr_result.dart';
import 'package:pharmafinder/features/prescription/domain/repositories/prescription_repository.dart';
import 'package:pharmafinder/features/prescription/presentation/screens/prescription_screen.dart';
import 'package:pharmafinder/features/prescription/presentation/widgets/extracted_text_box.dart';
import 'package:pharmafinder/features/prescription/presentation/widgets/medicine_radio_tile.dart';
import 'package:pharmafinder/features/prescription/presentation/widgets/photo_tips_card.dart';

import '../medication_search/fake_drug_repository.dart';
import 'fake_prescription_repository.dart';

// المعرض: كل مرة صورة جديدة 1.jpg وبعدها 2.jpg
class _Gallery implements ImagePickerService {
  int _count = 0;

  @override
  Future<ImageResult> pickFromGallery() async =>
      ImageSuccess('${++_count}.jpg');

  @override
  Future<ImageSuccess?> retrieveLostImage() async => null;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Suggestion _drug(String name) => Suggestion(id: name, name: name, score: 0.9);

OcrResult _result({
  String text = 'Rx Concor 5mg 1x1',
  List<String> drugs = const ['Concor 5mg', 'Augmentin 1g', 'Omez 20mg'],
  bool saved = true,
}) => OcrResult(
  text: text,
  suggestions: drugs.map(_drug).toList(),
  imageUrl: saved ? 'https://images.test/1' : null,
  imagePublicId: saved ? 'prescriptions/1' : null,
);

void main() {
  late FakePrescriptionRepository prescriptions;

  setUp(() => prescriptions = FakePrescriptionRepository());

  final manualField = find.byType(TextField);
  final done = find.text('متابعة بالاسم');
  const saved = 'صورة الروشتة محفوظة';

  Future<void> tap(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pump();
    await tester.tap(finder);
    // مش pumpAndSettle: دايرة التحميل مش بتقف
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  // بيفتح شاشة الطلب ويختار صورة من المعرض
  Future<void> open(WidgetTester tester, {double textScale = 1}) async {
    await tester.pumpWidget(
      MultiRepositoryProvider(
        providers: [
          RepositoryProvider<DrugRepository>.value(value: FakeDrugRepository()),
          RepositoryProvider<PrescriptionRepository>.value(
            value: prescriptions,
          ),
        ],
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
          home: SearchScreen(images: _Gallery()),
        ),
      ),
    );
    await tap(tester, find.text('صوّر الروشتة'));
    await tap(tester, find.text('اختار من المعرض'));
  }

  bool canFinish(WidgetTester tester) =>
      tester.widget<ElevatedButton>(find.byType(ElevatedButton)).enabled;

  // رجعنا لشاشة الطلب والاسم وصل
  void expectSent({required String typed, required String finalName}) {
    expect(find.byType(PrescriptionScreen), findsNothing);
    expect(
      (find.byType(TextField).evaluate().first.widget as TextField)
          .controller!
          .text,
      typed,
    );
    expect(
      find.descendant(
        of: find.byType(FinalNameField),
        matching: find.text(finalName),
      ),
      findsOneWidget,
    );
  }

  testWidgets('٣ أدوية: مفيش اختيار تلقائي، والمريض يختار واحد', (
    tester,
  ) async {
    prescriptions.results = {'1.jpg': _result()};
    await open(tester);
    expect(find.text('لقينا 3 أدوية في الروشتة'), findsOneWidget);
    expect(find.text('Rx Concor 5mg 1x1'), findsOneWidget);
    expect(find.byType(MedicineRadioTile), findsNWidgets(3));
    expect(find.text('مختار'), findsNothing);
    expect(canFinish(tester), isFalse);

    await tap(tester, find.text('Augmentin 1g'));
    await tap(tester, find.text('Omez 20mg'));
    expect(find.text('مختار'), findsOneWidget);
    await tap(tester, done);
    expectSent(typed: 'Omez 20mg', finalName: 'Omez 20mg');
    expect(find.text(saved), findsOneWidget);
  });

  testWidgets('اسم اتقرا غلط: المريض يعدّله', (tester) async {
    prescriptions.results = {'1.jpg': _result()};
    await open(tester);
    await tap(tester, find.text('Concor 5mg'));
    await tap(tester, find.text('تعديل'));
    await tester.enterText(manualField, 'Concor 10mg');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pump();
    await tap(tester, done);
    expectSent(typed: 'Concor 5mg', finalName: 'Concor 10mg');
  });

  testWidgets('شال علامة الإرفاق: الصورة ما تترفقش', (tester) async {
    prescriptions.results = {'1.jpg': _result()};
    await open(tester);
    await tap(tester, find.text('Concor 5mg'));
    await tap(tester, find.byType(Checkbox));
    await tap(tester, done);
    expect(find.text(saved), findsNothing);
  });

  testWidgets('السيرفر ما حفظش الصورة: مفيش خانة إرفاق', (tester) async {
    prescriptions.results = {
      '1.jpg': _result(text: '', drugs: [], saved: false),
    };
    await open(tester);
    expect(find.byType(Checkbox), findsNothing);
    expect(find.textContaining('هتتبعت مع الطلب'), findsNothing);
    await tester.enterText(manualField, 'Concor 5');
    await tester.pump();
    await tap(tester, done);
    expectSent(typed: 'Concor 5', finalName: 'Concor 5');
    expect(find.text(saved), findsNothing);
  });

  testWidgets('صورة مش واضحة: النصايح، والكتابة بالإيد مع الصورة', (
    tester,
  ) async {
    prescriptions.results = {'1.jpg': _result(text: '', drugs: [])};
    await open(tester);
    expect(find.text('الصورة مش واضحة كفاية'), findsOneWidget);
    expect(find.byType(PhotoTipsCard), findsOneWidget);
    expect(find.text('محفوظة'), findsOneWidget);
    expect(canFinish(tester), isFalse);

    await tester.enterText(manualField, 'Concor 5');
    await tester.pump();
    await tap(tester, done);
    expectSent(typed: 'Concor 5', finalName: 'Concor 5');
    expect(find.text(saved), findsOneWidget);
  });

  testWidgets('فيه كلام ومفيش أدوية: الكلام وخانة الكتابة', (tester) async {
    prescriptions.results = {'1.jpg': _result(drugs: [])};
    await open(tester);
    expect(find.byType(ExtractedTextBox), findsOneWidget);
    expect(find.text('الصورة مش واضحة كفاية'), findsNothing);
    expect(manualField, findsOneWidget);
  });

  testWidgets('المريض بيكتب والقراءة شغالة: اللي كتبه يفضل', (tester) async {
    final hold = prescriptions.hold['1.jpg'] = Completer<void>();
    prescriptions.results = {'1.jpg': _result()};
    await open(tester);
    expect(find.text('جاري قراءة الروشتة…'), findsOneWidget);
    await tester.enterText(manualField, 'Brufen');
    await tester.pump();
    expect(canFinish(tester), isTrue);

    hold.complete();
    await tester.pumpAndSettle();
    expect(find.byType(MedicineRadioTile), findsNWidgets(3));
    expect(find.text('Brufen'), findsOneWidget);
    expect(tester.testTextInput.hasAnyClients, isTrue); // الكيبورد لسه مفتوح
  });

  testWidgets('الخدمة واقفة: حاول تاني، أو يكمّل بالاسم', (tester) async {
    prescriptions
      ..error = const ApiException(ApiException.aiUnavailable)
      ..results = {'1.jpg': _result()};
    await open(tester);
    expect(
      find.text('مقدرناش نقرا الصورة دلوقتي. حاول تاني أو اكتب الاسم بنفسك.'),
      findsOneWidget,
    );
    await tester.enterText(manualField, 'Brufen');
    await tester.pump();
    expect(canFinish(tester), isTrue);

    prescriptions.error = null;
    await tap(tester, find.text('حاول تاني'));
    expect(prescriptions.calls, ['1.jpg', '1.jpg']);
    expect(find.byType(MedicineRadioTile), findsNWidgets(3));
  });

  for (final (code, message) in [
    (ApiException.fileTooLarge, 'الصورة أكبر من ٨ ميجا. اختار صورة تانية.'),
    (
      ApiException.unsupportedMediaType,
      'نوع الصورة مش مدعوم. اختار صورة JPEG أو PNG.',
    ),
    (
      ApiException.imageMissing,
      'مقدرناش نجيب الصورة. حاول تاني أو كمّل بالاسم.',
    ),
  ]) {
    testWidgets('مشكلة في الصورة نفسها: $code', (tester) async {
      prescriptions.error = ApiException(code);
      await open(tester);
      expect(find.text(message), findsOneWidget);
      expect(find.text('حاول تاني'), findsNothing);
      expect(find.text('صوّر تاني'), findsOneWidget);
    });
  }

  testWidgets('صوّر تاني: الصورة الجديدة تتقري والاسم المكتوب يفضل', (
    tester,
  ) async {
    prescriptions.results = {
      '1.jpg': _result(text: '', drugs: []),
      '2.jpg': _result(drugs: ['Concor 5mg']),
    };
    await open(tester);
    await tester.enterText(manualField, 'Brufen');
    await tester.pump();
    await tap(tester, find.text('صوّر تاني'));
    await tap(tester, find.text('اختار من المعرض'));
    expect(prescriptions.calls, ['1.jpg', '2.jpg']);
    expect(find.text('لقينا دواء واحد في الروشتة'), findsOneWidget);
    expect(find.text('Brufen'), findsOneWidget);
  });

  testWidgets('Android قفل التطبيق: الصورة والاختيار يرجعوا', (tester) async {
    prescriptions.results = {'1.jpg': _result()};
    await open(tester);
    await tap(tester, find.text('Concor 5mg'));
    await tap(tester, find.byType(Checkbox));

    await tester.restartAndRestore();
    await tester.pumpAndSettle();
    expect(find.text('مختار'), findsOneWidget);
    await tap(tester, done);
    expectSent(typed: 'Concor 5mg', finalName: 'Concor 5mg');
    expect(find.text(saved), findsNothing);
  });

  testWidgets('شاشة صغيرة وخط كبير: مفيش كلام بيخرج بره', (tester) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    prescriptions.results = {
      '1.jpg': _result(text: '', drugs: []),
      '2.jpg': _result(),
    };
    await open(tester, textScale: 2);
    expect(tester.takeException(), isNull);
    await tap(tester, find.text('صوّر تاني'));
    await tap(tester, find.text('اختار من المعرض'));
    await tap(tester, find.text('Augmentin 1g'));
    expect(tester.takeException(), isNull);
  });
}
