import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:geolocator/geolocator.dart';
import 'package:pharmafinder/core/services/location_service.dart';

// موبايل وهمي: بنتحكم في رده عشان نجرب كل حالة
class _FakeGeolocator extends GeolocatorPlatform {
  bool serviceEnabled = true;
  LocationPermission current = LocationPermission.whileInUse;
  LocationPermission afterRequest = LocationPermission.whileInUse;
  Exception? error;

  int permissionRequests = 0;
  int positionRequests = 0;
  String? openedSettings;

  @override
  Future<bool> isLocationServiceEnabled() async => serviceEnabled;

  @override
  Future<LocationPermission> checkPermission() async => current;

  @override
  Future<LocationPermission> requestPermission() async {
    permissionRequests++;
    return afterRequest;
  }

  @override
  Future<Position> getCurrentPosition({
    LocationSettings? locationSettings,
  }) async {
    positionRequests++;
    if (error != null) throw error!;
    return Position(
      latitude: 26.5569,
      longitude: 31.6948,
      timestamp: DateTime.utc(2026),
      accuracy: 5,
      altitude: 0,
      altitudeAccuracy: 0,
      heading: 0,
      headingAccuracy: 0,
      speed: 0,
      speedAccuracy: 0,
    );
  }

  @override
  Future<bool> openAppSettings() async {
    openedSettings = 'app';
    return true;
  }

  @override
  Future<bool> openLocationSettings() async {
    openedSettings = 'location';
    return true;
  }
}

void main() {
  late _FakeGeolocator phone;
  late LocationService service;

  setUp(() {
    phone = _FakeGeolocator();
    service = GeolocatorLocationService(geolocator: phone);
  });

  Future<void> expectFailure(LocationFailureReason reason) async {
    final result = await service.getCurrentLocation();
    expect(
      result,
      isA<LocationFailure>().having((f) => f.reason, 'reason', reason),
    );
  }

  test('معاه إذن: بيرجع المكان من غير ما يسأل تاني', () async {
    final result = await service.getCurrentLocation();

    expect(
      result,
      isA<LocationSuccess>()
          .having((s) => s.latitude, 'latitude', 26.5569)
          .having((s) => s.longitude, 'longitude', 31.6948),
    );
    expect(phone.permissionRequests, 0);
  });

  test('المريض وافق لما سألناه: بيرجع المكان', () async {
    phone.current = LocationPermission.denied;

    expect(await service.getCurrentLocation(), isA<LocationSuccess>());
    expect(phone.permissionRequests, 1);
  });

  test('المريض رفض: permissionDenied ومن غير قراءة المكان', () async {
    phone
      ..current = LocationPermission.denied
      ..afterRequest = LocationPermission.denied;

    await expectFailure(LocationFailureReason.permissionDenied);
    expect(phone.positionRequests, 0);
  });

  test('مرفوض نهائيًا: permissionDeniedForever', () async {
    phone
      ..current = LocationPermission.denied
      ..afterRequest = LocationPermission.deniedForever;

    await expectFailure(LocationFailureReason.permissionDeniedForever);
    expect(phone.positionRequests, 0);
  });

  test('الـ GPS مقفول: serviceDisabled ومن غير طلب إذن', () async {
    phone
      ..serviceEnabled = false
      ..current = LocationPermission.denied;

    await expectFailure(LocationFailureReason.serviceDisabled);
    expect(phone.permissionRequests, 0);
  });

  test('الأخطاء أثناء القراءة بتتحول لأسباب واضحة', () async {
    phone.error = TimeoutException('slow');
    await expectFailure(LocationFailureReason.unknown);

    phone.error = const LocationServiceDisabledException();
    await expectFailure(LocationFailureReason.serviceDisabled);

    phone.error = const PermissionDeniedException('denied');
    await expectFailure(LocationFailureReason.permissionDenied);

    phone.error = Exception('other');
    await expectFailure(LocationFailureReason.unknown);
  });

  test('كل سبب بيفتح صفحة الإعدادات الصح', () async {
    await service.openSettingsFor(LocationFailureReason.serviceDisabled);
    expect(phone.openedSettings, 'location');

    await service.openSettingsFor(
      LocationFailureReason.permissionDeniedForever,
    );
    expect(phone.openedSettings, 'app');
  });
}
