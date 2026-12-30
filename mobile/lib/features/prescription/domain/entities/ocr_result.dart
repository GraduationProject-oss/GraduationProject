import 'package:pharmafinder/features/medication_search/domain/entities/suggestion.dart';

// نتيجة قراءة صورة الروشتة
class OcrResult {
  const OcrResult({
    required this.text,
    required this.suggestions,
    this.imageUrl,
    this.imagePublicId,
  });

  final String text; // الكلام المقروء زي ما هو
  final List<Suggestion> suggestions; // الأدوية اللي اتعرفت، الأقرب الأول

  // مكان الصورة على السيرفر، عشان تتبعت مع الطلب في FL-07
  final String? imageUrl;
  final String? imagePublicId;

  // false = الصورة مش واضحة، والمريض يصوّر تاني أو يكتب الاسم
  bool get isReadable => text.trim().isNotEmpty;

  // السيرفر ممكن يقرا الصورة ويفشل في حفظها، وساعتها مفيش صورة نرفقها
  // (اللينك ممكن يبقى null والصورة محفوظة، فالعلامة هي imagePublicId)
  bool get isImageSaved => imagePublicId != null;
}
