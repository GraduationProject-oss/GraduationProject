import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/medication_search/domain/repositories/drug_repository.dart';

import 'search_state.dart';

class SearchCubit extends Cubit<SearchState> {
  SearchCubit(this._repository) : super(const SearchState());

  // حدود السيرفر لكلمة البحث (openapi.yaml)
  static const int _minLength = 2;
  static const int _maxLength = 60;

  // بنستنى المريض يوقف كتابة لحظة، بدل طلب مع كل حرف
  static const Duration typingPause = Duration(milliseconds: 400);

  final DrugRepository _repository;
  Timer? _timer;
  String _query = '';

  void queryChanged(String text) {
    final query = text.trim();
    if (query == _query) return;

    _query = query;
    _timer?.cancel();
    emit(const SearchState()); // اقتراحات الكلمة القديمة ما تنفعش للجديدة
    if (query.length < _minLength) return;
    _timer = Timer(typingPause, () => unawaited(_load(query)));
  }

  Future<void> _load(String query) async {
    try {
      if (query.length <= _maxLength) {
        final matches = await _repository.search(query);
        if (_isStale(query)) return;
        if (matches.isNotEmpty) {
          emit(SearchState(suggestions: matches));
          return;
        }
      }

      // مفيش دواء بالحروف دي: ممكن يكون الاسم مكتوب غلط
      final corrections = await _repository.correct(query);
      if (_isStale(query)) return;
      emit(
        SearchState(
          suggestions: corrections,
          corrected: corrections.isNotEmpty,
        ),
      );
    } on ApiException {
      if (!_isStale(query)) emit(const SearchState(failed: true));
    }
  }

  // المريض غيّر الكلمة أو قفل الشاشة والرد لسه ما وصلش
  bool _isStale(String query) => isClosed || query != _query;

  @override
  Future<void> close() {
    _timer?.cancel();
    return super.close();
  }
}
