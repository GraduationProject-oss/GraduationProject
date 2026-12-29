import 'package:pharmafinder/core/network/auth_interceptor.dart';
import 'package:pharmafinder/core/network/dio_client.dart';
import 'package:pharmafinder/core/services/google_sign_in_service.dart';
import 'package:pharmafinder/core/services/image_picker_service.dart';
import 'package:pharmafinder/core/services/launcher_service.dart';
import 'package:pharmafinder/core/services/location_service.dart';
import 'package:pharmafinder/core/storage/secure_storage.dart';
import 'package:pharmafinder/features/auth/data/datasources/auth_remote_data_source.dart';
import 'package:pharmafinder/features/auth/data/repositories/auth_repository_impl.dart';
import 'package:pharmafinder/features/auth/domain/repositories/auth_repository.dart';
import 'package:pharmafinder/features/requests/data/datasources/requests_mock_data_source.dart';
import 'package:pharmafinder/features/requests/data/repositories/requests_repository_impl.dart';
import 'package:pharmafinder/features/requests/domain/repositories/requests_repository.dart';

// مؤقت: هنا بنعمل الـ objects مرة واحدة للتطبيق كله (هنستبدله بـ get_it بعدين)
// لما الـ API يجهز: هنغيّر RequestsMockDataSource() هنا بس
final RequestsRepository requestsRepository = RequestsRepositoryImpl(
  RequestsMockDataSource(),
);

// خدمات الموبايل
final LocationService locationService = GeolocatorLocationService();
final ImagePickerService imagePickerService = DeviceImagePickerService();
final LauncherService launcherService = UrlLauncherService();

// الحسابات
final AuthRepository authRepository = _createAuthRepository();

AuthRepository _createAuthRepository() {
  const storage = SessionStorage();
  final publicDio = createDio();
  final apiDio = createDio();
  final remote = AuthRemoteDataSource(publicDio: publicDio, apiDio: apiDio);
  final interceptor = AuthInterceptor(
    storage: storage,
    refresh: (token) async => (await remote.refresh(token)).tokens,
    retryDio: publicDio,
  );
  apiDio.interceptors.add(interceptor);
  return AuthRepositoryImpl(
    remote: remote,
    storage: storage,
    interceptor: interceptor,
    google: DeviceGoogleSignInService(),
  );
}
