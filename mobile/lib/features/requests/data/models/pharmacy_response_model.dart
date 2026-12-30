import 'package:pharmafinder/features/requests/domain/entities/pharmacy_response.dart';

class PharmacyResponseModel extends PharmacyResponse {
  const PharmacyResponseModel({
    required super.id,
    required super.pharmacyId,
    required super.pharmacyName,
    required super.rating,
    required super.reviewCount,
    required super.latitude,
    required super.longitude,
    required super.distanceMeters,
    required super.phone,
    required super.isOpenNow,
    required super.reservationMinutes,
    required super.respondedAt,
    required super.expiresAt,
    required super.isSelected,
    super.address,
    super.whatsapp,
    super.closingTime,
  });

  factory PharmacyResponseModel.fromJson(Map<String, dynamic> json) {
    final pharmacy = json['pharmacy'] as Map<String, dynamic>;
    final todayHours = pharmacy['todayHours'] as Map<String, dynamic>?;

    return PharmacyResponseModel(
      id: json['id'] as String,

      pharmacyId: json['pharmacyId'] as String,
      pharmacyName: pharmacy['name'] as String,
      rating: (pharmacy['rating'] as num).toDouble(),
      reviewCount: pharmacy['reviewCount'] as int,
      address: pharmacy['address'] as String?,
      latitude: (pharmacy['latitude'] as num?)?.toDouble(),
      longitude: (pharmacy['longitude'] as num?)?.toDouble(),
      distanceMeters: pharmacy['distanceMeters'] as int?,
      phone: pharmacy['phone'] as String?,
      whatsapp: pharmacy['whatsapp'] as String?,
      isOpenNow: pharmacy['isOpenNow'] as bool?,

      closingTime: todayHours?['closingTime'] as String?,

      reservationMinutes: json['reservationMinutes'] as int,
      respondedAt: DateTime.parse(json['respondedAt'] as String),
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      isSelected: json['isSelected'] as bool,
    );
  }
}
