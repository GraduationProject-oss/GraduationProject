import 'dart:async';

import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/auth/domain/entities/user.dart';
import 'package:pharmafinder/features/profile/domain/repositories/profile_repository.dart';

class FakeProfileRepository implements ProfileRepository {
  FakeProfileRepository(this.user);

  User user; // المحفوظ على السيرفر
  ApiException? error;
  Completer<void>? hold; // بيوقف الحفظ لحد ما الاختبار يكمّله
  int updates = 0;

  @override
  Future<User> getProfile() async {
    if (error != null) throw error!;
    return user;
  }

  @override
  Future<User> updateProfile({required User from, required User to}) async {
    updates++;
    await hold?.future;
    if (error != null) throw error!;
    return user = to;
  }
}
