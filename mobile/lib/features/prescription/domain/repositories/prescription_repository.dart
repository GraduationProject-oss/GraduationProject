import 'package:pharmafinder/features/prescription/domain/entities/ocr_result.dart';

// العقد اللي شاشة الروشتة بتكلّمه. أي فشل بيرجع ApiException
abstract class PrescriptionRepository {
  // بيرفع الصورة ويرجّع الكلام المقروء والأدوية المحتملة
  Future<OcrResult> read(String imagePath);
}
