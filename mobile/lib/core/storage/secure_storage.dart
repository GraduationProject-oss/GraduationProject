import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

// الاتنين اللي بيثبتوا إن المريض مسجل دخول
class SessionTokens {
  const SessionTokens({required this.accessToken, required this.refreshToken});

  final String accessToken;
  final String refreshToken;
}

// بيحفظ الجلسة مشفرة على الموبايل. كلمة المرور مش بتتحفظ خالص
class SessionStorage {
  const SessionStorage([this._storage = const FlutterSecureStorage()]);

  static const String _key = 'session';

  final FlutterSecureStorage _storage;

  // الاتنين في قيمة واحدة عشان ما يتحفظش واحد جديد مع واحد قديم
  Future<void> save(SessionTokens tokens) {
    return _storage.write(
      key: _key,
      value: jsonEncode({
        'accessToken': tokens.accessToken,
        'refreshToken': tokens.refreshToken,
      }),
    );
  }

  Future<SessionTokens?> read() async {
    final value = await _storage.read(key: _key);
    if (value == null) return null;
    final json = jsonDecode(value) as Map<String, dynamic>;
    return SessionTokens(
      accessToken: json['accessToken'] as String,
      refreshToken: json['refreshToken'] as String,
    );
  }

  Future<void> clear() => _storage.delete(key: _key);
}
