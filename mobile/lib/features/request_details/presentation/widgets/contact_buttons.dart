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

  final String phone;
  final String whatsapp;
  final LauncherService? launcher; // بيتبعت في الاختبارات بس

  LauncherService get _launcher => launcher ?? launcherService;

  Future<void> _call(ScaffoldMessengerState messenger) async {
    _showFailure(messenger, await _launcher.call(phone));
  }

  Future<void> _openWhatsApp(ScaffoldMessengerState messenger) async {
    _showFailure(messenger, await _launcher.openWhatsApp(whatsapp));
  }

  void _showFailure(ScaffoldMessengerState messenger, LaunchResult result) {
    if (result is! LaunchFailure || !messenger.mounted) return;

    final offerCall = result.reason == LaunchFailureReason.whatsAppMissing;
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            offerCall
                // \u2066 و \u2069 عشان الرقم يتقري من الشمال لليمين
                ? '${result.reason.message} تقدر تكلّم الصيدلية على \u2066$phone\u2069'
                : result.reason.message,
          ),
          action: offerCall
              ? SnackBarAction(
                  label: 'اتصال',
                  onPressed: () => _call(messenger),
                )
              : null,
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final messenger = ScaffoldMessenger.of(context);

    return Row(
      children: [
        IconButton.outlined(
          tooltip: 'اتصال',
          onPressed: () => _call(messenger),
          icon: const Icon(Icons.phone_outlined),
        ),
        const SizedBox(width: AppSpacing.sm),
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
