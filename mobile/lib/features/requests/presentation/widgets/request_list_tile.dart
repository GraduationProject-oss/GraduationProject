import 'package:flutter/material.dart';
import 'package:pharmafinder/core/enums/request_status.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/core/widgets/status_chip.dart';
import 'package:pharmafinder/features/requests/domain/entities/request_summary.dart';
import 'package:pharmafinder/core/utils/date_formatter.dart';

class RequestListTile extends StatelessWidget {
  const RequestListTile({
    super.key,
    required this.request,
    required this.onTap,
  });

  final RequestSummary request;
  final VoidCallback onTap;

  String get _subtitle {
    if (request.status == RequestStatus.reserved &&
        request.selectedPharmacyName != null) {
      return 'محجوز في ${request.selectedPharmacyName}';
    }
    return switch (request.responseCount) {
      0 => 'لسه مفيش ردود',
      1 => 'رد واحد',
      2 => 'ردين',
      _ => '${request.responseCount} ردود',
    };
  }

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(AppSpacing.radiusLg);

    return Material(
      color: AppColors.surface,
      borderRadius: radius,
      child: InkWell(
        borderRadius: radius,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: AppSpacing.iconBox,
                height: AppSpacing.iconBox,
                decoration: BoxDecoration(
                  color: AppColors.secondaryLight,
                  borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
                ),
                child: const Icon(
                  Icons.medication_outlined,
                  color: AppColors.secondary,
                ),
              ),
              const SizedBox(width: AppSpacing.md),

              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(request.drugName, style: AppTextStyles.cardTitle),
                    const SizedBox(height: AppSpacing.xs),
                    Text(_subtitle, style: AppTextStyles.bodySecondary),
                    Text(DateFormatter.short(request.createdAt), style: AppTextStyles.caption),
                  ],
                ),
              ),
              const SizedBox(width: AppSpacing.sm),

              // الحالة
              StatusChip(status: request.status),
            ],
          ),
        ),
      ),
    );
  }
}
