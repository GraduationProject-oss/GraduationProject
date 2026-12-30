import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/core/network/dio_client.dart';

void main() {
  group('عنوان السيرفر', () {
    test('الـ release بيرفض http ويقبل https', () {
      expect(
        () => createDio(baseUrl: 'http://api.test', isRelease: true),
        throwsStateError,
      );
      expect(
        createDio(baseUrl: 'https://api.test', isRelease: true).options.baseUrl,
        'https://api.test',
      );
    });

    test('التطوير بيستخدم السيرفر المحلي', () {
      expect(createDio().options.baseUrl, 'http://localhost:3000');
    });
  });

  group('أخطاء السيرفر', () {
    final options = RequestOptions(path: '/');

    ApiException convert(int status, Object? data) => ApiException.fromDio(
      DioException(
        requestOptions: options,
        response: Response(
          requestOptions: options,
          statusCode: status,
          data: data,
        ),
      ),
    );

    test('الرقم المكرر: الكود والخانة', () {
      final error = convert(409, {
        'error': {
          'code': 'DUPLICATE_IDENTIFIER',
          'message': 'This sign-in identifier is already in use.',
          'requestId': 'req_1',
          'details': [
            {'field': 'phone', 'message': 'Already in use.'},
          ],
        },
      });

      expect(error.code, 'DUPLICATE_IDENTIFIER');
      expect(error.fields, {'phone'});
    });

    test('خطأ من غير تفاصيل', () {
      final error = convert(403, {
        'error': {'code': 'ACCOUNT_SUSPENDED', 'message': '', 'requestId': ''},
      });

      expect(error.code, 'ACCOUNT_SUSPENDED');
      expect(error.fields, isEmpty);
    });

    test('رد مش بشكل العقد', () {
      expect(convert(502, '<html>').code, ApiException.internalError);
    });

    test('مفيش رد خالص', () {
      expect(
        ApiException.fromDio(DioException(requestOptions: options)).code,
        ApiException.noConnection,
      );
    });
  });
}
