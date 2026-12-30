import 'dart:async';

import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/medication_search/domain/entities/suggestion.dart';
import 'package:pharmafinder/features/medication_search/domain/repositories/drug_repository.dart';

class FakeDrugRepository implements DrugRepository {
  Map<String, List<Suggestion>> matches = {};
  Map<String, List<Suggestion>> corrections = {};
  Map<String, Completer<void>> hold = {}; // بيأخر رد كلمة معينة
  ApiException? searchError;
  ApiException? correctError;
  final List<String> calls = [];

  @override
  Future<List<Suggestion>> search(String query) async {
    calls.add('search $query');
    await hold[query]?.future;
    if (searchError != null) throw searchError!;
    return matches[query] ?? [];
  }

  @override
  Future<List<Suggestion>> correct(String drugName) async {
    calls.add('correct $drugName');
    if (correctError != null) throw correctError!;
    return corrections[drugName] ?? [];
  }
}
