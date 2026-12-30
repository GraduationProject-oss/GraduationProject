import 'dart:async';

import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/prescription/domain/entities/ocr_result.dart';
import 'package:pharmafinder/features/prescription/domain/repositories/prescription_repository.dart';

class FakePrescriptionRepository implements PrescriptionRepository {
  Map<String, OcrResult> results = {};
  Map<String, Completer<void>> hold = {}; // بيأخر رد صورة معينة
  ApiException? error;
  final List<String> calls = [];

  @override
  Future<OcrResult> read(String imagePath) async {
    calls.add(imagePath);
    await hold[imagePath]?.future;
    if (error != null) throw error!;
    return results[imagePath] ?? const OcrResult(text: '', suggestions: []);
  }
}
