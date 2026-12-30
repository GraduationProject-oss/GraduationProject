// مسارات السيرفر من delivery-plan/openapi.yaml
class ApiEndpoints {
  ApiEndpoints._();

  static const String register = '/api/auth/register';
  static const String login = '/api/auth/login';
  static const String google = '/api/auth/google';
  static const String refresh = '/api/auth/refresh';
  static const String logout = '/api/auth/logout';
  static const String session = '/api/auth/session';
  static const String recovery = '/api/auth/recovery';
  static const String recoveryConfirm = '/api/auth/recovery/confirm';
  static const String profile = '/api/users/profile';
  static const String drugSearch = '/api/drugs/search';
  static const String drugCorrect = '/api/drugs/correct';
  static const String ocr = '/api/ocr';
}
