enum RequestStatus {
  pending('PENDING', 'قيد الانتظار'),
  responded('RESPONDED', 'تم الرد'),
  reserved('RESERVED', 'محجوز'),
  completed('COMPLETED', 'مكتمل'),
  cancelled('CANCELLED', 'ملغي'),
  expired('EXPIRED', 'منتهي');

  const RequestStatus(this.apiValue, this.label);

  final String apiValue;

  final String label;

  bool get isActive =>
      this == RequestStatus.pending ||
      this == RequestStatus.responded ||
      this == RequestStatus.reserved;

  static RequestStatus fromApi(String value) {
    return RequestStatus.values.firstWhere(
      (status) => status.apiValue == value,
      orElse: () => throw ArgumentError('حالة طلب غير معروفة: $value'),
    );
  }
}
