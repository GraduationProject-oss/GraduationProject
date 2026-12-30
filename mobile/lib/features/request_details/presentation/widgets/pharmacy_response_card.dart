import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/features/requests/domain/entities/pharmacy_response.dart';

import 'contact_buttons.dart';

// كارت رد صيدلية واحدة
class PharmacyResponseCard extends StatelessWidget {
  const PharmacyResponseCard({super.key, required this.response});

  final PharmacyResponse response;

  // 420 → "420 م"   |   1180 → "1.2 كم"
  // null = المسافة مش معروفة، فمش بنعرضها
  String? get _distance {
    final meters = response.distanceMeters;
    if (meters == null) return null;
    if (meters < 1000) return '$meters م';
    return '${(meters / 1000).toStringAsFixed(1)} كم';
  }

  // null = مش معروف مفتوحة ولا لأ، فمش بنعرضها
  String? get _openStatus {
    final isOpen = response.isOpenNow;
    if (isOpen == null) return null;
    if (!isOpen) return 'مقفولة دلوقتي';
    final closing = response.closingTime;
    return closing != null ? 'مفتوحة لحد $closing' : 'مفتوحة دلوقتي';
  }

  // مدة الحجز (القيم الممكنة من السيرفر: 30 / 60 / 120 / 240 / 1440)
  String get _reservation => switch (response.reservationMinutes) {
        60 => 'ساعة',
        120 => 'ساعتين',
        240 => '4 ساعات',
        1440 => 'يوم',
        final m => '$m دقيقة',
      };

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // الاسم + التقييم
          Row(
            children: [
              Expanded(
                child: Text(
                  response.pharmacyName,
                  style: AppTextStyles.cardTitle,
                ),
              ),
              const Icon(Icons.star_rounded, size: 20, color: AppColors.warning),
              const SizedBox(width: AppSpacing.xs),
              Text(
                response.rating.toStringAsFixed(1),
                style: AppTextStyles.label,
              ),
              Text(' (${response.reviewCount})', style: AppTextStyles.caption),
            ],
          ),

          // العنوان (لو موجود)
          if (response.address != null) ...[
            const SizedBox(height: AppSpacing.xs),
            Text(response.address!, style: AppTextStyles.bodySecondary),
          ],
          const SizedBox(height: AppSpacing.md),

          // المسافة + المواعيد + مدة الحجز
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.sm,
            children: [
              if (_distance case final text?)
                _InfoPill(icon: Icons.place_outlined, text: text),
              if (_openStatus case final text?)
                _InfoPill(icon: Icons.access_time, text: text),
              _InfoPill(
                icon: Icons.bookmark_outline,
                text: 'حجز $_reservation',
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),

          ContactButtons(
            phone: response.phone,
            whatsapp: response.whatsapp ?? '',
          ),
        ],
      ),
    );
  }
}

// كبسولة صغيرة: أيقونة + نص
class _InfoPill extends StatelessWidget {
  const _InfoPill({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: AppColors.background,
        borderRadius: BorderRadius.circular(AppSpacing.radiusPill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min, // الكبسولة على قد محتواها
        children: [
          Icon(icon, size: 16, color: AppColors.secondary),
          const SizedBox(width: AppSpacing.xs),
          Text(
            text,
            style: AppTextStyles.chip.copyWith(color: AppColors.textPrimary),
          ),
        ],
      ),
    );
  }
}