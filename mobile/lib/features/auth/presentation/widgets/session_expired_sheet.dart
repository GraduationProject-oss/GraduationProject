import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// بترجع true لو المريض اختار «دخول بحساب تاني»
Future<bool?> showSessionExpiredSheet(
  BuildContext context, {
  required bool returnsToPage,
}) {
  return showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true, // عشان الموبايلات الصغيرة والخط الكبير
    showDragHandle: true,
    backgroundColor: AppColors.surface,
    builder: (context) => _SessionExpiredSheet(returnsToPage: returnsToPage),
  );
}

class _SessionExpiredSheet extends StatelessWidget {
  const _SessionExpiredSheet({required this.returnsToPage});

  final bool returnsToPage;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.screen,
          0,
          AppSpacing.screen,
          AppSpacing.screen,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const CircleAvatar(
              radius: 32,
              backgroundColor: AppColors.greyLight,
              child: Icon(
                Icons.lock_outline,
                size: 32,
                color: AppColors.primary,
              ),
            ),
            const SizedBox(height: AppSpacing.lg),
            const Text(
              'جلستك انتهت',
              style: AppTextStyles.title,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: AppSpacing.sm),
            Text(
              'عشان أمان حسابك، سجّل دخولك تاني.'
              '${returnsToPage ? ' هنرجّعك لنفس الصفحة على طول.' : ''}',
              style: AppTextStyles.bodySecondary,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: AppSpacing.lg),
            Container(
              padding: const EdgeInsets.all(AppSpacing.md),
              decoration: BoxDecoration(
                color: AppColors.background,
                borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
              ),
              child: const Row(
                children: [
                  Icon(Icons.check_circle_outline, color: AppColors.secondary),
                  SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: Text(
                      'طلباتك وحجزك محفوظين — مفيش حاجة اتلغت.',
                      style: AppTextStyles.caption,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.lg),
            ElevatedButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('تسجيل الدخول'),
            ),
            const SizedBox(height: AppSpacing.sm),
            TextButton(
              style: TextButton.styleFrom(
                foregroundColor: AppColors.textPrimary,
              ),
              onPressed: () => Navigator.pop(context, true),
              child: const Text('دخول بحساب تاني'),
            ),
          ],
        ),
      ),
    );
  }
}
