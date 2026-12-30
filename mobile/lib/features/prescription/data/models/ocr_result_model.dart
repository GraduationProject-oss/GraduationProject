import 'package:pharmafinder/features/medication_search/data/models/suggestion_model.dart';
import 'package:pharmafinder/features/prescription/domain/entities/ocr_result.dart';

class OcrResultModel extends OcrResult {
  const OcrResultModel({
    required super.text,
    required super.suggestions,
    super.imageUrl,
    super.imagePublicId,
  });

  factory OcrResultModel.fromJson(Map<String, dynamic> json) {
    return OcrResultModel(
      text: json['text'] as String,
      suggestions: [
        for (final item in json['suggestions'] as List)
          SuggestionModel.fromJson(item as Map<String, dynamic>),
      ],
      imageUrl: json['imageUrl'] as String?,
      imagePublicId: json['imagePublicId'] as String?,
    );
  }
}
