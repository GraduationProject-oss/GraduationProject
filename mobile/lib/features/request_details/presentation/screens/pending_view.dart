import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// الطلب لسه قيد الانتظار ومفيش ولا صيدلية ردت
class PendingView extends StatelessWidget {
  const PendingView({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        const SizedBox(height: AppSpacing.xxl),
        Container(
          width: 96,
          height: 96,
          decoration: const BoxDecoration(
            color: AppColors.secondaryLight,
            shape: BoxShape.circle,
          ),
          child: const Icon(Icons.search, size: 40, color: AppColors.secondary),
        ),
        const SizedBox(height: AppSpacing.xl),
        const Text(
          'بندوّر لك على الدوا',
          style: AppTextStyles.sectionTitle,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: AppSpacing.sm),
        const Text(
          'بعتنا طلبك للصيدليات القريبة، وأول ما صيدلية ترد هتلاقي ردها هنا.',
          style: AppTextStyles.bodySecondary,
          textAlign: TextAlign.center,
        ),
      ],
    );
  }
}