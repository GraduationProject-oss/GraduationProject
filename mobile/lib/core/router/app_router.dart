import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:go_router/go_router.dart';
import 'package:pharmafinder/core/router/routes.dart';
import 'package:pharmafinder/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:pharmafinder/features/auth/presentation/cubit/auth_state.dart';
import 'package:pharmafinder/features/auth/presentation/screens/forgot_password_screen.dart';
import 'package:pharmafinder/features/auth/presentation/screens/login_screen.dart';
import 'package:pharmafinder/features/auth/presentation/screens/register_screen.dart';
import 'package:pharmafinder/features/home/presentation/screens/main_shell.dart';
import 'package:pharmafinder/features/medication_search/presentation/screens/search_screen.dart';
import 'package:pharmafinder/features/profile/presentation/screens/profile_screen.dart';
import 'package:pharmafinder/features/request_details/presentation/screens/request_details_screen.dart';
import 'package:pharmafinder/features/requests/presentation/screens/my_requests_screen.dart';

// الشاشات اللي بتفتح من غير تسجيل دخول
const _publicRoutes = {Routes.login, Routes.register, Routes.forgotPassword};

// البواب: بيشتغل قبل فتح أي شاشة، ومع كل تغيير في حالة الدخول
String? _guard(AuthState auth, GoRouterState route) {
  final isPublic = _publicRoutes.contains(route.matchedLocation);

  switch (auth) {
    case AuthChecking() || AuthCheckFailed():
      return null; // الشاشات متخبية لحد ما نتأكد
    case SignedOut(:final endedCode):
      if (isPublic) return null;
      // الجلسة انتهت: نفتكر الصفحة عشان نرجعه لها
      return endedCode == null
          ? Routes.login
          : Uri(
              path: Routes.login,
              queryParameters: {'from': route.uri.toString()},
            ).toString();
    case SignedIn(:final sameUser):
      if (!isPublic) return null;
      final from = route.uri.queryParameters['from'];
      return sameUser && from != null ? from : Routes.requests;
  }
}

// بيوصّل تغييرات AuthCubit للـ router
class _AuthListenable extends ChangeNotifier {
  _AuthListenable(AuthCubit auth) {
    _subscription = auth.stream.listen((_) => notifyListeners());
  }

  late final StreamSubscription<AuthState> _subscription;

  @override
  void dispose() {
    unawaited(_subscription.cancel());
    super.dispose();
  }
}

GoRouter createRouter(AuthCubit auth) => GoRouter(
  refreshListenable: _AuthListenable(auth),
  redirect: (context, state) => _guard(auth.state, state),
  initialLocation: Routes.login,
  restorationScopeId: 'router', // يرجّع المريض لنفس الشاشة
  routes: [
    GoRoute(
      path: Routes.login,
      builder: (context, state) => LoginScreen(
        returnsToPage: state.uri.queryParameters.containsKey('from'),
      ),
    ),
    GoRoute(
      path: Routes.register,
      builder: (context, state) => const RegisterScreen(),
    ),
    GoRoute(
      path: Routes.forgotPassword,
      builder: (context, state) => const ForgotPasswordScreen(),
    ),
    GoRoute(
      path: Routes.newRequest,
      builder: (context, state) => const SearchScreen(),
    ),

    StatefulShellRoute.indexedStack(
      builder: (context, state, navigationShell) =>
          MainShell(navigationShell: navigationShell),
      branches: [
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: Routes.requests,
              builder: (context, state) => const MyRequestsScreen(),
              routes: [
                GoRoute(
                  path: ':id',
                  builder: (context, state) => RequestDetailsScreen(
                    requestId: state.pathParameters['id']!,
                  ),
                ),
              ],
            ),
          ],
        ),

        StatefulShellBranch(
          routes: [
            GoRoute(
              path: Routes.profile,
              builder: (context, state) => const ProfileScreen(),
            ),
          ],
        ),
      ],
    ),
  ],
);
