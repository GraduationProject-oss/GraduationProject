import 'package:flutter/material.dart';
import 'package:pharmafinder/core/widgets/app_text_field.dart';

// خانة كلمة المرور، والعين بتظهرها وتخفيها
class PasswordField extends StatefulWidget {
  const PasswordField({
    super.key,
    required this.controller,
    this.label = 'كلمة المرور',
    this.errorText,
  });

  final TextEditingController controller;
  final String label;
  final String? errorText;

  @override
  State<PasswordField> createState() => _PasswordFieldState();
}

class _PasswordFieldState extends State<PasswordField> {
  bool _hidden = true;

  @override
  Widget build(BuildContext context) {
    return AppTextField(
      controller: widget.controller,
      label: widget.label,
      icon: Icons.lock_outline,
      errorText: widget.errorText,
      obscureText: _hidden,
      // نوع الكيبورد ده مش بيحفظ ولا بيقترح اللي اتكتب
      keyboardType: TextInputType.visiblePassword,
      textDirection: TextDirection.ltr,
      suffix: IconButton(
        tooltip: _hidden ? 'إظهار كلمة المرور' : 'إخفاء كلمة المرور',
        icon: Icon(
          _hidden ? Icons.visibility_outlined : Icons.visibility_off_outlined,
        ),
        onPressed: () => setState(() => _hidden = !_hidden),
      ),
    );
  }
}
