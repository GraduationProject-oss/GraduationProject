import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:pharmafinder/core/di/injection.dart';
import 'package:pharmafinder/core/services/image_picker_service.dart';
import 'package:pharmafinder/core/services/location_service.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/core/widgets/app_text_field.dart';
import 'package:pharmafinder/features/medication_search/domain/entities/suggestion.dart';
import 'package:pharmafinder/features/medication_search/domain/repositories/drug_repository.dart';
import 'package:pharmafinder/features/medication_search/presentation/cubit/search_cubit.dart';
import 'package:pharmafinder/features/medication_search/presentation/cubit/search_state.dart';
import 'package:pharmafinder/features/medication_search/presentation/widgets/did_you_mean_banner.dart';
import 'package:pharmafinder/features/medication_search/presentation/widgets/final_name_field.dart';
import 'package:pharmafinder/features/medication_search/presentation/widgets/suggestion_tile.dart';
import 'package:pharmafinder/features/prescription/presentation/widgets/prescription_source_sheet.dart';
import 'package:pharmafinder/features/requests/presentation/widgets/location_permission_banner.dart';

// طلب دواء جديد. FL-06 هيضيف رفع الصورة، وFL-07 الإرسال
class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key, this.images, this.location});

  // بيتبعتوا في الاختبارات بس
  final ImagePickerService? images;
  final LocationService? location;

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

// RestorationMixin: بيحفظ الاسم والصورة لو Android قفل التطبيق
class _SearchScreenState extends State<SearchScreen> with RestorationMixin {
  // حد السيرفر لاسم الدواء، وعدد الاقتراحات في التصميم
  static const int _maxNameLength = 255;
  static const int _maxSuggestions = 3;

  final _drugName = RestorableTextEditingController(); // اللي المريض كتبه
  final _finalName = RestorableTextEditingController(); // اللي هيتبعت
  final _imagePath = RestorableStringN(null);

  late final _search = SearchCubit(context.read<DrugRepository>());

  LocationResult? _locationResult;
  bool _locating = false;

  ImagePickerService get _images => widget.images ?? imagePickerService;
  LocationService get _location => widget.location ?? locationService;

