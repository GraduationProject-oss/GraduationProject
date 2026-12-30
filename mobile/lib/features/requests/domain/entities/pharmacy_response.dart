class PharmacyResponse {
  const PharmacyResponse({
    required this.id,
    required this.pharmacyId,
    required this.pharmacyName,
    required this.rating,
    required this.reviewCount,
    required this.latitude,
    required this.longitude,
    required this.distanceMeters,
    required this.phone,
    required this.isOpenNow,
    required this.reservationMinutes,
    required this.respondedAt,
    required this.expiresAt,
    required this.isSelected,
    this.address,
    this.whatsapp,
    this.closingTime,
  });

  final String id;

  
  final String pharmacyId;
  final String pharmacyName;
  final double rating;
  final int reviewCount;
  final String? address;
  // السيرفر ممكن يبعت دول null
  final double? latitude;
  final double? longitude;
  final int? distanceMeters;
  final String? phone;
  final String? whatsapp;
  final bool? isOpenNow;
  final String? closingTime;

  
  final int reservationMinutes;
  final DateTime respondedAt;
  final DateTime expiresAt; 
  final bool isSelected; 

  bool isExpired(DateTime now) => !now.isBefore(expiresAt);

  Duration remaining(DateTime now) {
    if (isExpired(now)) return Duration.zero;
    return expiresAt.difference(now);
  }
}