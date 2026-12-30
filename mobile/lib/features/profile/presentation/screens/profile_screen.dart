import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/features/auth/domain/entities/user.dart';
import 'package:pharmafinder/features/auth/presentation/auth_error_text.dart';
import 'package:pharmafinder/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:pharmafinder/features/profile/domain/repositories/profile_repository.dart';
import 'package:pharmafinder/features/profile/presentation/cubit/profile_cubit.dart';
import 'package:pharmafinder/features/profile/presentation/cubit/profile_state.dart';
import 'package:pharmafinder/features/profile/presentation/widgets/profile_form.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      // البيانات بتتحمّل أول ما الشاشة تفتح
      create: (context) {
        final cubit = ProfileCubit(context.read<ProfileRepository>());
        unawaited(cubit.load());
        return cubit;
      },
      child: Scaffold(
        body: SafeArea(
          child: ListView(
            padding: const EdgeInsets.all(AppSpacing.screen),
            children: [
              BlocBuilder<ProfileCubit, ProfileState>(
                builder: (context, state) => switch (state) {
                  ProfileLoading() => const Padding(
                    padding: EdgeInsets.all(AppSpacing.xxxl),
                    child: Center(child: CircularProgressIndicator()),
                  ),
                  ProfileLoadFailed(:final code) => _LoadFailed(code: code),
                  ProfileLoaded(:final user, :final saving) => Column(
                    children: [
                      _Header(user: user),
                      const SizedBox(height: AppSpacing.lg),
                      ProfileForm(user: user, saving: saving),
                    ],
                  ),
                },
              ),
              const SizedBox(height: AppSpacing.lg),
              // بره الـ BlocBuilder: يقدر يخرج حتى لو البيانات ما حمّلتش
              const _LogoutCard(),
            ],
          ),
        ),
      ),
    );
  }
}

class _LoadFailed extends StatelessWidget {
  const _LoadFailed({required this.code});

  final String code;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          authErrorText(code, fallback: 'تعذّر تحميل حسابك.'),
          style: AppTextStyles.bodySecondary,
          textAlign: TextAlign.center,
        ),
        TextButton(
          onPressed: context.read<ProfileCubit>().load,
          child: const Text('حاول تاني'),
        ),
      ],
    );
  }
}

// أول حرفين من الاسم، والاسم، والموبايل (أو الإيميل لو مفيش موبايل)
class _Header extends StatelessWidget {
  const _Header({required this.user});

  final User user;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        CircleAvatar(
          radius: 32,
          backgroundColor: AppColors.secondary,
          child: Text(
            user.initials,
            style: AppTextStyles.title.copyWith(color: AppColors.textOnDark),
          ),
        ),
        const SizedBox(width: AppSpacing.md),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(user.fullName, style: AppTextStyles.sectionTitle),
              Text(
                user.phone ?? user.email ?? '',
                style: AppTextStyles.caption,
                textDirection: TextDirection.ltr,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _LogoutCard extends StatelessWidget {
  const _LogoutCard();

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.surface,
      shape: RoundedRectangleBorder(
        side: const BorderSide(color: AppColors.border),
        borderRadius: BorderRadius.circular(AppSpacing.radiusXl),
      ),
      clipBehavior: Clip.antiAlias,
      child: ListTile(
        leading: Container(
          padding: const EdgeInsets.all(AppSpacing.sm),
          decoration: BoxDecoration(
            color: AppColors.dangerLight,
            borderRadius: BorderRadius.circular(AppSpacing.radiusSm),
          ),
          child: const Icon(Icons.logout, color: AppColors.danger),
        ),
        title: Text(
          'تسجيل الخروج',
          style: AppTextStyles.label.copyWith(color: AppColors.danger),
        ),
        onTap: context.read<AuthCubit>().logout,
      ),
    );
  }
}
