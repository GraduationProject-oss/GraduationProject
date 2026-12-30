import 'package:flutter/material.dart';
import 'package:pharmafinder/core/services/location_service.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// الشريط البرتقالي: ليه الموقع ما اتحددش، وزرار يحل السبب
class LocationPermissionBanner extends StatelessWidget {
  const LocationPermissionBanner({
    super.key,
    required this.reason,
    required this.onPressed,
  });

  final LocationFailureReason reason;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: AppColors.warningLight,
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
        border: Border.all(color: AppColors.warning),
      ),
      child: Row(
        children: [
          const Icon(Icons.warning_amber_rounded, color: AppColors.warning),
          const SizedBox(width: AppSpacing.md),
          Expanded(child: Text(reason.message, style: AppTextStyles.label)),
          TextButton(
            onPressed: onPressed,
            child: Text(
              reason == LocationFailureReason.unknown ? 'حاول تاني' : 'تفعيل',
            ),
          ),
        ],
      ),
    );
  }
}
