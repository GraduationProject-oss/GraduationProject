import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/core/widgets/app_text_field.dart';
import 'package:pharmafinder/core/widgets/error_banner.dart';
import 'package:pharmafinder/features/medication_search/presentation/widgets/final_name_field.dart';
import 'package:pharmafinder/features/prescription/domain/entities/ocr_result.dart';
import 'package:pharmafinder/features/prescription/domain/repositories/prescription_repository.dart';
import 'package:pharmafinder/features/prescription/presentation/cubit/prescription_cubit.dart';
import 'package:pharmafinder/features/prescription/presentation/cubit/prescription_state.dart';
import 'package:pharmafinder/features/prescription/presentation/prescription_error_text.dart';
import 'package:pharmafinder/features/prescription/presentation/widgets/extracted_text_box.dart';
import 'package:pharmafinder/features/prescription/presentation/widgets/medicine_radio_tile.dart';
import 'package:pharmafinder/features/prescription/presentation/widgets/photo_tips_card.dart';
import 'package:pharmafinder/features/prescription/presentation/widgets/prescription_image.dart';

// اللي شاشة الروشتة بترجّعه لشاشة الطلب
class PrescriptionChoice {
  const PrescriptionChoice({
    required this.name,
    required this.originalName,
    this.image,
  });

  final String name; // الاسم اللي المريض أكده
  final String originalName; // الاسم قبل ما المريض يعدّله
  final OcrResult? image; // null = مفيش صورة هتترفق
}

// بتقرا صورة الروشتة، والمريض يختار دواء واحد أو يكتب الاسم بنفسه
class PrescriptionScreen extends StatefulWidget {
  const PrescriptionScreen({
    super.key,
    required this.imagePath,
    required this.maxNameLength,
    required this.onRetake,
    required this.onClose,
    required this.onDone,
  });

  final String imagePath;
  final int maxNameLength;
  final ValueChanged<String> onRetake; // ومعاه الاسم المكتوب لحد دلوقتي
  final VoidCallback onClose;
  final ValueChanged<PrescriptionChoice> onDone;

  @override
  State<PrescriptionScreen> createState() => _PrescriptionScreenState();
}

