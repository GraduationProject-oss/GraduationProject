import 'dart:async';

import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/auth/domain/entities/user.dart';
import 'package:pharmafinder/features/auth/domain/repositories/auth_repository.dart';

const patient = User(
  id: 'user-1',
  fullName: 'منى أحمد',
  phone: '+201000000001',
);
const otherPatient = User(id: 'user-2', fullName: 'علي حسن');

class FakeAuthRepository implements AuthRepository {
  FakeAuthRepository({this.saved});

  User? saved; // الجلسة المحفوظة
  User next = patient; // اللي هيدخل المرة الجاية
  ApiException? error;
  final calls = <Map<String, String?>>[]; // اللي الشاشة بعتته
  final ended = StreamController<String>.broadcast();

  @override
  Stream<String> get sessionEnded => ended.stream;

  Future<User> _signIn() async {
    if (error != null) throw error!;
    return saved = next;
  }

  @override
  Future<User> login({required String password, String? phone, String? email}) {
    calls.add({'phone': phone, 'email': email});
    return _signIn();
  }

  @override
  Future<User> register({
    required String fullName,
    required String password,
    String? phone,
    String? email,
  }) {
    calls.add({'fullName': fullName, 'phone': phone, 'email': email});
    return _signIn();
  }

  bool googleCancelled = false;

  @override
  Future<User?> loginWithGoogle() async =>
      googleCancelled ? null : await _signIn();

  @override
  Future<void> requestRecovery(String email) async {
    calls.add({'email': email});
    if (error != null) throw error!;
  }

  @override
  Future<void> confirmRecovery({
    required String email,
    required String code,
    required String password,
  }) async {
    calls.add({'email': email, 'code': code, 'password': password});
    if (error != null) throw error!;
  }

  @override
  Future<User?> restoreSession() async {
    if (error != null) throw error!;
    return saved;
  }

  @override
  Future<void> logout() async => saved = null;
}
