import 'package:dio/dio.dart';
import 'package:pharmafinder/core/constants/api_endpoints.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/medication_search/data/models/suggestion_model.dart';

class DrugRemoteDataSource {
  const DrugRemoteDataSource(this._dio);

  final Dio _dio; // طلبات بتحتاج تسجيل دخول

  Future<List<SuggestionModel>> search(String query) {
    return ApiException.guard(() async {
      final response = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.drugSearch,
        queryParameters: {'q': query},
      );
      return _suggestions(response.data!['data']);
    });
  }

  Future<List<SuggestionModel>> correct(String drugName) {
    return ApiException.guard(() async {
      final response = await _dio.post<Map<String, dynamic>>(
        ApiEndpoints.drugCorrect,
        data: {'drugName': drugName},
      );
      return _suggestions(response.data!['suggestions']);
    });
  }

  List<SuggestionModel> _suggestions(Object? items) {
    return [
      for (final item in items! as List)
        SuggestionModel.fromJson(item as Map<String, dynamic>),
    ];
  }
}
