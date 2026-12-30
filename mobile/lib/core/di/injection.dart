import 'package:dio/dio.dart';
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
import 'package:pharmafinder/features/medication_search/data/datasources/drug_remote_data_source.dart';
import 'package:pharmafinder/features/medication_search/data/repositories/drug_repository_impl.dart';
import 'package:pharmafinder/features/medication_search/domain/repositories/drug_repository.dart';
import 'package:pharmafinder/features/prescription/data/datasources/ocr_remote_data_source.dart';
import 'package:pharmafinder/features/prescription/data/repositories/prescription_repository_impl.dart';
import 'package:pharmafinder/features/prescription/domain/repositories/prescription_repository.dart';
import 'package:pharmafinder/features/profile/data/datasources/profile_remote_data_source.dart';
import 'package:pharmafinder/features/profile/data/repositories/profile_repository_impl.dart';
import 'package:pharmafinder/features/profile/domain/repositories/profile_repository.dart';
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

// الاتصال بالسيرفر: _publicDio من غير token، و _apiDio للي مسجل دخول
const _storage = SessionStorage();
final Dio _publicDio = createDio();
final Dio _apiDio = createDio()..interceptors.add(_interceptor);
final AuthRemoteDataSource _authRemote = AuthRemoteDataSource(
  publicDio: _publicDio,
  apiDio: _apiDio,
);
final AuthInterceptor _interceptor = AuthInterceptor(
  storage: _storage,
  refresh: (token) async => (await _authRemote.refresh(token)).tokens,
  retryDio: _publicDio,
);

// الحسابات
final AuthRepository authRepository = AuthRepositoryImpl(
  remote: _authRemote,
  storage: _storage,
  interceptor: _interceptor,
  google: DeviceGoogleSignInService(),
);

// بيانات المريض
final ProfileRepository profileRepository = ProfileRepositoryImpl(
  ProfileRemoteDataSource(_apiDio),
);

// البحث عن الأدوية
final DrugRepository drugRepository = DrugRepositoryImpl(
  DrugRemoteDataSource(_apiDio),
);

// قراءة صورة الروشتة
final PrescriptionRepository prescriptionRepository =
    PrescriptionRepositoryImpl(OcrRemoteDataSource(_apiDio));
