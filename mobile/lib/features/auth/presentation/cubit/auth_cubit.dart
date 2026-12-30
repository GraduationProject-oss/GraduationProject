import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/auth/domain/entities/user.dart';
import 'package:pharmafinder/features/auth/domain/repositories/auth_repository.dart';

import 'auth_state.dart';

// المكان الوحيد اللي بيعرف المريض داخل ولا بره، والتطبيق كله بيسمعه
class AuthCubit extends Cubit<AuthState> {
  AuthCubit(this._repository) : super(const AuthChecking()) {
    _subscription = _repository.sessionEnded.listen((code) {
      final current = state;
      emit(
        SignedOut(
          endedCode: code,
          endedUserId: current is SignedIn ? current.user.id : null,
        ),
      );
    });
  }

  final AuthRepository _repository;
  late final StreamSubscription<String> _subscription;

  // أول ما التطبيق يفتح
  Future<void> checkSession() async {
    emit(const AuthChecking());
    try {
      final user = await _repository.restoreSession();
      if (user != null) {
        emit(SignedIn(user));
      } else if (state is! SignedOut) {
        emit(const SignedOut());
      }
    } on ApiException catch (error) {
      emit(AuthCheckFailed(error.code));
    }
  }

  // الفشل بيوصل للشاشة كـ ApiException عشان تعرضه على الخانة الصح
  Future<void> login({
    required String password,
    String? phone,
    String? email,
  }) async {
    _signedIn(
      await _repository.login(password: password, phone: phone, email: email),
    );
  }

  // false = المريض لغى من شاشة Google
  Future<bool> loginWithGoogle() async {
    final user = await _repository.loginWithGoogle();
    if (user == null) return false;
    _signedIn(user);
    return true;
  }

  Future<void> register({
    required String fullName,
    required String password,
    String? phone,
    String? email,
  }) async {
    _signedIn(
      await _repository.register(
        fullName: fullName,
        password: password,
        phone: phone,
        email: email,
      ),
    );
  }

  Future<void> requestRecovery(String email) =>
      _repository.requestRecovery(email);

  Future<void> confirmRecovery({
    required String email,
    required String code,
    required String password,
  }) =>
      _repository.confirmRecovery(email: email, code: code, password: password);

  Future<void> logout() async {
    await _repository.logout();
    emit(const SignedOut());
  }

  void _signedIn(User user) {
    final previous = state;
    emit(
      SignedIn(
        user,
        sameUser: previous is SignedOut && previous.endedUserId == user.id,
      ),
    );
  }

  @override
  Future<void> close() async {
    await _subscription.cancel();
    return super.close();
  }
}
