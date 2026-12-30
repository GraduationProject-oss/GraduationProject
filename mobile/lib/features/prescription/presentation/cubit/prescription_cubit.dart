import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/prescription/domain/repositories/prescription_repository.dart';

import 'prescription_state.dart';

class PrescriptionCubit extends Cubit<PrescriptionState> {
  PrescriptionCubit(this._repository) : super(const PrescriptionInitial());

  final PrescriptionRepository _repository;
  int _lastRead = 0;

  Future<void> read(String imagePath) async {
    final current = ++_lastRead;
    emit(const PrescriptionReading());

    PrescriptionState next;
    try {
      next = PrescriptionRead(await _repository.read(imagePath));
    } on ApiException catch (error) {
      next = PrescriptionFailed(error.code);
    }
    // المريض اختار صورة تانية أو قفل الشاشة قبل ما الرد يوصل
    if (isClosed || current != _lastRead) return;
    emit(next);
  }
}
