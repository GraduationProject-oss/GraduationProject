import 'package:pharmafinder/features/auth/domain/entities/user.dart';
import 'package:pharmafinder/features/profile/data/datasources/profile_remote_data_source.dart';
import 'package:pharmafinder/features/profile/domain/repositories/profile_repository.dart';

class ProfileRepositoryImpl implements ProfileRepository {
  const ProfileRepositoryImpl(this._remote);

  final ProfileRemoteDataSource _remote;

  @override
  Future<User> getProfile() => _remote.getProfile();

  @override
  Future<User> updateProfile({required User from, required User to}) =>
      _remote.updateProfile(from: from, to: to);
}
