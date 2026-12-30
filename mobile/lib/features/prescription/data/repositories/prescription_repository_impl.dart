import 'package:pharmafinder/features/prescription/data/datasources/ocr_remote_data_source.dart';
import 'package:pharmafinder/features/prescription/domain/entities/ocr_result.dart';
import 'package:pharmafinder/features/prescription/domain/repositories/prescription_repository.dart';

class PrescriptionRepositoryImpl implements PrescriptionRepository {
  const PrescriptionRepositoryImpl(this._remote);

  final OcrRemoteDataSource _remote;

  @override
  Future<OcrResult> read(String imagePath) => _remote.read(imagePath);
}
