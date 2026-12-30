import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// «اكتب الاسم / صوّر الروشتة». التصوير بيفتح شاشة الروشتة،
// فالمختار هنا دايمًا «اكتب الاسم»
class RequestModeTabs extends StatelessWidget {
  const RequestModeTabs({super.key, required this.onPrescription});

  final VoidCallback onPrescription;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.greyLight,
      shape: RoundedRectangleBorder(
        side: const BorderSide(color: AppColors.border),
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.xs),
        child: Row(
          children: [
            const Expanded(
              child: _Tab(
                icon: Icons.medication_outlined,
                label: 'اكتب الاسم',
                selected: true,
              ),
            ),
            Expanded(
              child: _Tab(
                icon: Icons.photo_camera_outlined,
                label: 'صوّر الروشتة',
                onTap: onPrescription,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Tab extends StatelessWidget {
  const _Tab({
    required this.icon,
    required this.label,
    this.selected = false,
    this.onTap,
  });

  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final color = selected ? AppColors.textPrimary : AppColors.textSecondary;

    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected ? AppColors.surface : Colors.transparent,
        borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
          child: Padding(
            padding: const EdgeInsets.all(AppSpacing.md),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon, color: color),
                const SizedBox(width: AppSpacing.sm),
                Flexible(
                  child: Text(
                    label,
                    style: AppTextStyles.label.copyWith(color: color),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
