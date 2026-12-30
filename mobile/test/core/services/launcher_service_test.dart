import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/core/services/launcher_service.dart';

void main() {
  const phone = '+201000000101';

  late List<String> opened;
  late Future<bool> Function() respond;
  late LauncherService service;

  setUp(() {
    opened = [];
    respond = () async => true;
    service = UrlLauncherService(
      launch: (uri) {
        opened.add(uri.toString());
        return respond();
      },
    );
  });

  Matcher failsWith(LaunchFailureReason reason) =>
      isA<LaunchFailure>().having((f) => f.reason, 'reason', reason);

  test('الاتصال بيفتح الرقم الصح', () async {
    expect(await service.call(phone), isA<LaunchSuccess>());
    expect(opened, ['tel:+201000000101']);
  });

  test('الواتساب بيفتح الرقم الصح من غير +', () async {
    expect(await service.openWhatsApp(phone), isA<LaunchSuccess>());
    expect(opened, ['whatsapp://send?phone=201000000101']);
  });

  test('التطبيق مش موجود على Android', () async {
    respond = () async => throw PlatformException(code: 'ACTIVITY_NOT_FOUND');

    expect(
      await service.openWhatsApp(phone),
      failsWith(LaunchFailureReason.whatsAppMissing),
    );
    expect(await service.call(phone), failsWith(LaunchFailureReason.unknown));
  });

  test('التطبيق مش موجود على iPhone', () async {
    respond = () async => false;

    expect(
      await service.openWhatsApp(phone),
      failsWith(LaunchFailureReason.whatsAppMissing),
    );
    expect(await service.call(phone), failsWith(LaunchFailureReason.unknown));
  });

  test('خطأ تاني في الواتساب مش معناه إنه مش متسطب', () async {
    respond = () async => throw PlatformException(code: 'NO_ACTIVITY');

    expect(
      await service.openWhatsApp(phone),
      failsWith(LaunchFailureReason.unknown),
    );
  });

  test('رقم غير صحيح: مفيش تطبيق بيتفتح', () async {
    for (final bad in ['', '01000000101', '*#06#', '+20100&text=hi']) {
      expect(await service.call(bad), failsWith(LaunchFailureReason.unknown));
      expect(
        await service.openWhatsApp(bad),
        failsWith(LaunchFailureReason.unknown),
      );
    }
    expect(opened, isEmpty);
  });
}
