import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:pharmafinder/features/auth/presentation/cubit/auth_state.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthCubit>();
    final state = auth.state;
    // لحظة الخروج قبل ما الشاشة تتقفل
    if (state is! SignedIn) return const SizedBox.shrink();
    final user = state.user;

    return Scaffold(
      appBar: AppBar(title: const Text('حسابي')),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.screen),
        children: [
          // الصورة: أول حرفين من الاسم
          Center(
            child: CircleAvatar(
              radius: 40,
              backgroundColor: AppColors.secondaryLight,
              child: Text(
                user.initials,
                style: AppTextStyles.headline.copyWith(
                  color: AppColors.secondary,
                ),
              ),
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          Text(
            user.fullName,
            style: AppTextStyles.title,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: AppSpacing.xxl),

          // البيانات
          _InfoTile(
            icon: Icons.phone_outlined,
            label: 'رقم الموبايل',
            value: user.phone ?? 'مش متسجل',
          ),
          const SizedBox(height: AppSpacing.md),
          _InfoTile(
            icon: Icons.email_outlined,
            label: 'البريد الإلكتروني',
            value: user.email ?? 'مش متسجل',
          ),
          const SizedBox(height: AppSpacing.xxxl),

          // تسجيل الخروج — باللون الأحمر
          OutlinedButton(
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.danger,
              side: const BorderSide(color: AppColors.danger),
            ),
            onPressed: auth.logout,
            child: const Text('تسجيل الخروج'),
          ),
        ],
      ),
    );
  }
}

// كارت صغير بيعرض معلومة واحدة (أيقونة + عنوان + قيمة)
class _InfoTile extends StatelessWidget {
  const _InfoTile({
    required this.icon,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
      ),
      child: Row(
        children: [
          Icon(icon, color: AppColors.secondary),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: AppTextStyles.caption),
                Text(
                  value,
                  style: AppTextStyles.label,
                  textDirection: TextDirection.ltr,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}