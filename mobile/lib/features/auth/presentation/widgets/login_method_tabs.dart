import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// الاختيار بين الدخول بالموبايل أو بالإيميل
class LoginMethodTabs extends StatelessWidget {
  const LoginMethodTabs({
    super.key,
    required this.byEmail,
    required this.onChanged,
  });

  final bool byEmail;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.xs),
      decoration: BoxDecoration(
        color: AppColors.background,
        border: Border.all(color: AppColors.border),
        borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
      ),
      child: Row(
        children: [
          _tab('رقم الموبايل', email: false),
          _tab('البريد الإلكتروني', email: true),
        ],
      ),
    );
  }

  Widget _tab(String label, {required bool email}) {
    final selected = email == byEmail;
    return Expanded(
      child: Semantics(
        selected: selected,
        child: TextButton(
          style: TextButton.styleFrom(
            backgroundColor: selected ? AppColors.surface : null,
            foregroundColor: selected
                ? AppColors.textPrimary
                : AppColors.textSecondary,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AppSpacing.radiusSm),
            ),
            textStyle: AppTextStyles.label,
          ),
          onPressed: () => onChanged(email),
          child: Text(label),
        ),
      ),
    );
  }
}
