import 'package:pharmafinder/core/enums/request_status.dart';
import 'package:pharmafinder/features/requests/domain/entities/medication_request.dart';

import 'pharmacy_response_model.dart';

class RequestModel extends MedicationRequest {
  const RequestModel({
    required super.id,
    required super.drugName,
    required super.status,
    required super.latitude,
    required super.longitude,
    required super.createdAt,
    super.originalDrugName,
    super.imageUrl,
    super.responses,
    super.selectedResponseId,
    super.expiresAt,
  });

  factory RequestModel.fromJson(Map<String, dynamic> json) {
    final location = json['location'] as Map<String, dynamic>;
    final responsesJson = json['responses'] as List<dynamic>? ?? [];
    final expiresAt = json['expiresAt'] as String?;

    return RequestModel(
      id: json['id'] as String,
      drugName: json['drugName'] as String,
      originalDrugName: json['originalDrugName'] as String?,
      status: RequestStatus.fromApi(json['status'] as String),
      latitude: (location['latitude'] as num).toDouble(),
      longitude: (location['longitude'] as num).toDouble(),
      createdAt: DateTime.parse(json['createdAt'] as String),
      imageUrl: json['imageUrl'] as String?,
      responses: responsesJson
          .map(
            (item) =>
                PharmacyResponseModel.fromJson(item as Map<String, dynamic>),
          )
          .toList(),
      selectedResponseId: json['selectedResponseId'] as String?,
      expiresAt: expiresAt == null ? null : DateTime.parse(expiresAt),
    );
  }
}
