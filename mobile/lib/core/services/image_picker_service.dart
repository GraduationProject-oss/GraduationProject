import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';

// العقد اللي الشاشات بتكلّمه — مش بيعرف حاجة عن image_picker
abstract class ImagePickerService {
  Future<ImageResult> takePhoto();

  Future<ImageResult> pickFromGallery();

  // لو Android قفل التطبيق والكاميرا مفتوحة، بترجّع الصورة اللي ضاعت
  Future<ImageSuccess?> retrieveLostImage();

  // زرار «فتح الإعدادات» لما إذن الكاميرا يكون مرفوض
  Future<bool> openSettings();
}

// النتيجة: يا ImageSuccess يا ImageFailure
sealed class ImageResult {
  const ImageResult();
}

class ImageSuccess extends ImageResult {
  const ImageSuccess(this.path);

  final String path; // مكان الصورة على الموبايل
}

class ImageFailure extends ImageResult {
  const ImageFailure(this.reason);

  final ImageFailureReason reason;
}

enum ImageFailureReason {
  cameraDenied('إذن الكاميرا مرفوض'),
  cancelled('اتلغى اختيار الصورة. اختار تاني أو كمّل بالاسم.'),
  // نص مؤقت: مش موجود في التصميم
  unknown('مقدرناش نجيب الصورة. حاول تاني أو كمّل بالاسم.');

  const ImageFailureReason(this.message);

  final String message;
}

// التنفيذ الحقيقي باستخدام image_picker
class DeviceImagePickerService implements ImagePickerService {
  // picker بيتبعت من بره في الاختبارات بس
  DeviceImagePickerService({ImagePicker? picker})
    : _picker = picker ?? ImagePicker();

  final ImagePicker _picker;

  @override
  Future<ImageResult> takePhoto() => _pick(ImageSource.camera);

  @override
  Future<ImageResult> pickFromGallery() => _pick(ImageSource.gallery);

  @override
  Future<ImageSuccess?> retrieveLostImage() async {
    // المشكلة دي على Android بس
    if (defaultTargetPlatform != TargetPlatform.android) return null;
    final image = (await _picker.retrieveLostData()).file;
    return image == null ? null : ImageSuccess(image.path);
  }

  // geolocator فيه فتح إعدادات التطبيق جاهز، فمش محتاجين package زيادة
  @override
  Future<bool> openSettings() => GeolocatorPlatform.instance.openAppSettings();

  Future<ImageResult> _pick(ImageSource source) async {
    try {
      final image = await _picker.pickImage(
        source: source,
        requestFullMetadata: false, // من غير طلب إذن كل الصور على iPhone
      );
      // null = المريض قفل الكاميرا أو المعرض من غير ما يختار
      if (image == null) {
        return const ImageFailure(ImageFailureReason.cancelled);
      }
      return ImageSuccess(image.path);
    } on PlatformException catch (error) {
      return ImageFailure(
        error.code == 'camera_access_denied'
            ? ImageFailureReason.cameraDenied
            : ImageFailureReason.unknown,
      );
    }
  }
}
