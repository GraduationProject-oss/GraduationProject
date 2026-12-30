import 'package:pharmafinder/core/enums/request_status.dart';

class RequestSummary {
  const RequestSummary({
    required this.id,
    required this.drugName,
    required this.status,
    required this.createdAt,
    required this.responseCount,
    required this.activeResponseCount,
    this.selectedPharmacyName,
    this.expiresAt,
  });

  final String id;
  final String drugName;
  final RequestStatus status;
  final DateTime createdAt;
  final int responseCount; 
  final int activeResponseCount; 
  final String? selectedPharmacyName; 
  final DateTime? expiresAt; 
}