import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:pharmafinder/app.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/core/router/routes.dart';
import 'package:pharmafinder/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:pharmafinder/features/auth/presentation/screens/login_screen.dart';
import 'package:pharmafinder/features/request_details/presentation/screens/request_details_screen.dart';
import 'package:pharmafinder/features/requests/presentation/screens/my_requests_screen.dart';

import '../profile/fake_profile_repository.dart';
import 'fake_auth_repository.dart';

void main() {
  late FakeAuthRepository repository;
  final profile = FakeProfileRepository(patient);

  Future<void> open(WidgetTester tester) async {
    await tester.pumpWidget(
      PharmaFinderApp(auth: repository, profile: profile),
    );
    await tester.pumpAndSettle();
  }

  BuildContext at(WidgetTester tester, Type screen) =>
      tester.element(find.byType(screen));

  Future<void> login(WidgetTester tester) async {
    await at(tester, LoginScreen).read<AuthCubit>().login(password: 'x');
    await tester.pumpAndSettle();
  }

  setUp(() => repository = FakeAuthRepository());

  testWidgets('من غير دخول: الشاشات الداخلية مقفولة', (tester) async {
    await open(tester);
    expect(find.byType(LoginScreen), findsOneWidget);

    for (final route in [Routes.requests, Routes.profile, Routes.newRequest]) {
      GoRouter.of(at(tester, LoginScreen)).go(route);
      await tester.pumpAndSettle();
      expect(find.byType(LoginScreen), findsOneWidget);
    }

    await login(tester);
    expect(find.byType(MyRequestsScreen), findsOneWidget);
  });

  testWidgets('جلسة محفوظة: يدخل على طول', (tester) async {
    repository.saved = patient;
    await open(tester);

    expect(find.byType(MyRequestsScreen), findsOneWidget);
  });

  testWidgets('مفيش نت: السبب وحاول تاني، من غير ما يخرج', (tester) async {
    repository
      ..saved = patient
      ..error = const ApiException(ApiException.noConnection);
    await open(tester);
    expect(find.textContaining('مفيش اتصال بالإنترنت'), findsOneWidget);

    repository.error = null;
    await tester.tap(find.text('حاول تاني'));
    await tester.pumpAndSettle();
    expect(find.byType(MyRequestsScreen), findsOneWidget);
  });

  testWidgets('خروج ودخول بحساب تاني: بياناته هو اللي تظهر', (tester) async {
    repository.saved = patient;
    await open(tester);
    await tester.tap(find.text('حسابي'));
    await tester.pumpAndSettle();
    expect(find.text('منى أحمد'), findsWidgets);

    await tester.tap(find.text('تسجيل الخروج'));
    await tester.pumpAndSettle();
    expect(find.byType(LoginScreen), findsOneWidget);
    expect(repository.saved, isNull);

    repository.next = otherPatient;
    profile.user = otherPatient;
    await login(tester);
    await tester.tap(find.text('حسابي'));
    await tester.pumpAndSettle();
    expect(find.text('علي حسن'), findsWidgets);
    expect(find.text('منى أحمد'), findsNothing);
  });

  group('الجلسة انتهت وهو فاتح طلب', () {
    Future<void> expireOnRequest(WidgetTester tester) async {
      repository.saved = patient;
      await open(tester);
      GoRouter.of(
        at(tester, MyRequestsScreen),
      ).go(Routes.requestDetails('request-1'));
      await tester.pumpAndSettle();
      expect(find.byType(RequestDetailsScreen), findsOneWidget);

      repository.ended.add(ApiException.unauthorized);
      await tester.pumpAndSettle();
      expect(find.byType(LoginScreen), findsOneWidget);
    }

    testWidgets('نفس المريض يرجع لنفس الطلب', (tester) async {
      await expireOnRequest(tester);
      await login(tester);
      expect(find.byType(RequestDetailsScreen), findsOneWidget);
    });

    testWidgets('مريض تاني ما يشوفش طلب اللي قبله', (tester) async {
      await expireOnRequest(tester);
      repository.next = otherPatient;
      await login(tester);
      expect(find.byType(RequestDetailsScreen), findsNothing);
      expect(find.byType(MyRequestsScreen), findsOneWidget);
    });
  });
}
