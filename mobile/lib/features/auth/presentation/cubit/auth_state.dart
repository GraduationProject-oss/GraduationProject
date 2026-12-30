import 'package:pharmafinder/features/auth/domain/entities/user.dart';

// المريض داخل ولا بره؟
sealed class AuthState {
  const AuthState();
}

// التطبيق لسه بيفتح وبيتأكد من الجلسة المحفوظة
class AuthChecking extends AuthState {
  const AuthChecking();
}

// فيه جلسة محفوظة بس مقدرناش نتأكد منها (مفيش نت مثلًا)
class AuthCheckFailed extends AuthState {
  const AuthCheckFailed(this.code);

  final String code;
}

class SignedIn extends AuthState {
  const SignedIn(this.user, {this.sameUser = false});

  final User user;

  // نفس المريض اللي جلسته انتهت، فيرجع لنفس الصفحة
  final bool sameUser;
}

class SignedOut extends AuthState {
  const SignedOut({this.endedCode, this.endedUserId});

  // سبب انتهاء الجلسة، أو null لو المريض خرج بنفسه
  final String? endedCode;
  final String? endedUserId;
}
