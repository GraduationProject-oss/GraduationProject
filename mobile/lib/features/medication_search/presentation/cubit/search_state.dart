import 'package:pharmafinder/features/medication_search/domain/entities/suggestion.dart';

class SearchState {
  const SearchState({
    this.suggestions = const [],
    this.corrected = false,
    this.failed = false,
  });

  final List<Suggestion> suggestions; // الأقرب الأول

  // الاقتراحات دي تصحيح لاسم مكتوب غلط: الشاشة بتسأل «هل تقصد…؟»
  final bool corrected;

  // الاقتراحات ما اتحملتش. المريض بيكمّل بالاسم اللي كتبه
  final bool failed;
}
