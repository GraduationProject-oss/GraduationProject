import 'package:go_router/go_router.dart';
import 'package:pharmafinder/core/router/routes.dart';
import 'package:pharmafinder/features/auth/presentation/screens/login_screen.dart';
import 'package:pharmafinder/features/home/presentation/screens/main_shell.dart';
import 'package:pharmafinder/features/profile/presentation/screens/profile_screen.dart';
import 'package:pharmafinder/features/request_details/presentation/screens/request_details_screen.dart';
import 'package:pharmafinder/features/requests/presentation/screens/my_requests_screen.dart';

final GoRouter appRouter = GoRouter(
  initialLocation: Routes.login,
  routes: [
    GoRoute(
      path: Routes.login,
      builder: (context, state) => const LoginScreen(),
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
