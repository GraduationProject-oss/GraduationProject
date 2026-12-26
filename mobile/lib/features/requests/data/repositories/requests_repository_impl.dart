import 'package:pharmafinder/features/requests/data/datasources/requests_remote_data_source.dart';
import 'package:pharmafinder/features/requests/domain/entities/medication_request.dart';
import 'package:pharmafinder/features/requests/domain/entities/request_summary.dart';
import 'package:pharmafinder/features/requests/domain/repositories/requests_repository.dart';

class RequestsRepositoryImpl implements RequestsRepository {
  RequestsRepositoryImpl(this._remote);

  final RequestsRemoteDataSource _remote;

  @override
  Future<List<RequestSummary>> getRequests() {
    return _remote.getRequests();
  }

  @override
  Future<MedicationRequest> getRequestDetails(String id) {
    return _remote.getRequestDetails(id);
  }
}
