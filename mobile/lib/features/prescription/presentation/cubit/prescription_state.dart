import 'package:pharmafinder/features/prescription/domain/entities/ocr_result.dart';

sealed class PrescriptionState {
  const PrescriptionState();
}

// لسه مفيش صورة
class PrescriptionInitial extends PrescriptionState {
  const PrescriptionInitial();
}

// الصورة بتترفع وبتتقري
class PrescriptionReading extends PrescriptionState {
  const PrescriptionReading();
}

// السيرفر رد، حتى لو الصورة مش واضحة (result.isReadable)
class PrescriptionRead extends PrescriptionState {
  const PrescriptionRead(this.result);

  final OcrResult result;
}

// الرفع أو القراءة فشلت. المريض يقدر يكمّل بالاسم
class PrescriptionFailed extends PrescriptionState {
  const PrescriptionFailed(this.code);

  final String code;
}
