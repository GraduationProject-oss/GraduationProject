import 'package:google_sign_in/google_sign_in.dart';
import 'package:pharmafinder/core/network/api_exception.dart';

// العقد اللي الـ repository بيكلّمه — مش بيعرف حاجة عن google_sign_in
abstract class GoogleSignInService {
  // تصريح من Google بيتأكد منه السيرفر، أو null لو المريض لغى
  Future<String?> getIdToken();

  // عشان المرة الجاية يختار الحساب من الأول
  Future<void> signOut();
}

class DeviceGoogleSignInService implements GoogleSignInService {
  // الـ ID بتاع الـ Web client (مش سري). السيرفر بيقارنه بـ
  // GOOGLE_CLIENT_ID_ANDROID
  static const _serverClientId =
      '728782463122-afs10j940e37i2e390alio8teve5d97u.apps.googleusercontent.com';

  final _google = GoogleSignIn.instance;

  // لازم يتعمل مرة واحدة بس قبل أي استخدام
  late final Future<void> _ready = _google.initialize(
    serverClientId: _serverClientId,
  );

  @override
  Future<String?> getIdToken() async {
    try {
      await _ready;
      final account = await _google.authenticate();
      final idToken = account.authentication.idToken;
      if (idToken == null) throw const ApiException(ApiException.googleFailed);
      return idToken;
    } on GoogleSignInException catch (error) {
      if (error.code == GoogleSignInExceptionCode.canceled) return null;
      throw const ApiException(ApiException.googleFailed);
    }
  }

  @override
  Future<void> signOut() async {
    try {
      await _ready;
      await _google.signOut();
    } on GoogleSignInException {
      return; // الجلسة بتاعتنا اتقفلت خلاص، فمش هنوقف الخروج
    }
  }
}
