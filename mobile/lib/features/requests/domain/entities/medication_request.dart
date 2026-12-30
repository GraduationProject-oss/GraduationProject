import 'package:pharmafinder/core/enums/request_status.dart';

import 'pharmacy_response.dart';

class MedicationRequest {
  const MedicationRequest({
    required this.id,
    required this.drugName,
    required this.status,
    required this.latitude,
    required this.longitude,
    required this.createdAt,
    this.originalDrugName,
    this.imageUrl,
    this.responses = const [],
    this.selectedResponseId,
    this.expiresAt,
  });

  final String id;
  final String drugName; 
  final String? originalDrugName; 
  final RequestStatus status;
  final double latitude;
  final double longitude;
  final DateTime createdAt;
  final String? imageUrl;
  final List<PharmacyResponse> responses; 
  final String? selectedResponseId;
  final DateTime? expiresAt; 

  bool get hasResponses => responses.isNotEmpty;

  PharmacyResponse? get selectedResponse {
    if (selectedResponseId == null) return null;
    for (final response in responses) {
      if (response.id == selectedResponseId) return response;
    }
    return null;
  }
}