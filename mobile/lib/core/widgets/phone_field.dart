import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

import 'app_text_field.dart';

// خانة الموبايل: الرقم من الشمال لليمين وقبله +20
class PhoneField extends StatelessWidget {
  const PhoneField({
    super.key,
    required this.controller,
    this.errorText,
    this.error,
    this.readOnly = false,
  });

  final TextEditingController controller;
  final String? errorText;
  final Widget? error;
  final bool readOnly;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder(
      valueListenable: controller,
      builder: (context, value, _) {
        // الرقم الدولي بيتكتب بكوده، فالـ +20 بتختفي
        final text = value.text.trim();
        final international = text.startsWith('+') || text.startsWith('00');

        return AppTextField(
          controller: controller,
          label: 'رقم الموبايل',
          icon: Icons.phone_outlined,
          errorText: errorText,
          error: error,
          keyboardType: TextInputType.phone,
          textDirection: TextDirection.ltr,
          textAlign: TextAlign.left,
          maxLength: 40,
          readOnly: readOnly,
          suffix: international ? null : const _EgyptCode(),
        );
      },
    );
  }
}

class _EgyptCode extends StatelessWidget {
  const _EgyptCode();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.symmetric(horizontal: AppSpacing.md),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        textDirection: TextDirection.ltr,
        children: [
          Text(
            '+20',
            style: AppTextStyles.bodySecondary,
            textDirection: TextDirection.ltr,
          ),
          SizedBox(width: AppSpacing.sm),
          SizedBox(
            height: AppSpacing.xl,
            child: VerticalDivider(width: 1, color: AppColors.border),
          ),
        ],
      ),
    );
  }
}
