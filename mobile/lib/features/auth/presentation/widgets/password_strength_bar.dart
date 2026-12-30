import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// 4 شرايط تحت كلمة المرور بتوضح قوتها
class PasswordStrengthBar extends StatelessWidget {
  const PasswordStrengthBar({super.key, required this.controller});

  final TextEditingController controller;

  static int _score(String password) {
    if (password.isEmpty) return 0;
    if (password.length < 8) return 1;
    if (!password.contains(RegExp('[0-9٠-٩]'))) return 2;
    return password.contains(RegExp('[A-Z]')) ? 4 : 3;
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder(
      valueListenable: controller,
      builder: (context, value, _) {
        final score = _score(value.text);
        final (color, text) = switch (score) {
          0 || 1 => (AppColors.danger, '٨ أحرف على الأقل'),
          2 => (
            AppColors.warning,
            'متوسطة — زوّد رقم أو حرف كبير عشان تبقى أقوى',
          ),
          _ => (AppColors.secondary, 'قوية — 8 أحرف على الأقل وفيها رقم'),
        };

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SizedBox(height: AppSpacing.sm),
            Row(
              spacing: AppSpacing.xs,
              children: [
                for (var i = 0; i < 4; i++)
                  Expanded(
                    child: Container(
                      height: 4,
                      decoration: BoxDecoration(
                        color: i < score ? color : AppColors.border,
                        borderRadius: BorderRadius.circular(
                          AppSpacing.radiusPill,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: AppSpacing.xs),
            Text(text, style: AppTextStyles.caption),
          ],
        );
      },
    );
  }
}
