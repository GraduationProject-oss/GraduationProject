import 'package:dio/dio.dart';
import 'package:pharmafinder/core/constants/api_endpoints.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/auth/data/models/user_model.dart';
import 'package:pharmafinder/features/auth/domain/entities/user.dart';

class ProfileRemoteDataSource {
  const ProfileRemoteDataSource(this._dio);

  final Dio _dio; // طلبات بتحتاج تسجيل دخول

  Future<UserModel> getProfile() {
    return ApiException.guard(() async {
      final response = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.profile,
      );
      return UserModel.fromJson(response.data!);
    });
  }

  // اللي اتغيّر بس: لو بعتنا الموبايل القديم مع إيميل مكرر، السيرفر
  // بيقول إن الاتنين مكررين. و null بيمسح القيمة
  Future<UserModel> updateProfile({required User from, required User to}) {
    return ApiException.guard(() async {
      final response = await _dio.put<Map<String, dynamic>>(
        ApiEndpoints.profile,
        data: {
          if (to.fullName != from.fullName) 'fullName': to.fullName,
          if (to.phone != from.phone) 'phone': to.phone,
          if (to.email != from.email) 'email': to.email,
        },
      );
      return UserModel.fromJson(response.data!);
    });
  }
}