  @override
  String get restorationId => 'new_request';

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) {
    registerForRestoration(_drugName, 'drug_name');
    registerForRestoration(_finalName, 'final_name');
    registerForRestoration(_imagePath, 'image_path');
    _search.queryChanged(_drugName.value.text);
  }

  @override
  void initState() {
    super.initState();
    _restoreLostImage();
  }

  @override
  void dispose() {
    unawaited(_search.close());
    _drugName.dispose();
    _finalName.dispose();
    _imagePath.dispose();
    super.dispose();
  }

  // اسم جديد: الاختيار القديم ما ينفعش له
  void _onNameChanged(String text) {
    setState(() => _finalName.value.text = text);
    _search.queryChanged(text);
  }

  void _clearName() {
    _drugName.value.clear();
    _onNameChanged('');
  }

  void _use(Suggestion suggestion) {
    FocusScope.of(context).unfocus();
    setState(() => _finalName.value.text = suggestion.name);
  }

  // لو المريض مسح الاسم كله، بنرجع للي كتبه فوق
  void _onFinalNameEdited() {
    setState(() {
      if (_finalName.value.text.trim().isEmpty) {
        _finalName.value.text = _drugName.value.text;
      }
    });
  }

  Future<void> _restoreLostImage() async {
    final image = await _images.retrieveLostImage();
    if (image == null || !mounted) return;
    setState(() => _imagePath.value = image.path);
  }

  Future<void> _chooseImage() async {
    final result = await showPrescriptionSourceSheet(
      context,
      images: _images,
      drugName: _drugName.value.text.trim(),
    );
    if (!mounted) return;

    switch (result) {
      case null: // المريض قفل النافذة
        break;
      case ImageSuccess(:final path):
        setState(() => _imagePath.value = path);
      case ImageFailure(:final reason):
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            SnackBar(
              content: Text(reason.message),
              action: SnackBarAction(label: 'حسنًا', onPressed: () {}),
            ),
          );
    }
  }

  Future<void> _locate() async {
    setState(() => _locating = true);
    final result = await _location.getCurrentLocation();
    if (!mounted) return;
    setState(() {
      _locating = false;
      _locationResult = result;
    });
  }

  @override
  Widget build(BuildContext context) {
    final location = _locationResult;
    final hasName = _drugName.value.text.trim().isNotEmpty;

    return Scaffold(
      appBar: AppBar(title: const Text('طلب دواء جديد')),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.screen),
        children: [
          AppTextField(
            controller: _drugName.value,
            label: 'اسم الدواء',
            icon: Icons.search,
            // أسماء الأدوية إنجليزي
            textDirection: TextDirection.ltr,
            textAlign: TextAlign.left,
            maxLength: _maxNameLength,
            autocorrect: false, // الكيبورد ما يغيّرش اسم الدواء لوحده
            onChanged: _onNameChanged,
            suffix: _drugName.value.text.isEmpty
                ? null
                : IconButton(
                    onPressed: _clearName,
                    tooltip: 'مسح',
                    icon: const Icon(
                      Icons.cancel_outlined,
                      color: AppColors.secondary,
                    ),
                  ),
          ),
          BlocBuilder<SearchCubit, SearchState>(
            bloc: _search,
            builder: (context, state) => _buildSuggestions(state),
          ),
          if (hasName) ...[
            const SizedBox(height: AppSpacing.xl),
            const Text(
              'الاسم اللي هيتبعت للصيدليات',
              style: AppTextStyles.caption,
            ),
            const SizedBox(height: AppSpacing.sm),
            FinalNameField(
              controller: _finalName.value,
              maxLength: _maxNameLength,
              onDone: _onFinalNameEdited,
            ),
            const SizedBox(height: AppSpacing.sm),
            const Text(
              'الصيدلي هيشوف الاسم ده بالظبط، فاتأكد إنه صح قبل ما تكمل.',
              style: AppTextStyles.caption,
            ),
          ],
          const SizedBox(height: AppSpacing.xl),

          OutlinedButton.icon(
            onPressed: _chooseImage,
            icon: const Icon(Icons.photo_camera_outlined),
            label: const Text('صوّر الروشتة'),
          ),
          if (_imagePath.value != null) const _DoneRow('صورة الروشتة محفوظة'),
          const SizedBox(height: AppSpacing.xl),

          // مؤقت: الموقع هيتنقل لشاشة الخريطة في FL-07
          OutlinedButton.icon(
            onPressed: _locating ? null : _locate,
            icon: const Icon(Icons.my_location),
            label: Text(_locating ? 'بنحدد موقعك...' : 'تحديد موقعي'),
          ),
          if (location is LocationSuccess) const _DoneRow('موقعك اتحدد'),
          if (location is LocationFailure) ...[
            const SizedBox(height: AppSpacing.md),
            LocationPermissionBanner(
              reason: location.reason,
              onPressed: location.reason.needsSettings
                  ? () => _location.openSettingsFor(location.reason)
                  : _locate,
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildSuggestions(SearchState state) {
    if (state.failed) {
      return const Padding(
        padding: EdgeInsets.only(top: AppSpacing.md),
        child: Text(
          'تعذّر تحميل الاقتراحات. تقدر تكمّل بالاسم اللي كتبته.',
          style: AppTextStyles.caption,
        ),
      );
    }
    if (state.suggestions.isEmpty) return const SizedBox.shrink();

    final suggestions = state.suggestions.take(_maxSuggestions).toList();
    final finalName = _finalName.value.text;
    // السؤال بيختفي بعد ما المريض يختار أو يعدّل الاسم
    final asking = state.corrected && finalName == _drugName.value.text;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (asking) ...[
          const SizedBox(height: AppSpacing.lg),
          DidYouMeanBanner(
            name: suggestions.first.name,
            onUse: () => _use(suggestions.first),
          ),
        ],
        const SizedBox(height: AppSpacing.lg),
        const Text('اقتراحات', style: AppTextStyles.caption),
        const SizedBox(height: AppSpacing.sm),
        Material(
          color: AppColors.surface,
          clipBehavior: Clip.antiAlias,
          shape: RoundedRectangleBorder(
            side: const BorderSide(color: AppColors.border),
            borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
          ),
          child: Column(
            children: [
              for (final (index, suggestion) in suggestions.indexed) ...[
                if (index > 0) const Divider(),
                SuggestionTile(
                  name: suggestion.name,
                  selected: suggestion.name == finalName,
                  onTap: () => _use(suggestion),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

// سطر أخضر: العملية نجحت
class _DoneRow extends StatelessWidget {
  const _DoneRow(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.sm),
      child: Row(
        children: [
          const Icon(Icons.check_circle_outline, color: AppColors.success),
          const SizedBox(width: AppSpacing.sm),
          Text(text, style: AppTextStyles.label),
        ],
      ),
    );
  }
}
