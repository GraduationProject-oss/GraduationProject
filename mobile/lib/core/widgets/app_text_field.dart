import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// خانة كتابة بشكل التصميم: العنوان فوق، والأيقونة على اليمين، والخطأ تحت
class AppTextField extends StatelessWidget {
  const AppTextField({
    super.key,
    required this.controller,
    required this.label,
    required this.icon,
    this.optional = false,
    this.hint,
    this.errorText,
    this.error,
    this.suffix,
    this.keyboardType,
    this.textDirection,
    this.textAlign = TextAlign.right,
    this.obscureText = false,
    this.maxLength,
    this.readOnly = false,
    this.autocorrect = true,
    this.onChanged,
  });

  final TextEditingController controller;
  final String label;
  final IconData icon;
  final bool optional;
  final String? hint;
  final String? errorText;
  final Widget? error; // بدل errorText لو الخطأ فيه لينك
  final Widget? suffix;
  final TextInputType? keyboardType;
  final TextDirection? textDirection;
  final TextAlign textAlign;
  final bool obscureText;
  final int? maxLength;
  final bool readOnly;
  final bool autocorrect;
  final ValueChanged<String>? onChanged;

  @override
  Widget build(BuildContext context) {
    final hasError = errorText != null || error != null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text.rich(
          TextSpan(
            text: label,
            style: AppTextStyles.label,
            children: [
              if (optional)
                const TextSpan(
                  text: ' (اختياري)',
                  style: AppTextStyles.caption,
                ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.sm),
        TextField(
          controller: controller,
          keyboardType: keyboardType,
          textDirection: textDirection,
          textAlign: textAlign,
          obscureText: obscureText,
          maxLength: maxLength,
          readOnly: readOnly,
          autocorrect: autocorrect,
          onChanged: onChanged,
          style: AppTextStyles.body,
          decoration: InputDecoration(
            hintText: hint,
            hintTextDirection: textDirection,
            counterText: '',
            errorText: errorText,
            errorMaxLines: 3,
            error: error,
            prefixIcon: Icon(icon, color: hasError ? AppColors.danger : null),
            suffixIcon: suffix,
          ),
        ),
      ],
    );
  }
}
