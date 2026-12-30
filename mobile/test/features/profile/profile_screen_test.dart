import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/app.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/auth/domain/entities/user.dart';
import 'package:pharmafinder/features/auth/presentation/screens/login_screen.dart';

import '../auth/fake_auth_repository.dart';
import 'fake_profile_repository.dart';

void main() {
  late FakeProfileRepository profile;

  setUp(() {
    profile = FakeProfileRepository(
      const User(
        id: 'user-1',
        fullName: 'ياسا جابر',
        phone: '+201000000001',
        email: 'yasa@example.com',
      ),
    );
  });

  Future<void> open(WidgetTester tester) async {
    tester.view.physicalSize = const Size(780, 1700); // مقاس التصميم
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      PharmaFinderApp(
        auth: FakeAuthRepository(saved: patient),
        profile: profile,
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('حسابي'));
    await tester.pumpAndSettle();
  }

  final name = find.byType(TextField).at(0);
  final email = find.byType(TextField).at(1);
  final phone = find.byType(TextField).at(2);

  Future<void> edit(WidgetTester tester, Finder field, String text) async {
    await tester.enterText(field, text);
    await tester.pump();
  }

  Future<void> tap(WidgetTester tester, String text) async {
    await tester.ensureVisible(find.text(text));
    await tester.pumpAndSettle();
    await tester.tap(find.text(text));
    await tester.pumpAndSettle();
  }

  testWidgets('الزراير بتظهر مع التعديل بس، والإلغاء بيرجّع', (tester) async {
    await open(tester);
    expect(find.text('yasa@example.com'), findsOneWidget);
    expect(find.text('حفظ التغييرات'), findsNothing);

    await edit(tester, name, 'اسم تاني');
    expect(find.text('حفظ التغييرات'), findsOneWidget);

    await tap(tester, 'إلغاء');
    expect(find.text('ياسا جابر'), findsNWidgets(2)); // فوق وفي الخانة
    expect(find.text('حفظ التغييرات'), findsNothing);
    expect(profile.updates, 0);
  });

  testWidgets('الحفظ: القيم المؤكدة تظهر', (tester) async {
    await open(tester);
    await edit(tester, name, ' ياسا جابر محمود ');
    await edit(tester, email, 'New@Example.com');
    await edit(tester, phone, '01111111111');
    await tap(tester, 'حفظ التغييرات');

    expect(profile.user.phone, '+201111111111');
    expect(find.text('ياسا جابر محمود'), findsNWidgets(2));
    expect(find.text('new@example.com'), findsOneWidget);
    expect(find.text('حفظ التغييرات'), findsNothing);
  });

  testWidgets('أثناء الحفظ: الزرار والخانات مقفولين', (tester) async {
    await open(tester);
    await edit(tester, name, 'اسم تاني');
    profile.hold = Completer();
    await tester.tap(find.text('حفظ التغييرات'));
    await tester.pump();

    final button = find.widgetWithText(ElevatedButton, 'جاري الحفظ…');
    expect(tester.widget<ElevatedButton>(button).enabled, isFalse);
    expect(tester.widget<TextField>(name).readOnly, isTrue);

    profile.hold!.complete();
    await tester.pumpAndSettle();
    expect(profile.updates, 1);
  });

  for (final (field, message) in [
    ('email', 'البريد ده مربوط بحساب تاني. جرّب بريد مختلف.'),
    ('phone', 'الرقم ده مربوط بحساب تاني. جرّب رقم مختلف.'),
  ]) {
    testWidgets('مكرر: $field، واللي اتكتب يفضل', (tester) async {
      await open(tester);
      await edit(tester, email, 'taken@example.com');
      profile.error = ApiException(
        ApiException.duplicateIdentifier,
        fields: {field},
      );
      await tap(tester, 'حفظ التغييرات');

      expect(find.text(message), findsOneWidget);
      expect(find.text('taken@example.com'), findsOneWidget);
      expect(find.byType(SnackBar), findsNothing);
    });
  }

  testWidgets('النت فاصل: اللي اتكتب يفضل، وإعادة المحاولة', (tester) async {
    await open(tester);
    await edit(tester, name, 'اسم تاني');
    profile.error = const ApiException(ApiException.noConnection);
    await tap(tester, 'حفظ التغييرات');

    expect(find.textContaining('الاتصال بالنت فاصل'), findsOneWidget);
    expect(find.text('مش محفوظ'), findsOneWidget);
    expect(find.text('إعادة الحفظ'), findsOneWidget);
    expect(find.text('اسم تاني'), findsOneWidget);
    expect(find.text('ياسا جابر'), findsOneWidget); // المؤكد لسه فوق

    profile.error = null;
    await tester.tap(find.text('إعادة المحاولة'));
    await tester.pumpAndSettle();
    expect(profile.user.fullName, 'اسم تاني');
    expect(find.text('مش محفوظ'), findsNothing);
  });

  testWidgets('قيم غلط: مفيش طلب للسيرفر', (tester) async {
    await open(tester);
    await edit(tester, name, ' ');
    await edit(tester, email, 'yasa');
    await edit(tester, phone, '12');
    await tap(tester, 'حفظ التغييرات');

    expect(find.text('اكتب اسمك بالكامل.'), findsOneWidget);
    expect(find.text('اكتب بريد إلكتروني صحيح.'), findsOneWidget);
    expect(
      find.text('اكتب رقم موبايل مصري أو دولي بكود البلد.'),
      findsOneWidget,
    );
    expect(profile.updates, 0);
  });

  testWidgets('مسح الإيميل والموبايل: رفض السيرفر بيتشرح', (tester) async {
    await open(tester);
    await edit(tester, email, '');
    await edit(tester, phone, '');
    profile.error = const ApiException(ApiException.validationError);
    await tap(tester, 'حفظ التغييرات');
    expect(find.textContaining('بريد إلكتروني صحيح أو رقم'), findsOneWidget);
  });

  testWidgets('التحميل فشل: حاول تاني، ويقدر يخرج', (tester) async {
    profile.error = const ApiException(ApiException.internalError);
    await open(tester);
    expect(find.text('تعذّر تحميل حسابك.'), findsOneWidget);
    expect(find.text('تسجيل الخروج'), findsOneWidget);

    profile.error = null;
    await tap(tester, 'حاول تاني');
    expect(find.text('ياسا جابر'), findsNWidgets(2));

    await tap(tester, 'تسجيل الخروج');
    expect(find.byType(LoginScreen), findsOneWidget);
  });

  testWidgets('خط كبير: مفيش كلام بيخرج بره الشاشة', (tester) async {
    await open(tester);
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.platformDispatcher.clearAllTestValues);
    await tester.pumpAndSettle();
    await edit(tester, name, 'اسم تاني');
    expect(find.text('حفظ التغييرات', skipOffstage: false), findsOneWidget);
  });
}
