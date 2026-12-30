import 'package:geolocator/geolocator.dart';

// العقد اللي الشاشات بتكلّمه — مش بيعرف حاجة عن geolocator
abstract class LocationService {
  // بيرجع نجاح أو فشل، وعمره ما بيرمي exception للشاشة
  Future<LocationResult> getCurrentLocation();

  // بيفتح صفحة الإعدادات اللي بتحل سبب الفشل
  Future<bool> openSettingsFor(LocationFailureReason reason);
}

// النتيجة: يا LocationSuccess يا LocationFailure، مفيش احتمال تالت
sealed class LocationResult {
  const LocationResult();
}

class LocationSuccess extends LocationResult {
  const LocationSuccess({required this.latitude, required this.longitude});

  final double latitude;
  final double longitude;
}

class LocationFailure extends LocationResult {
  const LocationFailure(this.reason);

  final LocationFailureReason reason;
}

// نص الإذن من التصميم، وآخر رسالتين مؤقتين لحد ما الـ UX يوافق
enum LocationFailureReason {
  permissionDenied('إذن الموقع مقفول'),
  permissionDeniedForever('إذن الموقع مقفول'),
  serviceDisabled('الموقع مقفول على الموبايل. شغّله وحاول تاني.'),
  unknown('مقدرناش نحدد موقعك. حاول تاني.');

  const LocationFailureReason(this.message);

  final String message;

  // الأسباب اللي حلها من الإعدادات، مش من «حاول تاني»
  bool get needsSettings =>
      this == LocationFailureReason.permissionDeniedForever ||
      this == LocationFailureReason.serviceDisabled;
}

// التنفيذ الحقيقي باستخدام geolocator
class GeolocatorLocationService implements LocationService {
  // geolocator بيتبعت من بره في الاختبارات بس
  GeolocatorLocationService({GeolocatorPlatform? geolocator})
    : _geolocator = geolocator ?? GeolocatorPlatform.instance;

  final GeolocatorPlatform _geolocator;

  static const LocationSettings _settings = LocationSettings(
    accuracy: LocationAccuracy.high,
    timeLimit: Duration(seconds: 15),
  );

  @override
  Future<LocationResult> getCurrentLocation() async {
    try {
      // 1) الـ GPS شغال؟
      if (!await _geolocator.isLocationServiceEnabled()) {
        return const LocationFailure(LocationFailureReason.serviceDisabled);
      }

      // 2) معانا إذن؟ لو لأ نطلبه
      var permission = await _geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await _geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied) {
        return const LocationFailure(LocationFailureReason.permissionDenied);
      }
      if (permission == LocationPermission.deniedForever) {
        return const LocationFailure(
          LocationFailureReason.permissionDeniedForever,
        );
      }

      // 3) نجيب المكان
      final position = await _geolocator.getCurrentPosition(
        locationSettings: _settings,
      );
      return LocationSuccess(
        latitude: position.latitude,
        longitude: position.longitude,
      );
    } on LocationServiceDisabledException {
      return const LocationFailure(LocationFailureReason.serviceDisabled);
    } on PermissionDeniedException {
      return const LocationFailure(LocationFailureReason.permissionDenied);
    } on Exception {
      // من غير print: تفاصيل الموقع ما تتسجلش في الـ logs
      return const LocationFailure(LocationFailureReason.unknown);
    }
  }

  @override
  Future<bool> openSettingsFor(LocationFailureReason reason) {
    return reason == LocationFailureReason.serviceDisabled
        ? _geolocator.openLocationSettings()
        : _geolocator.openAppSettings();
  }
}
