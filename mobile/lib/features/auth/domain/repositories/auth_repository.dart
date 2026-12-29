import 'package:pharmafinder/features/auth/domain/entities/user.dart';

// العقد اللي الشاشات بتكلّمه. أي فشل بيرجع ApiException
abstract class AuthRepository {
  Future<User> register({
    required String fullName,
    required String password,
    String? phone,
    String? email,
  });

  Future<User> login({required String password, String? phone, String? email});

  // null = المريض لغى من شاشة Google
  Future<User?> loginWithGoogle();

  // استرجاع كلمة المرور: كود بيوصل على الإيميل، وبعده كلمة مرور جديدة
  Future<void> requestRecovery(String email);

  Future<void> confirmRecovery({
    required String email,
    required String code,
    required String password,
  });

  // لما التطبيق يفتح: المريض المسجل، أو null لو مفيش جلسة
  Future<User?> restoreSession();

  Future<void> logout();

  // كود السبب لما الجلسة تنتهي والتطبيق شغال
  Stream<String> get sessionEnded;
}
