import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// سطر واحد في قايمة الاقتراحات
class SuggestionTile extends StatelessWidget {
  const SuggestionTile({
    super.key,
    required this.name,
    required this.selected,
    required this.onTap,
  });

  final String name;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: selected,
      child: InkWell(
        onTap: onTap,
        child: Ink(
          color: selected ? AppColors.secondaryLight : AppColors.surface,
          padding: const EdgeInsets.all(AppSpacing.md),
          child: Row(
            children: [
              Container(
                width: AppSpacing.iconBox,
                height: AppSpacing.iconBox,
                decoration: BoxDecoration(
                  color: selected ? AppColors.secondary : AppColors.background,
                  borderRadius: BorderRadius.circular(AppSpacing.radiusSm),
                ),
                child: Icon(
                  Icons.medication_outlined,
                  color: selected
                      ? AppColors.textOnDark
                      : AppColors.textSecondary,
                ),
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Text(
                  name,
                  textDirection: TextDirection.ltr,
                  textAlign: TextAlign.left,
                  style: AppTextStyles.label,
                ),
              ),
              if (selected) ...[
                const SizedBox(width: AppSpacing.md),
                const Icon(Icons.check_box, color: AppColors.secondary),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
