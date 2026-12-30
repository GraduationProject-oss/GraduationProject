import 'dart:io';

import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';

// معاينة صورة الروشتة. [overlay] بيظهر فوقها والصورة بتغمق
class PrescriptionImage extends StatelessWidget {
  const PrescriptionImage({
    super.key,
    required this.path,
    required this.height,
    this.width,
    this.overlay,
  });

  final String path;
  final double height;
  final double? width; // null = عرض الشاشة
  final Widget? overlay;

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final shownWidth = width ?? media.size.width;

    return ClipRRect(
      borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
      child: ColoredBox(
        color: AppColors.greyLight,
        child: Stack(
          alignment: Alignment.center,
          children: [
            // أقل حجم للمعاينة، وبتكبر لو الكلام اللي فوقها كبر
            SizedBox(width: width ?? double.infinity, height: height),
            Positioned.fill(
              child: Image.file(
                File(path),
                fit: BoxFit.cover,
                semanticLabel: 'صورة الروشتة',
                // صورة الكاميرا كبيرة: بنفتحها بحجم العرض بس عشان الذاكرة
                cacheWidth: (shownWidth * media.devicePixelRatio).round(),
                errorBuilder: (_, _, _) => const Icon(
                  Icons.image_not_supported_outlined,
                  color: AppColors.textSecondary,
                ),
              ),
            ),
            if (overlay != null) ...[
              const Positioned.fill(child: ColoredBox(color: Colors.black54)),
              Padding(
                padding: const EdgeInsets.all(AppSpacing.lg),
                child: overlay,
              ),
            ],
          ],
        ),
      ),
    );
  }
}
