import 'package:pharmafinder/features/requests/data/models/request_model.dart';
import 'package:pharmafinder/features/requests/data/models/request_summary_model.dart';

abstract class RequestsRemoteDataSource {
  Future<List<RequestSummaryModel>> getRequests();

  Future<RequestModel> getRequestDetails(String id);
}
