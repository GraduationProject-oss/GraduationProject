import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/core/services/launcher_service.dart';
import 'package:pharmafinder/features/request_details/presentation/widgets/contact_buttons.dart';

class _FakeLauncher implements LauncherService {
  LaunchResult callResult = const LaunchSuccess();
  LaunchResult whatsAppResult = const LaunchSuccess();
  final opened = <String>[];

  @override
  Future<LaunchResult> call(String phone) async {
    opened.add('call $phone');
    return callResult;
  }

  @override
  Future<LaunchResult> openWhatsApp(String phone) async {
    opened.add('whatsapp $phone');
    return whatsAppResult;
  }
}

void main() {
  late _FakeLauncher launcher;

  Future<void> open(
    WidgetTester tester, {
    String? phone = '+201000000101',
  }) async {
    launcher = _FakeLauncher();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ContactButtons(
            phone: phone,
            whatsapp: '+201000000102',
            launcher: launcher,
          ),
        ),
      ),
    );
  }

  testWidgets('كل زرار بيفتح رقمه', (tester) async {
    await open(tester);
    await tester.tap(find.byTooltip('اتصال'));
    await tester.tap(find.byTooltip('واتساب'));
    await tester.pumpAndSettle();

    expect(launcher.opened, ['call +201000000101', 'whatsapp +201000000102']);
    expect(find.byType(SnackBar), findsNothing);
  });

  testWidgets('واتساب مش متسطب: السبب وزرار اتصال', (tester) async {
    await open(tester);
    launcher.whatsAppResult = const LaunchFailure(
      LaunchFailureReason.whatsAppMissing,
    );
    await tester.tap(find.byTooltip('واتساب'));
    await tester.pumpAndSettle();

    expect(find.textContaining('واتساب مش متسطب'), findsOneWidget);
    await tester.tap(find.widgetWithText(SnackBarAction, 'اتصال'));
    await tester.pumpAndSettle();
    expect(launcher.opened.last, 'call +201000000101');
  });

  testWidgets('مفيش رقم: زرار الاتصال مش موجود', (tester) async {
    await open(tester, phone: null);
    expect(find.byTooltip('اتصال'), findsNothing);

    launcher.whatsAppResult = const LaunchFailure(
      LaunchFailureReason.whatsAppMissing,
    );
    await tester.tap(find.byTooltip('واتساب'));
    await tester.pumpAndSettle();

    expect(
      find.text(LaunchFailureReason.whatsAppMissing.message),
      findsOneWidget,
    );
    expect(find.byType(SnackBarAction), findsNothing);
  });

  testWidgets('الاتصال ما فتحش: السبب يظهر', (tester) async {
    await open(tester);
    launcher.callResult = const LaunchFailure(LaunchFailureReason.unknown);
    await tester.tap(find.byTooltip('اتصال'));
    await tester.pumpAndSettle();

    expect(find.text(LaunchFailureReason.unknown.message), findsOneWidget);
  });
}
