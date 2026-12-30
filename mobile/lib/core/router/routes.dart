class Routes {
  Routes._();

  static const String login = '/login';
  static const String register = '/register';
  static const String forgotPassword = '/forgot-password';
  static const String requests = '/requests';
  static const String profile = '/profile';
  static const String newRequest = '/new-request';

  static String requestDetails(String id) => '/requests/$id';
}
