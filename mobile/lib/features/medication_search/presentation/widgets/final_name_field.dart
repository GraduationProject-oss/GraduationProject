import 'package:flutter/material.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// الاسم اللي هيتبعت للصيدليات. «تعديل» بيغيّره من غير ما يلمس اللي اتكتب فوق
class FinalNameField extends StatefulWidget {
  const FinalNameField({
    super.key,
    required this.controller,
    required this.maxLength,
    required this.onDone,
  });

  final TextEditingController controller;
  final int maxLength;
  final VoidCallback onDone; // المريض خلص التعديل

  @override
  State<FinalNameField> createState() => _FinalNameFieldState();
}

class _FinalNameFieldState extends State<FinalNameField> {
  final _focus = FocusNode();
  bool _editing = false;

  @override
  void initState() {
    super.initState();
    _focus.addListener(_onFocusChanged);
  }

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  void _edit() {
    setState(() => _editing = true);
    _focus.requestFocus();
  }

  // ضغط «تم» في الكيبورد أو لمس حاجة تانية: التعديل خلص
  void _onFocusChanged() {
    if (_focus.hasFocus || !_editing) return;
    setState(() => _editing = false);
    widget.onDone();
  }

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      foregroundPainter: const _DashedBorder(),
      child: Container(
        constraints: const BoxConstraints(minHeight: AppSpacing.inputHeight),
        padding: const EdgeInsetsDirectional.only(start: AppSpacing.md),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
        ),
        child: Row(
          children: [
            const Icon(Icons.send_outlined, color: AppColors.secondary),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: _editing
                  ? TextField(
                      controller: widget.controller,
                      focusNode: _focus,
                      maxLength: widget.maxLength,
                      autocorrect: false,
                      textDirection: TextDirection.ltr,
                      textAlign: TextAlign.left,
                      textInputAction: TextInputAction.done,
                      onTapOutside: (_) => _focus.unfocus(),
                      style: AppTextStyles.cardTitle,
                      decoration: const InputDecoration(
                        counterText: '',
                        filled: false,
                        border: InputBorder.none,
                        enabledBorder: InputBorder.none,
                        focusedBorder: InputBorder.none,
                      ),
                    )
                  : Text(
                      widget.controller.text.trim(),
                      textDirection: TextDirection.ltr,
                      textAlign: TextAlign.left,
                      style: AppTextStyles.cardTitle,
                    ),
            ),
            if (!_editing)
              TextButton(onPressed: _edit, child: const Text('تعديل')),
          ],
        ),
      ),
    );
  }
}

// Flutter مفيهوش إطار متقطع جاهز
class _DashedBorder extends CustomPainter {
  const _DashedBorder();

  static const double _dash = 5;
  static const double _gap = 4;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = AppColors.secondary
      ..style = PaintingStyle.stroke;
    final border = Path()
      ..addRRect(
        RRect.fromRectAndRadius(
          Offset.zero & size,
          const Radius.circular(AppSpacing.radiusMd),
        ),
      );
    for (final metric in border.computeMetrics()) {
      for (double at = 0; at < metric.length; at += _dash + _gap) {
        canvas.drawPath(metric.extractPath(at, at + _dash), paint);
      }
    }
  }

  @override
  bool shouldRepaint(_DashedBorder oldDelegate) => false;
}
