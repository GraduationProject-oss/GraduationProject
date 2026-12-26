import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:pharmafinder/features/requests/data/models/request_model.dart';
import 'package:pharmafinder/features/requests/data/models/request_summary_model.dart';

import 'requests_remote_data_source.dart';

class RequestsMockDataSource implements RequestsRemoteDataSource {
  static const String _path = 'assets/mock/mock_responses.json';

  static const Duration _delay = Duration(milliseconds: 600);

  Map<String, dynamic>? _cache;

  Future<Map<String, dynamic>> _load() async {
    if (_cache != null) return _cache!;
    final text = await rootBundle.loadString(_path);
    _cache = jsonDecode(text) as Map<String, dynamic>;
    return _cache!;
  }

  @override
  Future<List<RequestSummaryModel>> getRequests() async {
    await Future.delayed(_delay);
    final data = await _load();
    final states = data['requestStates'] as Map<String, dynamic>;

    return states.values
        .map(
          (item) => RequestSummaryModel.fromJson(item as Map<String, dynamic>),
        )
        .toList();
  }

  @override
  Future<RequestModel> getRequestDetails(String id) async {
    await Future.delayed(_delay);
    final data = await _load();

    final detail = data['requestDetailWithResponses'] as Map<String, dynamic>;
    if (detail['id'] == id) {
      return RequestModel.fromJson(detail);
    }

    final states = data['requestStates'] as Map<String, dynamic>;
    final profile = data['patientProfile'] as Map<String, dynamic>;

    for (final item in states.values) {
      final summary = item as Map<String, dynamic>;
      if (summary['id'] == id) {
        return RequestModel.fromJson({
          ...summary,
          'location': {
            'latitude': profile['latitude'],
            'longitude': profile['longitude'],
          },
          'responses': <dynamic>[],
        });
      }
    }

    throw Exception('الطلب مش موجود: $id');
  }
}
