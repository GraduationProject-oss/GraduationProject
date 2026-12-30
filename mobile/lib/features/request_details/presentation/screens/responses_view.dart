import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/features/requests/domain/entities/pharmacy_response.dart';

import '../widgets/pharmacy_response_card.dart';

// الطلب فيه ردود: بنعرض كارت لكل صيدلية — الأقرب الأول
class ResponsesView extends StatelessWidget {
  const ResponsesView({super.key, required this.responses});

  final List<PharmacyResponse> responses;

  @override
  Widget build(BuildContext context) {
    // نسخة مرتبة — من غير ما نغيّر الـ list الأصلية
    // اللي مسافتها مش معروفة بتنزل في الآخر
    final sorted = [...responses]
      ..sort(
        (a, b) => (a.distanceMeters ?? double.infinity).compareTo(
          b.distanceMeters ?? double.infinity,
        ),
      );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'الصيدليات اللي ردّت (${responses.length})',
          style: AppTextStyles.sectionTitle,
        ),
        const SizedBox(height: AppSpacing.md),
        for (final response in sorted)
          Padding(
            padding: const EdgeInsets.only(bottom: AppSpacing.md),
            child: PharmacyResponseCard(response: response),
          ),
      ],
    );
  }
}