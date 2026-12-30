import 'package:pharmafinder/core/storage/secure_storage.dart';
import 'package:pharmafinder/features/auth/data/models/user_model.dart';

// رد السيرفر على التسجيل والدخول والتجديد (AuthSession في openapi.yaml)
class AuthSessionModel {
  const AuthSessionModel({
    required this.tokens,
    required this.user,
    required this.role,
  });

  factory AuthSessionModel.fromJson(Map<String, dynamic> json) {
    final user = json['user'] as Map<String, dynamic>;
    return AuthSessionModel(
      tokens: SessionTokens(
        accessToken: json['accessToken'] as String,
        refreshToken: json['refreshToken'] as String,
      ),
      user: UserModel.fromJson(user),
      role: user['role'] as String,
    );
  }

  final SessionTokens tokens;
  final UserModel user;
  final String role;

  bool get isPatient => role == 'PATIENT';
}
