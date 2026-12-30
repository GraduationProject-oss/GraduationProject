import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/app.dart';
import 'package:pharmafinder/core/router/routes.dart';
import 'package:pharmafinder/core/services/image_picker_service.dart';
import 'package:pharmafinder/core/services/location_service.dart';
import 'package:go_router/go_router.dart';
import 'package:pharmafinder/features/medication_search/domain/repositories/drug_repository.dart';
import 'package:pharmafinder/features/medication_search/presentation/screens/search_screen.dart';
import 'package:pharmafinder/features/prescription/domain/repositories/prescription_repository.dart';
import 'package:pharmafinder/features/prescription/presentation/screens/prescription_screen.dart';
import 'package:pharmafinder/features/requests/presentation/screens/my_requests_screen.dart';

import 'auth/fake_auth_repository.dart';
import 'medication_search/fake_drug_repository.dart';
import 'prescription/fake_prescription_repository.dart';

class _FakeImages implements ImagePickerService {
  ImageResult camera = const ImageSuccess('photo.jpg');
  ImageResult gallery = const ImageSuccess('gallery.jpg');
  ImageSuccess? lost;
  int settingsOpened = 0;

  @override
  Future<ImageResult> takePhoto() async => camera;

  @override
  Future<ImageResult> pickFromGallery() async => gallery;

  @override
  Future<ImageSuccess?> retrieveLostImage() async => lost;

  @override
  Future<bool> openSettings() async {
    settingsOpened++;
    return true;
  }
}

class _FakeLocation implements LocationService {
  LocationResult result = const LocationSuccess(latitude: 26, longitude: 31);
  int requests = 0;
  LocationFailureReason? settingsFor;

  @override
  Future<LocationResult> getCurrentLocation() async {
    requests++;
    return result;
  }

  @override
  Future<bool> openSettingsFor(LocationFailureReason reason) async {
    settingsFor = reason;
    return true;
  }
}

void main() {
  late _FakeImages images;
  late _FakeLocation location;

  setUp(() {
    images = _FakeImages();
    location = _FakeLocation();
  });

  // بيفتح الشاشة ويكتب اسم الدواء
  Future<void> open(WidgetTester tester) async {
    await tester.pumpWidget(
      MultiRepositoryProvider(
        providers: [
          RepositoryProvider<DrugRepository>.value(value: FakeDrugRepository()),
          RepositoryProvider<PrescriptionRepository>.value(
            value: FakePrescriptionRepository(),
          ),
        ],
        child: MaterialApp(
          home: SearchScreen(images: images, location: location),
        ),
      ),
    );
    await tester.enterText(find.byType(TextField), 'Panadol');
  }

  Future<void> tap(WidgetTester tester, String text) async {
    await tester.tap(find.text(text));
    await tester.pumpAndSettle();
  }

  void expectNameKept() => expect(
    find.descendant(of: find.byType(TextField), matching: find.text('Panadol')),
    findsOneWidget,
  );

  testWidgets('اختيار صورة: شاشة الروشتة تفتح، والرجوع بالاسم', (tester) async {
    await open(tester);
    await tap(tester, 'صوّر الروشتة');
    await tap(tester, 'اختار من المعرض');

    expect(find.byType(PrescriptionScreen), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expectNameKept();
  });

  testWidgets('إلغاء الصورة: السبب يظهر والاسم موجود', (tester) async {
    images.gallery = const ImageFailure(ImageFailureReason.cancelled);
    await open(tester);
    await tap(tester, 'صوّر الروشتة');
    await tap(tester, 'اختار من المعرض');

    expect(find.text(ImageFailureReason.cancelled.message), findsOneWidget);
    expectNameKept();
  });

  testWidgets('الكاميرا مرفوضة: النافذة تفضل والمعرض شغال', (tester) async {
    images.camera = const ImageFailure(ImageFailureReason.cameraDenied);
    await open(tester);
    await tap(tester, 'صوّر الروشتة');
    await tap(tester, 'صوّر بالكاميرا');

    expect(find.text('إذن الكاميرا مرفوض'), findsOneWidget);
    await tap(tester, 'فتح الإعدادات');
    expect(images.settingsOpened, 1);

    await tap(tester, 'اختار من المعرض');
    expect(find.byType(PrescriptionScreen), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expectNameKept();
  });

  testWidgets('الموقع اتحدد: النتيجة تظهر', (tester) async {
    await open(tester);
    await tap(tester, 'تحديد موقعي');

    expect(find.text('موقعك اتحدد'), findsOneWidget);
    expectNameKept();
  });

  testWidgets('كل سبب فشل للموقع له الزرار الصح', (tester) async {
    await open(tester);

    location.result = const LocationFailure(
      LocationFailureReason.permissionDenied,
    );
    await tap(tester, 'تحديد موقعي');
    expect(find.text('إذن الموقع مقفول'), findsOneWidget);
    await tap(tester, 'تفعيل');
    expect(location.requests, 2); // بيسأل تاني

    location.result = const LocationFailure(
      LocationFailureReason.serviceDisabled,
    );
    await tap(tester, 'تحديد موقعي');
    await tap(tester, 'تفعيل');
    expect(location.settingsFor, LocationFailureReason.serviceDisabled);

    location.result = const LocationFailure(LocationFailureReason.unknown);
    await tap(tester, 'تحديد موقعي');
    await tap(tester, 'حاول تاني');
    expect(location.requests, 5);
    expectNameKept();
  });

  testWidgets('الصورة اللي ضاعت بترجع', (tester) async {
    images.lost = const ImageSuccess('lost.jpg');
    await open(tester);
    await tester.pumpAndSettle();

    expect(find.byType(PrescriptionScreen), findsOneWidget);
  });

  testWidgets('Android قفل التطبيق: نفس الشاشة والاسم يرجعوا', (tester) async {
    await tester.pumpWidget(
      PharmaFinderApp(
        auth: FakeAuthRepository(saved: patient),
        drugs: FakeDrugRepository(),
      ),
    );
    await tester.pumpAndSettle();
    GoRouter.of(
      tester.element(find.byType(MyRequestsScreen)),
    ).push(Routes.newRequest);
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Panadol');
    await tester.pump();

    await tester.restartAndRestore();
    await tester.pumpAndSettle();
    // تأخير البيانات التجريبية في «طلباتي» اللي تحت الشاشة
    await tester.pump(const Duration(seconds: 1));

    expect(find.byType(SearchScreen), findsOneWidget);
    expectNameKept();
  });
}
