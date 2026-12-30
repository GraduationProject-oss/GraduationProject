import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:go_router/go_router.dart';

import 'core/di/injection.dart';
import 'core/router/app_router.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/domain/repositories/auth_repository.dart';
import 'features/auth/presentation/cubit/auth_cubit.dart';
import 'features/auth/presentation/cubit/auth_state.dart';
import 'features/auth/presentation/widgets/session_check_view.dart';
import 'features/medication_search/domain/repositories/drug_repository.dart';
import 'features/prescription/domain/repositories/prescription_repository.dart';
import 'features/profile/domain/repositories/profile_repository.dart';

class PharmaFinderApp extends StatefulWidget {
  const PharmaFinderApp({
    super.key,
    this.auth,
    this.profile,
    this.drugs,
    this.prescriptions,
  });

  // بيتبعتوا في الاختبارات بس
  final AuthRepository? auth;
  final ProfileRepository? profile;
  final DrugRepository? drugs;
  final PrescriptionRepository? prescriptions;

  @override
  State<PharmaFinderApp> createState() => _PharmaFinderAppState();
}

class _PharmaFinderAppState extends State<PharmaFinderApp> {
  late final AuthCubit _auth = AuthCubit(widget.auth ?? authRepository);
  late final GoRouter _router = createRouter(_auth);

  @override
  void initState() {
    super.initState();
    unawaited(_auth.checkSession());
  }

  @override
  void dispose() {
    _router.dispose();
    unawaited(_auth.close());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider.value(value: _auth),
        RepositoryProvider<ProfileRepository>.value(
          value: widget.profile ?? profileRepository,
        ),
        RepositoryProvider<DrugRepository>.value(
          value: widget.drugs ?? drugRepository,
        ),
        RepositoryProvider<PrescriptionRepository>.value(
          value: widget.prescriptions ?? prescriptionRepository,
        ),
      ],
      child: MaterialApp.router(
        title: 'Pharma Finder',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light,
        restorationScopeId: 'app', // يحفظ اللي اتكتب لو Android قفل التطبيق

        locale: const Locale('ar'),
        supportedLocales: const [Locale('ar')],
        localizationsDelegates: const [
          GlobalCupertinoLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
        ],

        routerConfig: _router,
        builder: (context, child) => _SessionGate(child: child!),
      ),
    );
  }
}

// بيخبي الشاشات لحد ما نتأكد من الجلسة. الشاشة بتفضل موجودة تحت
// عشان اللي المريض كتبه يرجع لو Android كان قفل التطبيق
class _SessionGate extends StatelessWidget {
  const _SessionGate({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AuthCubit>().state;
    final hidden = state is AuthChecking || state is AuthCheckFailed;

    return Stack(
      children: [
        Offstage(offstage: hidden, child: child),
        if (hidden)
          SessionCheckView(
            errorCode: state is AuthCheckFailed ? state.code : null,
            onRetry: context.read<AuthCubit>().checkSession,
          ),
      ],
    );
  }
}
