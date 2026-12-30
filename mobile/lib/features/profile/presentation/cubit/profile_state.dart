import 'package:pharmafinder/features/auth/domain/entities/user.dart';

sealed class ProfileState {
  const ProfileState();
}

class ProfileLoading extends ProfileState {
  const ProfileLoading();
}

class ProfileLoadFailed extends ProfileState {
  const ProfileLoadFailed(this.code);

  final String code;
}

class ProfileLoaded extends ProfileState {
  const ProfileLoaded(this.user, {this.saving = false});

  final User user; // آخر بيانات السيرفر أكدها
  final bool saving; // زرار الحفظ بيتقفل
}
