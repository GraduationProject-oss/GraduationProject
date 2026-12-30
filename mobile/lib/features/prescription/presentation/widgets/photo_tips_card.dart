import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// نصايح التصوير لما الصورة تطلع مش واضحة
class PhotoTipsCard extends StatelessWidget {
  const PhotoTipsCard({super.key});

  static const _tips = [
    (Icons.wb_sunny_outlined, 'صوّر في إضاءة كويسة ومن غير فلاش'),
    (Icons.crop_free, 'خلّي الروشتة كلها جوه الإطار ومفرودة'),
    (Icons.smartphone, 'ثبّت الموبايل لحد ما الصورة تتاخد'),
  ];

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: AppColors.greyLight,
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('عشان الصورة تتقري صح:', style: AppTextStyles.label),
          for (final (icon, tip) in _tips) ...[
            const SizedBox(height: AppSpacing.sm),
            Row(
              children: [
                Icon(icon, color: AppColors.secondary),
                const SizedBox(width: AppSpacing.sm),
                Expanded(child: Text(tip, style: AppTextStyles.caption)),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
