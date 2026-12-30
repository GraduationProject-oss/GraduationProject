import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';

class GoogleButton extends StatelessWidget {
  const GoogleButton({super.key, required this.onPressed});

  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return OutlinedButton.icon(
      onPressed: onPressed,
      icon: Image.asset(
        'assets/icons/google.png',
        width: AppSpacing.xl,
        height: AppSpacing.xl,
        excludeFromSemantics: true,
      ),
      label: const Text('المتابعة باستخدام Google'),
    );
  }
}
