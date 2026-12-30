import 'package:pharmafinder/features/medication_search/domain/entities/suggestion.dart';

class SuggestionModel extends Suggestion {
  const SuggestionModel({
    required super.id,
    required super.name,
    required super.score,
  });

  factory SuggestionModel.fromJson(Map<String, dynamic> json) {
    return SuggestionModel(
      id: json['drugId'] as String,
      name: json['displayName'] as String,
      score: (json['score'] as num).toDouble(),
    );
  }
}