import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/features/auth/presentation/auth_error_text.dart';

// بتظهر والتطبيق بيتأكد من الجلسة. لو فشل: السبب وزرار «حاول تاني»
class SessionCheckView extends StatelessWidget {
  const SessionCheckView({super.key, this.errorCode, required this.onRetry});

  final String? errorCode;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: errorCode == null
            ? const CircularProgressIndicator()
            : Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    authErrorText(
                      errorCode!,
                      fallback: 'تعذّر تسجيل الدخول. جرّب تاني.',
                    ),
                    style: AppTextStyles.bodySecondary,
                    textAlign: TextAlign.center,
                  ),
                  TextButton(
                    onPressed: onRetry,
                    child: const Text('حاول تاني'),
                  ),
                ],
              ),
      ),
    );
  }
}
