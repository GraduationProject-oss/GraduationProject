import 'package:flutter/material.dart';
import 'package:pharmafinder/core/di/injection.dart';
import 'package:pharmafinder/core/services/launcher_service.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';

// زراير الاتصال والواتساب في كارت الصيدلية
class ContactButtons extends StatelessWidget {
  const ContactButtons({
    super.key,
    required this.phone,
    required this.whatsapp,
    this.launcher,
  });

  final String? phone; // null = مفيش رقم، فزرار الاتصال بيختفي
  final String whatsapp;
  final LauncherService? launcher; // بيتبعت في الاختبارات بس

  LauncherService get _launcher => launcher ?? launcherService;

  Future<void> _call(ScaffoldMessengerState messenger, String phone) async {
    _showFailure(messenger, await _launcher.call(phone));
  }

  Future<void> _openWhatsApp(ScaffoldMessengerState messenger) async {
    _showFailure(messenger, await _launcher.openWhatsApp(whatsapp));
  }

  void _showFailure(ScaffoldMessengerState messenger, LaunchResult result) {
    if (result is! LaunchFailure || !messenger.mounted) return;

    // بديل الواتساب هو الاتصال، بس لو معانا رقم
    final callPhone = result.reason == LaunchFailureReason.whatsAppMissing
        ? phone
        : null;
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            callPhone != null
                // \u2066 و \u2069 عشان الرقم يتقري من الشمال لليمين
                ? '${result.reason.message} تقدر تكلّم الصيدلية على \u2066$callPhone\u2069'
                : result.reason.message,
          ),
          action: callPhone != null
              ? SnackBarAction(
                  label: 'اتصال',
                  onPressed: () => _call(messenger, callPhone),
                )
              : null,
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final messenger = ScaffoldMessenger.of(context);
    final phone = this.phone;

    return Row(
      children: [
        if (phone != null) ...[
          IconButton.outlined(
            tooltip: 'اتصال',
            onPressed: () => _call(messenger, phone),
            icon: const Icon(Icons.phone_outlined),
          ),
          const SizedBox(width: AppSpacing.sm),
        ],
        IconButton(
          tooltip: 'واتساب',
          style: IconButton.styleFrom(
            backgroundColor: AppColors.successLight,
            foregroundColor: AppColors.success,
          ),
          onPressed: () => _openWhatsApp(messenger),
          icon: const ImageIcon(AssetImage('assets/icons/whatsapp.png')),
        ),
      ],
    );
  }
}
