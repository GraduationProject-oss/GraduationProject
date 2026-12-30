
class Routes {
  Routes._(); 

  static const String login = '/login';
  static const String requests = '/requests';
  static const String profile = '/profile';

  
  static String requestDetails(String id) => '/requests/$id';
}