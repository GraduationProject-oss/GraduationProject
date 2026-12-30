import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/app.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/auth/presentation/screens/forgot_password_screen.dart';
import 'package:pharmafinder/features/auth/presentation/screens/login_screen.dart';
import 'package:pharmafinder/features/auth/presentation/screens/register_screen.dart';
import 'package:pharmafinder/features/requests/presentation/screens/my_requests_screen.dart';

import 'fake_auth_repository.dart';

void main() {
  late FakeAuthRepository repository;

  setUp(() => repository = FakeAuthRepository());

  Future<void> open(WidgetTester tester, {String? link}) async {
    tester.view.physicalSize = const Size(780, 1700); // مقاس التصميم
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(PharmaFinderApp(auth: repository));
    await tester.pumpAndSettle();
    if (link != null) {
      await tester.tap(find.text(link));
      await tester.pumpAndSettle();
    }
  }

  Finder field(int index) => find.byType(TextField).at(index);

  Future<void> scrollTo(WidgetTester tester, Finder target) async {
    await tester.scrollUntilVisible(
      target,
      100,
      scrollable: find
          .descendant(
            of: find.byType(ListView),
            matching: find.byType(Scrollable),
          )
          .first,
    );
    await tester.pumpAndSettle();
  }

  Future<void> tapButton(WidgetTester tester, String text) async {
    final button = find.widgetWithText(ElevatedButton, text);
    await scrollTo(tester, button);
    await tester.tap(button);
    await tester.pumpAndSettle();
  }

  bool enabled(WidgetTester tester, String text) => tester
      .widget<ElevatedButton>(find.widgetWithText(ElevatedButton, text))
      .enabled;

  group('تسجيل الدخول', () {
    Future<void> login(WidgetTester tester) async {
      await tester.enterText(field(0), '100 000 0001');
      await tester.enterText(field(1), 'password1');
      await tester.pump();
      await tapButton(tester, 'تسجيل الدخول');
    }

    testWidgets('بالموبايل', (tester) async {
      await open(tester);
      expect(enabled(tester, 'تسجيل الدخول'), isFalse);
      await login(tester);

      expect(repository.calls, [
        {'phone': '+201000000001', 'email': null},
      ]);
      expect(find.byType(MyRequestsScreen), findsOneWidget);
    });

    testWidgets('بالإيميل', (tester) async {
      await open(tester, link: 'البريد الإلكتروني');
      await tester.enterText(field(0), 'Mona@Example.com');
      await tester.enterText(field(1), 'password1');
      await tester.pump();
      await tapButton(tester, 'تسجيل الدخول');

      expect(repository.calls, [
        {'phone': null, 'email': 'mona@example.com'},
      ]);
    });

    testWidgets('رقم غلط: مفيش طلب للسيرفر', (tester) async {
      await open(tester);
      await tester.enterText(field(0), '123');
      await tester.enterText(field(1), 'password1');
      await tester.pump();
      await tapButton(tester, 'تسجيل الدخول');

      expect(find.textContaining('رقم موبايل مصري أو دولي'), findsOneWidget);
      expect(repository.calls, isEmpty);
    });

    for (final (code, message) in [
      (ApiException.unauthorized, 'كلمة المرور غير صحيحة.'),
      (ApiException.accountSuspended, 'الحساب ده موقوف مؤقتًا.'),
      (ApiException.notPatient, 'التطبيق ده للمرضى بس'),
      (ApiException.rateLimited, 'محاولات كثيرة.'),
      (ApiException.noConnection, 'مفيش اتصال بالإنترنت.'),
      (ApiException.internalError, 'تعذّر تسجيل الدخول.'),
    ]) {
      testWidgets('رسالة $code، واللي اتكتب يفضل', (tester) async {
        await open(tester);
        repository.error = ApiException(code);
        await login(tester);

        expect(find.textContaining(message), findsOneWidget);
        expect(find.text('100 000 0001'), findsOneWidget);
        expect(find.text('password1'), findsOneWidget);
        expect(enabled(tester, 'تسجيل الدخول'), isTrue);
      });
    }
  });

  group('Google', () {
    Future<void> tapGoogle(WidgetTester tester) async {
      await tester.tap(find.text('المتابعة باستخدام Google'));
      await tester.pumpAndSettle();
    }

    testWidgets('بيدخل على طول', (tester) async {
      await open(tester);
      await tapGoogle(tester);
      expect(find.byType(MyRequestsScreen), findsOneWidget);
    });

    testWidgets('لغى: رسالة، والرسالة تختفي لو نجح', (tester) async {
      await open(tester);
      repository.googleCancelled = true;
      await tapGoogle(tester);
      expect(find.textContaining('اتلغى الدخول بجوجل'), findsOneWidget);

      repository.googleCancelled = false;
      await tapGoogle(tester);
      expect(find.byType(MyRequestsScreen), findsOneWidget);
    });

    for (final (code, message) in [
      (ApiException.duplicateIdentifier, 'مسجّل بالفعل'),
      (ApiException.accountSuspended, 'موقوف مؤقتًا'),
      // مش رسالة «كلمة المرور غلط»
      (ApiException.unauthorized, 'تعذّر تسجيل الدخول.'),
      (ApiException.googleFailed, 'تعذّر تسجيل الدخول.'),
    ]) {
      testWidgets('رسالة $code', (tester) async {
        await open(tester);
        repository.error = ApiException(code);
        await tapGoogle(tester);
        expect(find.textContaining(message), findsOneWidget);
      });
    }
  });

  group('إنشاء حساب', () {
    Future<void> fill(
      WidgetTester tester, {
      String phone = '',
      String email = '',
      String password = 'password1',
    }) async {
      await open(tester, link: 'إنشاء حساب جديد');
      await tester.enterText(field(0), 'منى أحمد');
      await tester.enterText(field(1), phone);
      await tester.enterText(field(2), email);
      await tester.enterText(field(3), password);
      await tester.tap(find.byType(Checkbox));
      await tester.pumpAndSettle();
    }

    testWidgets('من غير الموافقة الزرار مقفول', (tester) async {
      await open(tester, link: 'إنشاء حساب جديد');
      expect(enabled(tester, 'إنشاء الحساب'), isFalse);
    });

    for (final (phone, email) in [
      ('01000000001', ''),
      ('', 'mona@example.com'),
    ]) {
      testWidgets('بواحد بس: "$phone$email"', (tester) async {
        await fill(tester, phone: phone, email: email);
        await tapButton(tester, 'إنشاء الحساب');

        expect(repository.calls, [
          {
            'fullName': 'منى أحمد',
            'phone': phone.isEmpty ? null : '+201000000001',
            'email': email.isEmpty ? null : email,
          },
        ]);
        expect(find.byType(MyRequestsScreen), findsOneWidget);
      });
    }

    testWidgets('من غير رقم ولا إيميل، وكلمة مرور قصيرة', (tester) async {
      await fill(tester, password: '1234');
      await tapButton(tester, 'إنشاء الحساب');

      expect(find.textContaining('رقم موبايل مصري أو دولي'), findsOneWidget);
      expect(find.text('٨ أحرف على الأقل'), findsNWidgets(2));
      expect(repository.calls, isEmpty);
    });

    testWidgets('رقم مكرر: يدخل بيه من غير ما يكتبه تاني', (tester) async {
      await fill(tester, phone: '01000000001');
      repository.error = const ApiException(
        ApiException.duplicateIdentifier,
        fields: {'phone'},
      );
      await tapButton(tester, 'إنشاء الحساب');
      expect(find.text('الرقم ده مسجّل بحساب تاني.'), findsOneWidget);

      final link = find.text('سجّل الدخول بالرقم ده بدلًا من ذلك');
      await tester.ensureVisible(link);
      await tester.pumpAndSettle();
      await tester.tap(link);
      await tester.pumpAndSettle();
      expect(find.byType(RegisterScreen), findsNothing);
      expect(find.text('+201000000001'), findsOneWidget);
    });

    testWidgets('إيميل مكرر: الخطأ على خانته', (tester) async {
      await fill(tester, phone: '01000000001', email: 'mona@example.com');
      repository.error = const ApiException(
        ApiException.duplicateIdentifier,
        fields: {'email'},
      );
      await tapButton(tester, 'إنشاء الحساب');

      expect(find.text('البريد ده مسجّل بحساب تاني.'), findsOneWidget);
      expect(find.text('الرقم ده مسجّل بحساب تاني.'), findsNothing);
    });
  });

  group('استرجاع كلمة المرور', () {
    final code = 'a1' * 24;

    Future<void> sendCode(WidgetTester tester) async {
      await open(tester, link: 'نسيت كلمة المرور؟');
      await tester.enterText(field(0), 'mona@example.com');
      await tapButton(tester, 'إرسال الكود');
    }

    Future<void> save(WidgetTester tester, {String? confirmation}) async {
      await tester.drag(find.byType(ListView), const Offset(0, 2000));
      await tester.pumpAndSettle();
      await tester.enterText(field(0), ' $code\n');
      await tester.enterText(field(1), 'newpassword1');
      await tester.enterText(field(2), confirmation ?? 'newpassword1');
      await tester.pump();
      await tapButton(tester, 'حفظ كلمة المرور الجديدة');
    }

    testWidgets('الكود وكلمة المرور، وبعدين شاشة الدخول', (tester) async {
      await sendCode(tester);
      await scrollTo(tester, find.text('الزرار هيشتغل بعد ما تكمّل الكود'));
      expect(enabled(tester, 'حفظ كلمة المرور الجديدة'), isFalse);
      await save(tester);

      expect(repository.calls, [
        {'email': 'mona@example.com'},
        {'email': 'mona@example.com', 'code': code, 'password': 'newpassword1'},
      ]);
      expect(find.textContaining('أي جهاز كان داخل'), findsOneWidget);
      await tapButton(tester, 'تسجيل الدخول');
      expect(find.byType(ForgotPasswordScreen), findsNothing);
      expect(find.byType(LoginScreen), findsOneWidget);
    });

    testWidgets('كلمتين مختلفتين: مفيش طلب', (tester) async {
      await sendCode(tester);
      await save(tester, confirmation: 'other');

      expect(find.text('كلمتا المرور مش متطابقتين.'), findsOneWidget);
      expect(repository.calls, hasLength(1));
    });

    testWidgets('كود منتهي، وكود جديد بعد دقيقة', (tester) async {
      await sendCode(tester);
      repository.error = const ApiException(ApiException.unauthorized);
      await save(tester);
      expect(find.textContaining('اطلب كود جديد.'), findsOneWidget);
      expect(find.text('إرسال كود تاني'), findsNothing);

      repository.error = null;
      await tester.pump(const Duration(minutes: 1));
      await tester.pumpAndSettle();
      final resend = find.text('إرسال كود تاني');
      await tester.ensureVisible(resend);
      await tester.pumpAndSettle();
      await tester.tap(resend);
      await tester.pumpAndSettle();
      expect(repository.calls.last, {'email': 'mona@example.com'});
      expect(find.text('تقدر تطلب كود جديد بعد 01:00'), findsOneWidget);
    });

    testWidgets('السيرفر مش بيبعت إيميلات', (tester) async {
      repository = FakeAuthRepository();
      await open(tester, link: 'نسيت كلمة المرور؟');
      repository.error = const ApiException(
        ApiException.internalError,
        status: 503,
      );
      await tester.enterText(field(0), 'mona@example.com');
      await tapButton(tester, 'إرسال الكود');
      expect(find.textContaining('إرسال البريد مش متاح'), findsOneWidget);
    });

    testWidgets('Android قفل التطبيق وهو بيجيب الكود', (tester) async {
      await sendCode(tester);
      await tester.enterText(field(0), code);
      await tester.pump();
      await tester.restartAndRestore();
      await tester.pumpAndSettle();

      expect(find.text('اكتب الكود اللي وصلك'), findsOneWidget);
      expect(find.textContaining('mona@example.com'), findsOneWidget);
      expect(find.text(code), findsNothing); // الكود مش بيتحفظ
    });
  });

  group('الجلسة انتهت', () {
    Future<void> end(WidgetTester tester, String code) async {
      repository.saved = patient;
      await open(tester);
      repository.ended.add(code);
      await tester.pumpAndSettle();
    }

    testWidgets('رسالة، والزرار بيقفلها', (tester) async {
      await end(tester, ApiException.unauthorized);
      expect(find.text('جلستك انتهت'), findsOneWidget);
      expect(find.textContaining('هنرجّعك'), findsOneWidget);

      await tester.tap(find.text('دخول بحساب تاني'));
      await tester.pumpAndSettle();
      expect(find.text('جلستك انتهت'), findsNothing);
      expect(find.byType(LoginScreen), findsOneWidget);
    });

    testWidgets('بسبب إيقاف الحساب', (tester) async {
      await end(tester, ApiException.accountSuspended);
      expect(find.textContaining('موقوف مؤقتًا'), findsOneWidget);
      expect(find.text('جلستك انتهت'), findsNothing);
    });
  });

  testWidgets('شاشة صغيرة وخط كبير: مفيش كلام بيتقص', (tester) async {
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.platformDispatcher.clearAllTestValues);
    for (final link in ['إنشاء حساب جديد', 'نسيت كلمة المرور؟']) {
      await tester.pumpWidget(const SizedBox());
      tester.view.physicalSize = const Size(320, 568);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(PharmaFinderApp(auth: FakeAuthRepository()));
      await tester.pumpAndSettle();
      await scrollTo(tester, find.text(link));
      await tester.tap(find.text(link));
      await tester.pumpAndSettle();
      expect(find.byType(LoginScreen), findsNothing);
    }
  });
}
