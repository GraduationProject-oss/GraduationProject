import 'package:pharmafinder/features/auth/domain/entities/user.dart';

class UserModel extends User {
  const UserModel({
    required super.id,
    required super.fullName,
    super.phone,
    super.email,
  });

  // JSON ← object
  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      id: json['id'] as String,
      fullName: json['fullName'] as String,
      phone: json['phone'] as String?,
      email: json['email'] as String?,
    );
  }

  // object ← JSON
  Map<String, dynamic> toJson() {
    return {'id': id, 'fullName': fullName, 'phone': phone, 'email': email};
  }
}
