import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/auth/domain/entities/user.dart';
import 'package:pharmafinder/features/profile/domain/repositories/profile_repository.dart';

import 'profile_state.dart';

class ProfileCubit extends Cubit<ProfileState> {
  ProfileCubit(this._repository) : super(const ProfileLoading());

  final ProfileRepository _repository;

  Future<void> load() async {
    emit(const ProfileLoading());
    try {
      final user = await _repository.getProfile();
      _emit(ProfileLoaded(user));
    } on ApiException catch (error) {
      _emit(ProfileLoadFailed(error.code));
    }
  }

  // الفشل بيوصل للشاشة كـ ApiException، واللي المريض كتبه بيفضل فيها
  Future<void> save({
    required String fullName,
    required String? phone,
    required String? email,
  }) async {
    final current = state;
    if (current is! ProfileLoaded || current.saving) return;

    emit(ProfileLoaded(current.user, saving: true));
    try {
      final user = await _repository.updateProfile(
        from: current.user,
        to: User(
          id: current.user.id,
          fullName: fullName,
          phone: phone,
          email: email,
        ),
      );
      _emit(ProfileLoaded(user));
    } on ApiException {
      _emit(ProfileLoaded(current.user));
      rethrow;
    }
  }

  // المريض ممكن يسجل خروج والطلب لسه ما رجعش
  void _emit(ProfileState next) {
    if (!isClosed) emit(next);
  }
}