// RestorationMixin: بيحفظ الاختيار والاسم لو Android قفل التطبيق
class _PrescriptionScreenState extends State<PrescriptionScreen>
    with RestorationMixin {
  final _name = RestorableTextEditingController(); // اللي هيتبعت
  final _chosen = RestorableStringN(null); // الدواء المختار من الروشتة
  final _attach = RestorableBool(true);

  late final _cubit = PrescriptionCubit(context.read<PrescriptionRepository>());

  String get _trimmedName => _name.value.text.trim();

  @override
  String get restorationId => 'prescription';

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) {
    registerForRestoration(_name, 'name');
    registerForRestoration(_chosen, 'chosen');
    registerForRestoration(_attach, 'attach');
  }

  @override
  void initState() {
    super.initState();
    _read();
  }

  @override
  void didUpdateWidget(PrescriptionScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.imagePath == widget.imagePath) return;
    // صورة جديدة: اختيار القديمة يتلغي، واللي المريض كتبه بنفسه يفضل
    if (_chosen.value != null) {
      _chosen.value = null;
      _name.value.clear();
    }
    _read();
  }

  @override
  void dispose() {
    unawaited(_cubit.close());
    _name.dispose();
    _chosen.dispose();
    _attach.dispose();
    super.dispose();
  }

  void _read() => unawaited(_cubit.read(widget.imagePath));

  void _choose(String name) {
    FocusScope.of(context).unfocus();
    setState(() {
      _chosen.value = name;
      _name.value.text = name;
    });
  }

  // لو المريض مسح الاسم كله، بنرجع للدواء اللي اختاره
  void _onNameEdited() {
    setState(() {
      if (_trimmedName.isEmpty) _name.value.text = _chosen.value ?? '';
    });
  }

  void _finish(OcrResult? result) {
    final attached = result != null && result.isImageSaved && _attach.value;
    widget.onDone(
      PrescriptionChoice(
        name: _trimmedName,
        originalName: _chosen.value ?? _trimmedName,
        image: attached ? result : null,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false, // الرجوع بيقفل الروشتة بس، مش الطلب كله
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) widget.onClose();
      },
      child: BlocBuilder<PrescriptionCubit, PrescriptionState>(
        bloc: _cubit,
        builder: (context, state) {
          final result = state is PrescriptionRead ? state.result : null;
          final hasMedicines = result?.suggestions.isNotEmpty ?? false;

          return Scaffold(
            appBar: AppBar(title: const Text('صورة الروشتة')),
            body: SingleChildScrollView(
              padding: const EdgeInsets.all(AppSpacing.screen),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  ...switch (state) {
                    PrescriptionInitial() ||
                    PrescriptionReading() => _buildReading(),
                    PrescriptionFailed(:final code) => _buildFailed(code),
                    PrescriptionRead(:final result) when hasMedicines =>
                      _buildMedicines(result),
                    PrescriptionRead(:final result) => _buildNoMedicines(
                      result,
                    ),
                  },
                  const SizedBox(height: AppSpacing.xl),
                  _buildName(),
                  if (result != null && result.isImageSaved)
                    _buildAttach(hasMedicines: hasMedicines),
                ],
              ),
            ),
            bottomNavigationBar: _buildButtons(state, result, hasMedicines),
          );
        },
      ),
    );
  }

  List<Widget> _buildReading() => [
    PrescriptionImage(
      path: widget.imagePath,
      height: 170,
      overlay: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const CircularProgressIndicator(color: AppColors.textOnDark),
          const SizedBox(height: AppSpacing.md),
          Text(
            'جاري قراءة الروشتة…',
            textAlign: TextAlign.center,
            style: AppTextStyles.label.copyWith(color: AppColors.textOnDark),
          ),
        ],
      ),
    ),
  ];

  List<Widget> _buildFailed(String code) => [
    PrescriptionImage(path: widget.imagePath, height: 170),
    const SizedBox(height: AppSpacing.xl),
    ErrorBanner(
      message: prescriptionErrorText(code),
      actionLabel: needsAnotherImage(code) ? null : 'حاول تاني',
      onAction: _read,
    ),
  ];

  List<Widget> _buildMedicines(OcrResult result) => [
    Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        PrescriptionImage(path: widget.imagePath, width: 84, height: 104),
        const SizedBox(width: AppSpacing.md),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const _ReadChip(),
              const SizedBox(height: AppSpacing.sm),
              Text(
                _foundText(result.suggestions.length),
                style: AppTextStyles.cardTitle,
              ),
              const SizedBox(height: AppSpacing.xs),
              const Text(
                'اختار دواء واحد للطلب ده. تقدر تعمل طلب تاني لأي دواء بعد كده.',
                style: AppTextStyles.caption,
              ),
            ],
          ),
        ),
      ],
    ),
    if (result.isReadable) ...[
      const SizedBox(height: AppSpacing.lg),
      ExtractedTextBox(text: result.text),
    ],
    const SizedBox(height: AppSpacing.lg),
    const Text('اختار الدواء', style: AppTextStyles.caption),
    for (final medicine in result.suggestions) ...[
      const SizedBox(height: AppSpacing.sm),
      MedicineRadioTile(
        name: medicine.name,
        selected: medicine.name == _chosen.value,
        onTap: () => _choose(medicine.name),
      ),
    ],
  ];

  List<Widget> _buildNoMedicines(OcrResult result) => [
    PrescriptionImage(
      path: widget.imagePath,
      height: 170,
      overlay: result.isReadable ? null : const _UnclearOverlay(),
    ),
    const SizedBox(height: AppSpacing.xl),
    const Text('مقدرناش نقرا اسم الدواء', style: AppTextStyles.title),
    const SizedBox(height: AppSpacing.sm),
    Text(
      // الصورة ما اتحفظتش: ما ينفعش نقول إنها هتتبعت
      result.isImageSaved
          ? 'ممكن تصوّر تاني، أو تكتب الاسم بنفسك والصورة هتتبعت مع الطلب '
                'عشان الصيدلي يراجعها.'
          : 'ممكن تصوّر تاني، أو تكتب الاسم بنفسك.',
      style: AppTextStyles.bodySecondary,
    ),
    const SizedBox(height: AppSpacing.lg),
    if (result.isReadable)
      ExtractedTextBox(text: result.text)
    else
      const PhotoTipsCard(),
  ];

  // اختار دواء: خانة «تعديل». ما اختارش: خانة كتابة
  Widget _buildName() {
    if (_chosen.value == null) {
      return AppTextField(
        // نفس الخانة تفضل مكانها لما النتيجة توصل والمريض بيكتب
        key: const ValueKey('manual_name'),
        controller: _name.value,
        label: 'أو اكتب اسم الدواء يدويًا',
        icon: Icons.medication_outlined,
        textDirection: TextDirection.ltr,
        textAlign: TextAlign.left,
        maxLength: widget.maxNameLength,
        autocorrect: false,
        onChanged: (_) => setState(() {}),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text('الاسم اللي هيتبعت للصيدليات', style: AppTextStyles.caption),
        const SizedBox(height: AppSpacing.sm),
        FinalNameField(
          controller: _name.value,
          maxLength: widget.maxNameLength,
          onDone: _onNameEdited,
        ),
      ],
    );
  }

  Widget _buildAttach({required bool hasMedicines}) {
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.md),
      child: CheckboxListTile(
        value: _attach.value,
        onChanged: (value) => setState(() => _attach.value = value!),
        controlAffinity: ListTileControlAffinity.leading,
        contentPadding: EdgeInsets.zero,
        activeColor: AppColors.secondary,
        title: Text(
          hasMedicines
              ? 'إرفاق صورة الروشتة مع الطلب عشان الصيدلي يراجعها'
              : 'إرفاق صورة الروشتة مع الطلب',
          style: AppTextStyles.caption,
        ),
        secondary: hasMedicines
            ? null
            : Text(
                'محفوظة',
                style: AppTextStyles.caption.copyWith(
                  color: AppColors.secondary,
                ),
              ),
      ),
    );
  }

  Widget _buildButtons(
    PrescriptionState state,
    OcrResult? result,
    bool hasMedicines,
  ) {
    // التصوير تاني بيظهر لما القراءة ما تجيبش أدوية
    final canRetake =
        state is PrescriptionFailed ||
        (state is PrescriptionRead && !hasMedicines);

    return DecoratedBox(
      decoration: const BoxDecoration(
        border: Border(top: BorderSide(color: AppColors.border)),
      ),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.screen),
          child: Row(
            children: [
              if (canRetake) ...[
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => widget.onRetake(_trimmedName),
                    child: const Text('صوّر تاني'),
                  ),
                ),
                const SizedBox(width: AppSpacing.md),
              ],
              Expanded(
                // مؤقت: في FL-07 هيبقى «التالي: تحديد الموقع»
                child: ElevatedButton(
                  onPressed: _trimmedName.isEmpty
                      ? null
                      : () => _finish(result),
                  child: const Text(
                    'متابعة بالاسم',
                    textAlign: TextAlign.center,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

String _foundText(int count) => switch (count) {
  1 => 'لقينا دواء واحد في الروشتة',
  2 => 'لقينا دوائين في الروشتة',
  <= 10 => 'لقينا $count أدوية في الروشتة',
  _ => 'لقينا $count دواء في الروشتة',
};

class _ReadChip extends StatelessWidget {
  const _ReadChip();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.md,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: AppColors.successLight,
        borderRadius: BorderRadius.circular(AppSpacing.radiusPill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.check, size: 16, color: AppColors.success),
          const SizedBox(width: AppSpacing.xs),
          Flexible(
            child: Text(
              'تمت القراءة',
              style: AppTextStyles.chip.copyWith(color: AppColors.success),
            ),
          ),
        ],
      ),
    );
  }
}

class _UnclearOverlay extends StatelessWidget {
  const _UnclearOverlay();

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const CircleAvatar(
          radius: 22,
          backgroundColor: AppColors.surface,
          child: Icon(Icons.warning_amber_rounded, color: AppColors.warning),
        ),
        const SizedBox(height: AppSpacing.sm),
        Text(
          'الصورة مش واضحة كفاية',
          textAlign: TextAlign.center,
          style: AppTextStyles.label.copyWith(color: AppColors.textOnDark),
        ),
      ],
    );
  }
}
