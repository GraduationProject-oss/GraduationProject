import 'package:pharmafinder/features/auth/domain/entities/user.dart';

// العقد اللي شاشة «حسابي» بتكلّمه. أي فشل بيرجع ApiException
abstract class ProfileRepository {
  Future<User> getProfile();

  // بيبعت الفرق بين الاتنين، وبيرجع البيانات زي ما السيرفر حفظها
  Future<User> updateProfile({required User from, required User to});
}
