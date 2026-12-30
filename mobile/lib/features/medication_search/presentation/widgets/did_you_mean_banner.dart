import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// «هل تقصد…؟» بيسأل بس، والاسم ما يتغيرش غير لما المريض يضغط «استخدمه»
class DidYouMeanBanner extends StatelessWidget {
  const DidYouMeanBanner({super.key, required this.name, required this.onUse});

  final String name;
  final VoidCallback onUse;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.only(start: AppSpacing.md),
      decoration: BoxDecoration(
        color: AppColors.greyLight,
        borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
      ),
      child: Row(
        children: [
          const Icon(Icons.info_outline, color: AppColors.primary),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Text.rich(
              TextSpan(
                text: 'هل تقصد ',
                children: [
                  TextSpan(
                    text: name,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  const TextSpan(text: '؟'),
                ],
              ),
              style: AppTextStyles.label,
            ),
          ),
          TextButton(onPressed: onUse, child: const Text('استخدمه')),
        ],
      ),
    );
  }
}
