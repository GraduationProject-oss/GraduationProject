import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/core/storage/secure_storage.dart';

void main() {
  test('الجلسة بتتحفظ وتتقري وتتمسح', () async {
    FlutterSecureStorage.setMockInitialValues({});
    const storage = SessionStorage();

    expect(await storage.read(), isNull);

    await storage.save(
      const SessionTokens(accessToken: 'access', refreshToken: 'refresh'),
    );
    final saved = await storage.read();
    expect(saved?.accessToken, 'access');
    expect(saved?.refreshToken, 'refresh');

    await storage.clear();
    expect(await storage.read(), isNull);
  });
}
