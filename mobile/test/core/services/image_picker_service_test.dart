import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';
import 'package:pharmafinder/core/services/image_picker_service.dart';

class _FakePicker extends ImagePicker {
  XFile? image;
  PlatformException? error;
  ImageSource? source;
  bool? fullMetadata;
  LostDataResponse lost = LostDataResponse.empty();

  @override
  Future<LostDataResponse> retrieveLostData() async => lost;

  @override
  Future<XFile?> pickImage({
    required ImageSource source,
    double? maxWidth,
    double? maxHeight,
    int? imageQuality,
    CameraDevice preferredCameraDevice = CameraDevice.rear,
    bool requestFullMetadata = true,
  }) async {
    this.source = source;
    fullMetadata = requestFullMetadata;
    if (error != null) throw error!;
    return image;
  }
}

void main() {
  late _FakePicker picker;
  late ImagePickerService service;

  setUp(() {
    picker = _FakePicker();
    service = DeviceImagePickerService(picker: picker);
  });

  Matcher failsWith(ImageFailureReason reason) =>
      isA<ImageFailure>().having((f) => f.reason, 'reason', reason);

  test('الكاميرا: بترجع مكان الصورة', () async {
    picker.image = XFile('photo.jpg');

    expect(
      await service.takePhoto(),
      isA<ImageSuccess>().having((s) => s.path, 'path', 'photo.jpg'),
    );
    expect(picker.source, ImageSource.camera);
  });

  test('المعرض: بيرجع الصورة من غير طلب إذن كل الصور', () async {
    picker.image = XFile('gallery.jpg');

    expect(await service.pickFromGallery(), isA<ImageSuccess>());
    expect(picker.source, ImageSource.gallery);
    expect(picker.fullMetadata, isFalse);
  });

  test('المريض لغى: cancelled', () async {
    expect(
      await service.pickFromGallery(),
      failsWith(ImageFailureReason.cancelled),
    );
  });

  test('إذن الكاميرا مرفوض: cameraDenied', () async {
    picker.error = PlatformException(code: 'camera_access_denied');

    expect(
      await service.takePhoto(),
      failsWith(ImageFailureReason.cameraDenied),
    );
  });

  test('أي خطأ تاني: unknown', () async {
    picker.error = PlatformException(code: 'no_available_camera');

    expect(await service.takePhoto(), failsWith(ImageFailureReason.unknown));
  });

  test('Android قفل التطبيق: بترجع الصورة لو موجودة', () async {
    expect(await service.retrieveLostImage(), isNull);

    picker.lost = LostDataResponse(file: XFile('lost.jpg'));
    expect((await service.retrieveLostImage())?.path, 'lost.jpg');
  });
}
