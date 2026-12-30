import 'package:flutter/material.dart';
import 'package:pharmafinder/core/enums/request_status.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.status});

  final RequestStatus status;

  (Color, Color) get _colors => switch (status) {
    RequestStatus.pending => (AppColors.warning, AppColors.warningLight),
    RequestStatus.responded => (AppColors.secondary, AppColors.secondaryLight),
    RequestStatus.reserved => (AppColors.primary, AppColors.greyLight),
    RequestStatus.completed => (AppColors.success, AppColors.successLight),
    RequestStatus.cancelled => (AppColors.danger, AppColors.dangerLight),
    RequestStatus.expired => (AppColors.textSecondary, AppColors.greyLight),
  };

  @override
  Widget build(BuildContext context) {
    final (foreground, background) = _colors;

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.md,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(AppSpacing.radiusPill),
      ),
      child: Text(
        status.label,
        style: AppTextStyles.chip.copyWith(color: foreground),
      ),
    );
  }
}
