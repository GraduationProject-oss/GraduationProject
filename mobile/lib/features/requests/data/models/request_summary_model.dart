import 'package:pharmafinder/core/enums/request_status.dart';
import 'package:pharmafinder/features/requests/domain/entities/request_summary.dart';

class RequestSummaryModel extends RequestSummary {
  const RequestSummaryModel({
    required super.id,
    required super.drugName,
    required super.status,
    required super.createdAt,
    required super.responseCount,
    required super.activeResponseCount,
    super.selectedPharmacyName,
    super.expiresAt,
  });

  factory RequestSummaryModel.fromJson(Map<String, dynamic> json) {
    final expiresAt = json['expiresAt'] as String?;

    return RequestSummaryModel(
      id: json['id'] as String,
      drugName: json['drugName'] as String,
      status: RequestStatus.fromApi(json['status'] as String),
      createdAt: DateTime.parse(json['createdAt'] as String),
      responseCount: json['responseCount'] as int,
      activeResponseCount: json['activeResponseCount'] as int,
      selectedPharmacyName: json['selectedPharmacyName'] as String?,
      expiresAt: expiresAt == null ? null : DateTime.parse(expiresAt),
    );
  }
}
